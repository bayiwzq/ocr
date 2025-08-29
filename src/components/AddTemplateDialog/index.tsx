import React, { useState, useEffect, useCallback } from 'react';
import classNames from 'classnames';
import styles from './index.module.less';

interface IAddTemplateDialogProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: (templateName: string) => void;
  onCheckTemplateNameExists: (name: string) => boolean;
}

export default function AddTemplateDialog({
  visible,
  onClose,
  onConfirm,
  onCheckTemplateNameExists,
}: IAddTemplateDialogProps) {
  const [templateName, setTemplateName] = useState('');
  const [nameError, setNameError] = useState('');

  useEffect(() => {
    if (visible) {
      setTemplateName('');
      setNameError('');
    }
  }, [visible]);

  // 校验模板名称
  const validateTemplateName = useCallback((name: string) => {
    if (!name.trim()) {
      setNameError('模板名称为必填项');
      return false;
    }
    
    if (onCheckTemplateNameExists(name.trim())) {
      setNameError('该模板名称已存在，请使用其他名称');
      return false;
    }
    
    setNameError('');
    return true;
  }, [onCheckTemplateNameExists]);

  // 处理模板名称变化
  const handleTemplateNameChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setTemplateName(value);
    validateTemplateName(value);
  }, [validateTemplateName]);

  const handleConfirm = () => {
    if (!validateTemplateName(templateName)) {
      return; // 校验失败，不允许提交
    }
    
    onConfirm(templateName.trim());
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleConfirm();
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  if (!visible) return null;

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div
        className={styles.dialog}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.header}>
          <h3 className={styles.title}>新增模板</h3>
          <button className={styles.closeBtn} onClick={onClose}>
            ×
          </button>
        </div>
        
        <div className={styles.content}>
          <div className={styles.formItem}>
            <label className={styles.label}>
              模板名称 <span className={styles.required}>*</span>
            </label>
            <input
              type="text"
              className={classNames(styles.input, {
                [styles.error]: nameError
              })}
              value={templateName}
              onChange={handleTemplateNameChange}
              onKeyDown={handleKeyDown}
              placeholder="请输入模板名称"
              autoFocus
            />
            {nameError && (
              <div className={styles.errorMessage}>
                {nameError}
              </div>
            )}
          </div>
        </div>

        <div className={styles.footer}>
          <button className={styles.cancelBtn} onClick={onClose}>
            取消
          </button>
          <button 
            className={classNames(styles.confirmBtn, {
              [styles.disabled]: !!nameError
            })}
            onClick={handleConfirm}
            disabled={!!nameError}
          >
            确认
          </button>
        </div>
      </div>
    </div>
  );
} 