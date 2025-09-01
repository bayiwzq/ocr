import React, { useCallback, useMemo, useState } from 'react';
import classNames from 'classnames';
import { IRuleGroup, ICondition } from '../../types/template';
import { generateUUID } from '../../utils/uuid';
import ConditionComponent from './ConditionComponent';
import styles from './RuleGroup.module.less';

export interface IRuleGroupProps {
  ruleGroup: IRuleGroup;
  onUpdate: (updatedRuleGroup: IRuleGroup) => void;
  onDelete: (ruleGroupId: string) => void;
  availableFields: string[];
}
export default function RuleGroup({
  ruleGroup,
  onUpdate,
  onDelete,
  availableFields,
}: IRuleGroupProps) {
  const [showAddError, setShowAddError] = useState(false);

  // 检查是否有未完成的条件（用于控制 + 且 按钮的禁用状态）
  const hasIncompleteConditions = useMemo(() => {
    return ruleGroup.conditions.some(condition => {
      // 不需要输入值的操作符不阻塞按钮
      if (
        condition.operator === '为空' ||
        condition.operator === '不为空' ||
        condition.operator === '只可为数字' ||
        condition.operator === '只可为英文'
      ) {
        return false;
      }
      // 固定值：需要至少有一个值
      if (condition.operator === '固定值') {
        return !condition.values || condition.values.length === 0;
      }
      // 长度：需要提供长度值
      if (condition.operator === '长度') {
        return !condition.value.trim();
      }
      // 其他：需要文本值
      return !condition.value.trim();
    });
  }, [ruleGroup.conditions]);

  // 添加新条件（普通）
  const handleAddCondition = useCallback(() => {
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
    const updatedRuleGroup: IRuleGroup = {
      ...ruleGroup,
      conditions: [...ruleGroup.conditions, newCondition],
    };
    onUpdate(updatedRuleGroup);
  }, [hasIncompleteConditions, onUpdate, ruleGroup]);

  // 更新条件
  const handleUpdateCondition = useCallback((updatedCondition: ICondition) => {
    const updatedRuleGroup: IRuleGroup = {
      ...ruleGroup,
      conditions: ruleGroup.conditions.map(condition =>
        condition.id === updatedCondition.id ? updatedCondition : condition
      ),
    };
    if (showAddError && updatedCondition.value?.trim()) {
      setShowAddError(false);
    }
    onUpdate(updatedRuleGroup);
  }, [onUpdate, ruleGroup, showAddError]);

  // 删除条件
  const handleDeleteCondition = useCallback((conditionId: string) => {
    const remainingConditions = ruleGroup.conditions.filter(c => c.id !== conditionId);
    if (remainingConditions.length === 0) {
      onDelete(ruleGroup.id);
      return;
    }
    const updatedRuleGroup: IRuleGroup = { ...ruleGroup, conditions: remainingConditions };
    onUpdate(updatedRuleGroup);
  }, [onDelete, onUpdate, ruleGroup]);

  // 删除整个规则组
  const handleDeleteRuleGroup = useCallback(() => {
    onDelete(ruleGroup.id);
  }, [onDelete, ruleGroup.id]);

  // 添加关联字段条件
  const handleAddRelatedFieldCondition = useCallback(() => {
    const newCondition: ICondition = {
      id: generateUUID(),
      operator: '包含',
      value: '',
      relatedFieldId: '', // 设置为空字符串，表示这是一个关联字段条件
    };
    const updatedRuleGroup: IRuleGroup = {
      ...ruleGroup,
      conditions: [...ruleGroup.conditions, newCondition],
    };
    onUpdate(updatedRuleGroup);
  }, [onUpdate, ruleGroup]);

  return (
    <div className={styles.ruleGroup}>
      <div className={styles.conditionsContainer}>
        {ruleGroup.conditions.map((condition, index) => (
          <React.Fragment key={condition.id}>
            {index > 0 && <div className={styles.andOperator}></div>}
            <div className={styles.conditionWrapper}>
              <ConditionComponent
                condition={condition}
                onUpdate={handleUpdateCondition}
                onDelete={handleDeleteCondition}
                availableFields={availableFields}
              />
            </div>
          </React.Fragment>
        ))}
      </div>

      <div className={styles.ruleGroupActions}>
        {ruleGroup.conditions.length > 0 && (
          <div className={styles.addConditionSection}>
            {/* 关联字段按钮（在左侧） */}
            <button
              type="button"
              className={styles.addRelatedFieldButton}
              onClick={handleAddRelatedFieldCondition}
              title="添加关联字段条件"
            >
              关联字段
            </button>
            {/* + 且 (and) 按钮（在右侧） */}
            <button
              type="button"
              className={classNames(styles.addConditionButton, {
                [styles.disabled]: hasIncompleteConditions,
              })}
              onClick={handleAddCondition}
              disabled={hasIncompleteConditions}
              title={hasIncompleteConditions ? '请先完善当前条件的值' : ''}
            >
              + 且(and)
            </button>
            {showAddError && (
              <div className={styles.addErrorMessage}>请先完善当前条件的值</div>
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
