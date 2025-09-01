import React, { useState, useCallback } from 'react';
import classNames from 'classnames';
import { ICondition, ConditionOperator } from '../../types/template';
import styles from './ConditionComponent.module.less';

export interface IConditionComponentProps {
  condition: ICondition;
  onUpdate: (updatedCondition: ICondition) => void;
  onDelete: (conditionId: string) => void;
}

const OPERATOR_OPTIONS: ConditionOperator[] = ['包含', '不包含', '等于', '不等于', '为空', '不为空'];

export default function ConditionComponent({
  condition,
  onUpdate,
  onDelete,
}: IConditionComponentProps) {
  const [showError, setShowError] = useState(false);

  // 更新操作符
  const handleOperatorChange = useCallback((event: React.ChangeEvent<HTMLSelectElement>) => {
    const operator = event.target.value as ConditionOperator;
    const updatedCondition = { ...condition, operator };
    onUpdate(updatedCondition);
  }, [condition, onUpdate]);

  // 更新值
  const handleValueChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value;
    const updatedCondition = { ...condition, value };
    onUpdate(updatedCondition);
    
    // 清除错误状态
    if (showError && value.trim()) {
      setShowError(false);
    }
  }, [condition, onUpdate, showError]);

  // 删除条件
  const handleDelete = useCallback(() => {
    onDelete(condition.id);
  }, [condition.id, onDelete]);



  const isValueRequired = condition.operator !== '为空' && condition.operator !== '不为空';

  return (
    <div className={styles.conditionComponent}>
      <div className={styles.conditionRow}>
        <select
          className={styles.operatorSelect}
          value={condition.operator}
          onChange={handleOperatorChange}
        >
          {OPERATOR_OPTIONS.map(operator => (
            <option key={operator} value={operator}>
              {operator}
            </option>
          ))}
        </select>

        {isValueRequired && (
          <input
            type="text"
            className={classNames(styles.valueInput, {
              [styles.error]: showError
            })}
            value={condition.value}
            onChange={handleValueChange}
            placeholder="请输入值"
          />
        )}

        <button
          type="button"
          className={styles.deleteButton}
          onClick={handleDelete}
        >
          X
        </button>
      </div>

      {showError && (
        <div className={styles.errorMessage}>
          请先完善当前条件
        </div>
      )}
    </div>
  );
} 