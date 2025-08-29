import React, { useState, useEffect, useCallback } from 'react';
import classNames from 'classnames';
import styles from './index.module.less';

interface ICreateWorkspaceDialogProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: (workspaceName: string) => void;
  onCheckWorkspaceNameExists: (name: string) => boolean;
}

export default function CreateWorkspaceDialog({
  visible,
  onClose,
  onConfirm,
  onCheckWorkspaceNameExists,
}: ICreateWorkspaceDialogProps) {
  const [workspaceName, setWorkspaceName] = useState('');
  const [nameError, setNameError] = useState('');

  // 重置状态当对话框显示/隐藏时
  useEffect(() => {
    if (visible) {
      setWorkspaceName('');
      setNameError('');
    }
  }, [visible]);

  // 验证工作空间名称
  const validateWorkspaceName = useCallback((name: string): boolean => {
    if (!name.trim()) {
      setNameError('空间名称不能为空');
      return false;
    }
    
    if (onCheckWorkspaceNameExists(name.trim())) {
      setNameError('空间名称已存在');
      return false;
    }
    
    setNameError('');
    return true;
  }, [onCheckWorkspaceNameExists]);

  // 处理工作空间名称变化
  const handleWorkspaceNameChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setWorkspaceName(value);
    
    if (nameError) {
      // 实时验证以清除错误
      validateWorkspaceName(value);
    }
  }, [nameError, validateWorkspaceName]);

  // 处理确认
  const handleConfirm = useCallback(() => {
    if (validateWorkspaceName(workspaceName)) {
      onConfirm(workspaceName.trim());
      onClose();
    }
  }, [workspaceName, validateWorkspaceName, onConfirm, onClose]);

  // 处理键盘事件
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleConfirm();
    } else if (e.key === 'Escape') {
      onClose();
    }
  }, [handleConfirm, onClose]);

  if (!visible) return null;

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.dialog} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <h3 className={styles.title}>新建空间</h3>
          <button className={styles.closeBtn} onClick={onClose}>
            ×
          </button>
        </div>
        
        <div className={styles.content}>
          <div className={styles.formItem}>
            <label className={styles.label}>
              空间名称 <span className={styles.required}>*</span>
            </label>
            <input
              type="text"
              className={classNames(styles.input, { [styles.error]: nameError })}
              value={workspaceName}
              onChange={handleWorkspaceNameChange}
              onKeyDown={handleKeyDown}
              placeholder="请输入空间名称"
              autoFocus
            />
            {nameError && (
              <div className={styles.errorMessage}>{nameError}</div>
            )}
          </div>
        </div>
        
        <div className={styles.footer}>
          <button className={styles.cancelBtn} onClick={onClose}>
            取消
          </button>
          <button
            className={classNames(styles.confirmBtn, { [styles.disabled]: !!nameError })}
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