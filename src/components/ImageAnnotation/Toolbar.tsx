import React, { useMemo } from 'react';
import classNames from 'classnames';
import styles from './Toolbar.module.less';

export type AnnotationMode = 'rectangle' | 'polygon';

interface IToolbarProps {
  className?: string;
  style?: React.CSSProperties;
  scale: number;
  rotate: number;
  annotationMode: AnnotationMode;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onRotateLeft: () => void;
  onRotateRight: () => void;
  onReset: () => void;
  onFitToWidth: () => void;
  onAnnotationModeChange: (mode: AnnotationMode) => void;
}

export default function Toolbar({
  className,
  style,
  scale,
  rotate: _rotate,
  annotationMode,
  onZoomIn,
  onZoomOut,
  onRotateLeft,
  onRotateRight,
  onReset,
  onFitToWidth,
  onAnnotationModeChange,
}: IToolbarProps) {
  // 检测操作系统并显示相应的快捷键提示
  const dragKeyHint = useMemo(() => {
    const isMac = typeof navigator !== 'undefined' && navigator.platform.toUpperCase().indexOf('MAC') >= 0;
    return isMac ? 'Cmd + 鼠标左键' : 'Ctrl + 鼠标左键';
  }, []);
  return (
    <div className={classNames(styles.toolbar, className)} style={style}>
      {/* 返回按钮 */}
      <div className={styles.toolGroup}>
        <button
          className={styles.backButton}
          onClick={() => window.dispatchEvent(new CustomEvent('navigateToWorkspace'))}
          title="返回工作空间"
        >
          ← 返回
        </button>
      </div>

      <div className={styles.toolGroup}>
        <button
          className={classNames(styles.toolButton, {
            [styles.active]: annotationMode === 'rectangle'
          })}
          onClick={() => onAnnotationModeChange('rectangle')}
          title="矩形标注"
        >
          <span className={styles.icon}>□</span>
        </button>
        <button
          className={classNames(styles.toolButton, {
            [styles.active]: annotationMode === 'polygon'
          })}
          onClick={() => onAnnotationModeChange('polygon')}
          title="多边形标注"
        >
          <span className={styles.icon}>⬟</span>
        </button>
      </div>

      <div className={styles.toolGroup}>
        <button
          className={styles.toolButton}
          onClick={onZoomOut}
          title="缩小"
          disabled={scale <= 0.1}
        >
          <span className={styles.icon}>-</span>
        </button>
        <span className={styles.scaleInfo}>
          {Math.round(scale * 100)}%
        </span>
        <button
          className={styles.toolButton}
          onClick={onZoomIn}
          title="放大"
          disabled={scale >= 5}
        >
          <span className={styles.icon}>+</span>
        </button>
      </div>

      <div className={styles.toolGroup}>
        <button
          className={styles.toolButton}
          onClick={onRotateLeft}
          title="逆时针旋转"
        >
          <span className={styles.icon}>↶</span>
        </button>
        <button
          className={styles.toolButton}
          onClick={onRotateRight}
          title="顺时针旋转"
        >
          <span className={styles.icon}>↷</span>
        </button>
      </div>

      <div className={styles.toolGroup}>
        <button
          className={styles.toolButton}
          onClick={onFitToWidth}
          title="适应宽度"
        >
          <span className={styles.icon}>⟷</span>
        </button>
        <button
          className={styles.toolButton}
          onClick={onReset}
          title="重置"
        >
          <span className={styles.icon}>⌂</span>
        </button>
      </div>

      <div className={styles.helpText}>
        拖动图片：{dragKeyHint}
      </div>
    </div>
  );
} 