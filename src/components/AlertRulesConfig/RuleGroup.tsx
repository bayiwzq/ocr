import React, { useCallback, useMemo, useState } from 'react';
import classNames from 'classnames';
import { IRuleGroup, ICondition } from '../../types/template';
import { generateUUID } from '../../utils/uuid';
import ConditionComponent, { type IConditionComponentProps } from './ConditionComponent';
import styles from './RuleGroup.module.less';

export interface IRuleGroupProps {
  ruleGroup: IRuleGroup;
  onUpdate: (updatedRuleGroup: IRuleGroup) => void;
  onDelete: (ruleGroupId: string) => void;
}

export default function RuleGroup({
  ruleGroup,
  onUpdate,
  onDelete,
}: IRuleGroupProps) {
  const [showAddError, setShowAddError] = useState(false);

  // 检查是否有未完成的条件
  const hasIncompleteConditions = useMemo(() => {
    return ruleGroup.conditions.some(condition => 
      condition.operator !== '为空' && !condition.value.trim()
    );
  }, [ruleGroup.conditions]);

  // 添加新条件
  const handleAddCondition = useCallback(() => {
    // 检查是否有未完成的条件
    if (hasIncompleteConditions) {
      setShowAddError(true);
      return;
    }

    setShowAddError(false);
    const newCondition: ICondition = {
      id: generateUUID(),
      operator: '包含',
      value: '',
    };

    const updatedRuleGroup = {
      ...ruleGroup,
      conditions: [...ruleGroup.conditions, newCondition],
    };

    onUpdate(updatedRuleGroup);
  }, [ruleGroup, onUpdate, hasIncompleteConditions]);

  // 更新条件
  const handleUpdateCondition = useCallback((updatedCondition: ICondition) => {
    const updatedRuleGroup = {
      ...ruleGroup,
      conditions: ruleGroup.conditions.map(condition =>
        condition.id === updatedCondition.id ? updatedCondition : condition
      ),
    };

    // 如果有条件值被更新，清除添加错误状态
    if (showAddError && updatedCondition.value.trim()) {
      setShowAddError(false);
    }

    onUpdate(updatedRuleGroup);
  }, [ruleGroup, onUpdate, showAddError]);

  // 删除条件
  const handleDeleteCondition = useCallback((conditionId: string) => {
    const remainingConditions = ruleGroup.conditions.filter(condition => condition.id !== conditionId);
    
    // 如果删除后没有条件了，直接删除整个规则组
    if (remainingConditions.length === 0) {
      onDelete(ruleGroup.id);
      return;
    }

    const updatedRuleGroup = {
      ...ruleGroup,
      conditions: remainingConditions,
    };

    onUpdate(updatedRuleGroup);
  }, [ruleGroup, onUpdate, onDelete]);

  // 删除整个规则组
  const handleDeleteRuleGroup = useCallback(() => {
    onDelete(ruleGroup.id);
  }, [ruleGroup.id, onDelete]);

  return (
    <div className={styles.ruleGroup}>
      <div className={styles.conditionsContainer}>
        {ruleGroup.conditions.map((condition, index) => (
          <React.Fragment key={condition.id}>
            {index > 0 && (
              <div className={styles.andOperator}></div>
            )}
            <div className={styles.conditionWrapper}>
              <ConditionComponent
                condition={condition}
                onUpdate={handleUpdateCondition}
                onDelete={handleDeleteCondition}
              />
            </div>
          </React.Fragment>
        ))}


      </div>

      <div className={styles.ruleGroupActions}>
        {ruleGroup.conditions.length > 0 && (
          <div className={styles.addConditionSection}>
            <button
              type="button"
              className={classNames(styles.addConditionButton, {
                [styles.disabled]: hasIncompleteConditions
              })}
              onClick={handleAddCondition}
              disabled={hasIncompleteConditions}
              title={hasIncompleteConditions ? '请先完善当前条件的值' : ''}
            >
              + 且(and)
            </button>
            {showAddError && (
              <div className={styles.addErrorMessage}>
                请先完善当前条件的值
              </div>
            )}
          </div>
        )}
        <button
          type="button"
          className={styles.deleteButton}
          onClick={handleDeleteRuleGroup}
        >
          删除规则组
        </button>
      </div>
    </div>
  );
} 