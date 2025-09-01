import React, { useState, useCallback } from 'react';
import classNames from 'classnames';
import { ICondition, ConditionOperator } from '../../types/template';
import styles from './ConditionComponent.module.less';

export interface IConditionComponentProps {
  condition: ICondition;
  onUpdate: (updatedCondition: ICondition) => void;
  onDelete: (conditionId: string) => void;
  availableFields?: string[]; // 新增：可用的字段名称列表，用于关联字段
}

const OPERATOR_OPTIONS: ConditionOperator[] = [
  '包含', '不包含', '等于', '不等于', '为空', '不为空', '固定值', '只可为数字', '只可为英文', '长度'
];

export default function ConditionComponent({
  condition,
  onUpdate,
  onDelete,
  availableFields = [],
}: IConditionComponentProps) {
  const [showError, setShowError] = useState(false);
  const [inputValue, setInputValue] = useState('');

  // 更新操作符
  const handleOperatorChange = useCallback((event: React.ChangeEvent<HTMLSelectElement>) => {
    const operator = event.target.value as ConditionOperator;
    const updatedCondition = { ...condition, operator };
    onUpdate(updatedCondition);
  }, [condition, onUpdate]);

  // 更新普通值
  const handleValueChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value;
    const updatedCondition = { ...condition, value };
    onUpdate(updatedCondition);
    
    // 清除错误状态
    if (showError && value.trim()) {
      setShowError(false);
    }
  }, [condition, onUpdate, showError]);

  // 处理固定值的输入
  const handleFixedValueInputChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    setInputValue(event.target.value);
  }, []);

  // 处理固定值的回车键
  const handleFixedValueKeyPress = useCallback((event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      const value = inputValue.trim();
      if (value) {
        const currentValues = condition.values || [];
        if (!currentValues.includes(value)) {
          const updatedCondition = {
            ...condition,
            values: [...currentValues, value]
          };
          onUpdate(updatedCondition);
        }
        setInputValue('');
      }
    }
  }, [inputValue, condition, onUpdate]);

  // 删除固定值
  const handleRemoveFixedValue = useCallback((valueToRemove: string) => {
    const currentValues = condition.values || [];
    const updatedValues = currentValues.filter(v => v !== valueToRemove);
    const updatedCondition = {
      ...condition,
      values: updatedValues
    };
    onUpdate(updatedCondition);
  }, [condition, onUpdate]);

  // 处理关联字段选择
  const handleRelatedFieldChange = useCallback((event: React.ChangeEvent<HTMLSelectElement>) => {
    const selectedFieldId = event.target.value;
    const updatedCondition = {
      ...condition,
      relatedFieldId: selectedFieldId
    };
    onUpdate(updatedCondition);
  }, [condition, onUpdate]);

  // 删除条件
  const handleDelete = useCallback(() => {
    onDelete(condition.id);
  }, [condition.id, onDelete]);

  // 判断是否需要显示输入框
  const isValueRequired = condition.operator !== '为空' && 
                         condition.operator !== '不为空' && 
                         condition.operator !== '只可为数字' && 
                         condition.operator !== '只可为英文';
  
  const isFixedValue = condition.operator === '固定值';
  const isLength = condition.operator === '长度';
  const isRelatedField = typeof condition.relatedFieldId !== 'undefined';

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

        {/* 关联字段下拉框 */}
        {isRelatedField && (
          <select
            className={styles.relatedFieldSelect}
            value={condition.relatedFieldId || ''}
            onChange={handleRelatedFieldChange}
          >
            <option value="">请选择关联字段</option>
            {availableFields.map(fieldName => (
              <option key={fieldName} value={fieldName}>
                {fieldName}
              </option>
            ))}
          </select>
        )}

        {/* 普通值输入框 */}
        {isValueRequired && !isFixedValue && !isLength && !isRelatedField && (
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

        {/* 长度值输入框 */}
        {isLength && (
          <input
            type="number"
            className={classNames(styles.valueInput, {
              [styles.error]: showError
            })}
            value={condition.value}
            onChange={handleValueChange}
            placeholder="请输入长度值"
            min="0"
          />
        )}

        {/* 固定值输入框 */}
        {isFixedValue && (
          <div className={styles.fixedValueContainer}>
            <input
              type="text"
              className={classNames(styles.valueInput, {
                [styles.error]: showError
              })}
              value={inputValue}
              onChange={handleFixedValueInputChange}
              onKeyPress={handleFixedValueKeyPress}
              placeholder="输入值后按回车添加"
            />
            {(condition.values || []).length > 0 && (
              <div className={styles.fixedValueTags}>
                {(condition.values || []).map((value, index) => (
                  <span key={index} className={styles.fixedValueTag}>
                    {value}
                    <button
                      type="button"
                      className={styles.removeTagButton}
                      onClick={() => handleRemoveFixedValue(value)}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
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
