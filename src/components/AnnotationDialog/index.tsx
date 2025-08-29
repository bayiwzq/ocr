import React, { useState, useEffect, useCallback } from 'react';
import classNames from 'classnames';
import SearchableSelect from './SearchableSelect';
import styles from './index.module.less';

interface IAnnotationDialogProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: (data: {
    fieldName?: string;
    relatedField?: string;
    markType: 'field' | 'value';
  }) => void;
  fieldOptions: string[]; // 已标记为识别字段的字段名称列表
  position: { x: number; y: number };
  onCheckExistingRelation?: (fieldName: string) => boolean; // 检查字段是否已有关联
  onCheckExistingField?: (fieldName: string) => boolean; // 检查字段名是否已存在
}

export default function AnnotationDialog({
  visible,
  onClose,
  onConfirm,
  fieldOptions,
  position,
  onCheckExistingRelation,
  onCheckExistingField,
}: IAnnotationDialogProps) {
  const [fieldName, setFieldName] = useState('');
  const [relatedField, setRelatedField] = useState('');
  const [markType, setMarkType] = useState<'field' | 'value'>('field');
  const [fieldNameError, setFieldNameError] = useState('');
  const [relatedFieldError, setRelatedFieldError] = useState('');

  useEffect(() => {
    if (visible) {
      setFieldName('');
      setRelatedField('');
      setMarkType('field');
      setFieldNameError('');
      setRelatedFieldError('');
    }
  }, [visible]);

  // 校验字段名称
  const validateFieldName = useCallback((name: string) => {
    if (!name.trim()) {
      setFieldNameError('字段名称为必填项');
      return false;
    }
    
    if (onCheckExistingField && onCheckExistingField(name.trim())) {
      setFieldNameError('该字段名称已存在，请使用其他名称');
      return false;
    }
    
    setFieldNameError('');
    return true;
  }, [onCheckExistingField]);

  // 校验关联字段
  const validateRelatedField = useCallback((field: string) => {
    if (!field.trim()) {
      setRelatedFieldError('关联字段为必填项');
      return false;
    }
    
    setRelatedFieldError('');
    return true;
  }, []);

  // 处理字段名称变化
  const handleFieldNameChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setFieldName(value);
    
    // 只有在识别为字段模式下才进行校验
    if (markType === 'field') {
      validateFieldName(value);
    }
  }, [markType, validateFieldName]);

  // 处理关联字段变化
  const handleRelatedFieldChange = useCallback((value: string) => {
    setRelatedField(value);
    
    // 只有在识别为值模式下才进行校验
    if (markType === 'value') {
      validateRelatedField(value);
    }
  }, [markType, validateRelatedField]);

  // 处理标记类型变化
  const handleMarkTypeChange = useCallback((e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = e.target.value as 'field' | 'value';
    setMarkType(value);
    
    // 切换到非字段模式时清除字段名称错误
    if (value !== 'field') {
      setFieldNameError('');
    }
    // 切换到非值模式时清除关联字段错误
    if (value !== 'value') {
      setRelatedFieldError('');
    }
  }, []);

  const handleConfirm = () => {
    // 如果是字段标注，进行字段名称校验
    if (markType === 'field') {
      if (!validateFieldName(fieldName)) {
        return; // 校验失败，不允许提交
      }
    }
    
    // 如果是值标注，进行关联字段校验
    if (markType === 'value') {
      if (!validateRelatedField(relatedField)) {
        return; // 校验失败，不允许提交
      }
    }
    
    // 检查是否为值标注且选择了关联字段
    if (markType === 'value' && relatedField && onCheckExistingRelation) {
      // 检查该字段是否已有关联值
      if (onCheckExistingRelation(relatedField)) {
        const confirmed = window.confirm(
          '该字段已有相关的关联，如确认则会替换已存在的关联值，是否确认？'
        );
        if (!confirmed) {
          return; // 用户取消，不继续操作
        }
      }
    }
    
    onConfirm({
      fieldName: markType === 'field' ? fieldName : undefined,
      relatedField: markType === 'value' ? relatedField : undefined,
      markType,
    });
    onClose();
  };

  if (!visible) return null;

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div
        className={styles.dialog}
        style={{
          left: position.x,
          top: position.y,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.header}>
          <h3 className={styles.title}>标注设置</h3>
          <button className={styles.closeBtn} onClick={onClose}>
            ×
          </button>
        </div>
        
        <div className={styles.content}>
          {/* 标记类型 */}
          <div className={styles.formItem}>
            <label className={styles.label}>标记类型</label>
            <select
              className={styles.select}
              value={markType}
              onChange={handleMarkTypeChange}
            >
              <option value="field">识别为字段</option>
              <option value="value">识别为值</option>
            </select>
          </div>

          {/* 字段名称 */}
          {markType === 'field' && (
            <div className={styles.formItem}>
              <label className={styles.label}>
                字段名称 <span className={styles.required}>*</span>
              </label>
              <input
                type="text"
                className={classNames(styles.input, {
                  [styles.error]: fieldNameError
                })}
                value={fieldName}
                onChange={handleFieldNameChange}
                placeholder="请输入字段名称"
              />
              {fieldNameError && (
                <div className={styles.errorMessage}>
                  {fieldNameError}
                </div>
              )}
            </div>
          )}

          {/* 关联字段 */}
          {markType === 'value' && (
            <div className={styles.formItem}>
              <label className={styles.label}>
                关联字段 <span className={styles.required}>*</span>
              </label>
              <SearchableSelect
                value={relatedField}
                options={fieldOptions}
                placeholder="请选择或搜索关联字段"
                onChange={handleRelatedFieldChange}
                className={classNames({
                  [styles.error]: relatedFieldError
                })}
              />
              {relatedFieldError && (
                <div className={styles.errorMessage}>
                  {relatedFieldError}
                </div>
              )}
            </div>
          )}
        </div>

        <div className={styles.footer}>
          <button className={styles.cancelBtn} onClick={onClose}>
            取消
          </button>
          <button 
            className={classNames(styles.confirmBtn, {
              [styles.disabled]: (markType === 'field' && fieldNameError) || (markType === 'value' && relatedFieldError)
            })}
            onClick={handleConfirm}
            disabled={(markType === 'field' && !!fieldNameError) || (markType === 'value' && !!relatedFieldError)}
          >
            确认
          </button>
        </div>
      </div>
    </div>
  );
} 