import { useState, useEffect, ReactNode } from 'react';
import { usePaste } from '../FileUpload/hooks/usePaste';
import styles from './index.module.less';

interface GlobalDragUploadProps {
  accept?: string;
  multiple?: boolean;
  onUpload?: (fileList: File[]) => void;
  disabled?: boolean;
  children?: ReactNode;
}

export default function GlobalDragUpload({
  multiple = true,
  disabled = false,
  onUpload,
  children,
}: GlobalDragUploadProps) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const handleDragEnter = (e: DragEvent) => {
      e.preventDefault();
      if (!e.dataTransfer?.types.includes('Files') || disabled) {
        return;
      }
      setShow(true);
    };

    const handleDragLeave = (e: DragEvent) => {
      e.preventDefault();
      if (disabled) return;
      
      // 检查是否真正离开了窗口
      if (
        e.target === document.documentElement ||
        e.target === document.body ||
        (!e.relatedTarget &&
          (e.clientX <= 0 ||
            e.clientY <= 0 ||
            e.clientX >= window.innerWidth ||
            e.clientY >= window.innerHeight))
      ) {
        setShow(false);
      }
    };

    const handleDragOver = (e: DragEvent) => {
      e.preventDefault();
    };

    const handleDrop = (e: DragEvent) => {
      e.preventDefault();
      if (!e.dataTransfer?.types.includes('Files') || disabled) {
        return;
      }
      setShow(false);
      
      const files = Array.from(e.dataTransfer.files);
      if (files.length && onUpload) {
        onUpload(multiple ? files : files.slice(0, 1));
      }
    };

    // 添加事件监听器
    document.addEventListener('dragenter', handleDragEnter);
    document.addEventListener('dragleave', handleDragLeave);
    document.addEventListener('dragover', handleDragOver);
    document.addEventListener('drop', handleDrop);

    return () => {
      document.removeEventListener('dragenter', handleDragEnter);
      document.removeEventListener('dragleave', handleDragLeave);
      document.removeEventListener('dragover', handleDragOver);
      document.removeEventListener('drop', handleDrop);
    };
  }, [disabled, multiple, onUpload]);

  // 粘贴上传
  usePaste({
    onPaste: (files: File[]) => {
      if (disabled || !onUpload) return;
      onUpload(multiple ? files : files.slice(0, 1));
    },
  });

  if (!show) {
    return <>{children}</>;
  }

  return (
    <>
      {children}
      <div className={styles.globalDragOverlay}>
        <div className={styles.dragContent}>
          <div className={styles.dragIcon}>📁</div>
          <div className={styles.dragText}>拖拽文件到此处上传</div>
        </div>
      </div>
    </>
  );
} 