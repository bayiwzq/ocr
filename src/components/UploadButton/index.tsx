import { ReactNode, useRef } from 'react';
import classNames from 'classnames';
import { validateFileType, validateFileSize } from '../../utils/fileUtils';
import styles from './index.module.less';

export interface UploadButtonProps {
  onUpload: (files: File[]) => void;
  multiple?: boolean;
  accept?: string;
  maxSize?: number;
  disabled?: boolean;
  className?: string;
  children?: ReactNode;
}

export default function UploadButton({
  onUpload,
  multiple = false,
  accept = '.png,.jpg,.jpeg,.pdf',
  maxSize = 10,
  disabled = false,
  className,
  children,
}: UploadButtonProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (disabled) return;

    const files = Array.from(e.target.files || []);
    const validFiles = files.filter(file => {
      if (!validateFileType(file, accept)) {
        console.warn(`文件 ${file.name} 类型不支持`);
        return false;
      }
      
      if (!validateFileSize(file, maxSize)) {
        console.warn(`文件 ${file.name} 大小超过限制（${maxSize}MB）`);
        return false;
      }
      
      return true;
    });

    if (validFiles.length > 0) {
      onUpload(validFiles);
    }

    // 清空input值，允许重复选择相同文件
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleClick = () => {
    if (disabled) return;
    fileInputRef.current?.click();
  };

  return (
    <div className={classNames(styles.uploadButton, className)}>
      <input
        ref={fileInputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        onChange={handleFileChange}
        style={{ display: 'none' }}
        disabled={disabled}
      />
      <button
        type="button"
        onClick={handleClick}
        disabled={disabled}
        className={classNames(styles.button, {
          [styles.disabled]: disabled,
        })}
      >
        {children || '上传文件'}
      </button>
    </div>
  );
} 