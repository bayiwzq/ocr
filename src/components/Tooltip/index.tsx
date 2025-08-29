import React, { useState, useRef, useLayoutEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import classNames from 'classnames';
import styles from './index.module.less';

interface ITooltipProps {
  content: string;
  children?: React.ReactNode;
  placement?: 'top' | 'bottom' | 'left' | 'right';
  className?: string;
}

export default function Tooltip({
  content,
  children,
  placement = 'right',
  className,
}: ITooltipProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [tooltipPosition, setTooltipPosition] = useState({ 
    top: -9999, 
    left: -9999,
    opacity: 0 
  });
  
  const triggerRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);

  const calculatePosition = useCallback(() => {
    if (!triggerRef.current || !tooltipRef.current || !isVisible) {
      return;
    }

    const triggerRect = triggerRef.current.getBoundingClientRect();
    const tooltipRect = tooltipRef.current.getBoundingClientRect();
    
    // 如果tooltip还没有尺寸，等待下一次布局
    if (tooltipRect.width === 0 || tooltipRect.height === 0) {
      // 强制重新测量
      requestAnimationFrame(calculatePosition);
      return;
    }

    let top = 0;
    let left = 0;

    switch (placement) {
      case 'top':
        top = triggerRect.top - tooltipRect.height - 8;
        left = triggerRect.left + (triggerRect.width - tooltipRect.width) / 2;
        break;
      case 'bottom':
        top = triggerRect.bottom + 8;
        left = triggerRect.left + (triggerRect.width - tooltipRect.width) / 2;
        break;
      case 'left':
        top = triggerRect.top + (triggerRect.height - tooltipRect.height) / 2;
        left = triggerRect.left - tooltipRect.width - 8;
        break;
      case 'right':
        top = triggerRect.top + (triggerRect.height - tooltipRect.height) / 2;
        left = triggerRect.right + 8;
        break;
    }

    // 边界检测
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    // 确保不超出视窗
    if (left < 8) {
      left = 8;
    } else if (left + tooltipRect.width > viewportWidth - 8) {
      left = viewportWidth - tooltipRect.width - 8;
    }

    if (top < 8) {
      top = 8;
    } else if (top + tooltipRect.height > viewportHeight - 8) {
      top = viewportHeight - tooltipRect.height - 8;
    }

    // 一次性设置位置
    setTooltipPosition({
      top: Math.round(top),
      left: Math.round(left),
      opacity: 1
    });
  }, [isVisible, placement]);

  // 使用useLayoutEffect确保在DOM更新后立即计算
  useLayoutEffect(() => {
    if (isVisible) {
      calculatePosition();
    }
  }, [isVisible, calculatePosition]);

  const handleMouseEnter = useCallback(() => {
    setIsVisible(true);
    // 重置位置，准备重新计算
    setTooltipPosition({ top: -9999, left: -9999, opacity: 0 });
  }, []);

  const handleMouseLeave = useCallback(() => {
    setIsVisible(false);
    setTooltipPosition({ top: -9999, left: -9999, opacity: 0 });
  }, []);

  return (
    <>
      <div className={classNames(styles.tooltipContainer, className)}>
        <div
          ref={triggerRef}
          className={styles.trigger}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
        >
          {children || (
            <span className={styles.helpIcon} title="悬停查看说明">
              ℹ️
            </span>
          )}
        </div>
      </div>

      {isVisible && createPortal(
        <div
          ref={tooltipRef}
          className={classNames(styles.tooltip, styles[placement])}
          style={{
            position: 'fixed',
            top: `${tooltipPosition.top}px`,
            left: `${tooltipPosition.left}px`,
            opacity: tooltipPosition.opacity,
            transition: tooltipPosition.opacity > 0 ? 'opacity 0.15s ease-out' : 'none',
            zIndex: 9999,
          }}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
        >
          {content}
          <div className={styles.tooltipArrow}></div>
        </div>,
        document.body
      )}
    </>
  );
} 