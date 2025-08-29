import React, { useState, useEffect, useRef, useCallback } from 'react';
import type { IFieldSettingDialogProps } from '../../types/fieldRecognition';
import styles from './index.module.less';

export default function FieldSettingDialog({
  visible,
  field,
  onClose,
  onConfirm,
  onValueChange,
}: IFieldSettingDialogProps) {
  const [inputValue, setInputValue] = useState('');
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const dialogRef = useRef<HTMLDivElement>(null);

  // 判断是否应该使用textarea（当值长度超过50个字符时）
  const shouldUseTextarea = useCallback((value: string) => {
    return value.length > 25;
  }, []);

  // 判断当前输入值是否应该使用textarea
  const useTextarea = shouldUseTextarea(inputValue);

  useEffect(() => {
    if (field && visible) {
      // 显示时去掉勾选符号
      const displayValue = (field.currentValue || field.recognizedValue || '');
      setInputValue(displayValue);
      
      // 设置弹窗初始位置到屏幕中央
      // 根据是否使用textarea调整弹窗高度估算
      const estimatedHeight = shouldUseTextarea(displayValue) ? 280 : 200; // textarea时高度更大
      const centerX = (window.innerWidth - 450) / 2; // 450是弹窗宽度
      const centerY = (window.innerHeight - estimatedHeight) / 2;
      setPosition({ x: centerX, y: centerY });
    }
  }, [field, visible, shouldUseTextarea]);

  // 处理拖拽开始
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    // 只有点击header区域才能拖拽，且不是点击关闭按钮
    if (e.target === e.currentTarget || (e.target as HTMLElement).closest('.title')) {
      setIsDragging(true);
      const rect = dialogRef.current?.getBoundingClientRect();
      if (rect) {
        setDragOffset({
          x: e.clientX - rect.left,
          y: e.clientY - rect.top
        });
      }
      e.preventDefault(); // 防止文本选中
    }
  }, []);

  // 处理拖拽移动
  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (isDragging && dialogRef.current) {
      const newX = e.clientX - dragOffset.x;
      const newY = e.clientY - dragOffset.y;
      
      // 限制弹窗不超出屏幕边界
      const maxX = window.innerWidth - dialogRef.current.offsetWidth;
      const maxY = window.innerHeight - dialogRef.current.offsetHeight;
      
      setPosition({
        x: Math.max(0, Math.min(newX, maxX)),
        y: Math.max(0, Math.min(newY, maxY))
      });
    }
  }, [isDragging, dragOffset]);

  // 处理拖拽结束
  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  // 添加全局鼠标事件监听
  useEffect(() => {
    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      
      return () => {
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [isDragging, handleMouseMove, handleMouseUp]);

  const handleInputChange = (newValue: string) => {
    setInputValue(newValue);
    
    // 实时同步到表格，保持用户输入的原始值
    if (field) {
      onValueChange(field.id, newValue);
    }
  };

  const handleConfirm = () => {
    if (field) {
      onConfirm(field.id, inputValue);
    }
    onClose();
  };

  const handleCancel = () => {
    onClose();
  };

  if (!visible || !field) {
    return null;
  }

  return (
    <div 
      className={styles.dialog}
      ref={dialogRef}
      style={{
        position: 'fixed',
        left: `${position.x}px`,
        top: `${position.y}px`,
        zIndex: 1000,
        cursor: isDragging ? 'grabbing' : 'default'
      }}
    >
      <div 
        className={styles.header}
        onMouseDown={handleMouseDown}
        style={{ cursor: 'grab' }}
      >
        <div className={styles.titleWrapper}>
          <h3 className={styles.title}>字段设置</h3>
          <span className={styles.dragHint}>⋮⋮</span>
        </div>
        <button className={styles.closeButton} onClick={handleCancel}>
          ×
        </button>
      </div>
      
      <div className={styles.content}>
        <div className={styles.fieldInfo}>
          <label className={styles.label}>字段名称：{field.annotationName}</label>
        </div>
        
        <div className={styles.inputGroup}>
          <label className={styles.label}>识别值：</label>
          {useTextarea ? (
            <textarea
              className={styles.textarea}
              value={inputValue}
              onChange={(e) => handleInputChange(e.target.value)}
              placeholder="请输入识别值"
              autoFocus
              rows={4}
            />
          ) : (
            <input
              type="text"
              className={styles.input}
              value={inputValue}
              onChange={(e) => handleInputChange(e.target.value)}
              placeholder="请输入识别值"
              autoFocus
            />
          )}
        </div>
      </div>
      
      <div className={styles.footer}>
        <button className={styles.cancelButton} onClick={handleCancel}>
          取消
        </button>
        <button className={styles.confirmButton} onClick={handleConfirm}>
          确认信息
        </button>
      </div>
    </div>
  );
} 