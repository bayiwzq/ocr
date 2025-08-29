import { ReactElement, useState, useEffect, useRef, DragEvent, ChangeEvent } from 'react';
import classNames from 'classnames';
import { usePaste } from './hooks/usePaste';
import { validateFileType, validateFileSize } from '../../utils/fileUtils';
import styles from './index.module.less';

export interface FileUploadProps {
  onUpload: (files: File[]) => void;
  multiple?: boolean;
  maxUploadNum?: number;
  children?: ReactElement;
  desc?: string;
  acceptDesc?: string;
  size?: number;
  noPaste?: boolean;
  accept?: string;
  className?: string;
  disabled?: boolean;
}

export default function FileUpload({
  onUpload,
  multiple = true,
  children,
  maxUploadNum = 50,
  desc,
  noPaste = false,
  accept = '.png,.jpg,.jpeg,.pdf,.tif,.tiff',
  className,
  disabled = false,
  size = 10,
  acceptDesc,
}: FileUploadProps) {
  const [fileList, setFileList] = useState<File[]>([]);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFiles = (files: File[]) => {
    if (disabled) return;
    
    const validFiles = Array.from(files).filter(file => {
      // 验证文件类型
      if (!validateFileType(file, accept)) {
        console.warn(`文件 ${file.name} 类型不支持`);
        return false;
      }
      
      // 验证文件大小
      if (!validateFileSize(file, size)) {
        console.warn(`文件 ${file.name} 大小超过限制（${size}MB）`);
        return false;
      }
      
      return true;
    });
    
    if (validFiles.length > 0) {
      setFileList((prevList) => [...prevList, ...validFiles]);
    }
  };

  useEffect(() => {
    if (fileList.length < 1) return;
    
    if (fileList.length > maxUploadNum) {
      console.warn(`单次批量上传最多${maxUploadNum}张`);
    }
    
    onUpload(fileList.slice(0, maxUploadNum));
    setFileList([]);
  }, [fileList, maxUploadNum, onUpload]);

  // 粘贴功能
  usePaste({
    onPaste: (files: File[]) => {
      if (noPaste || disabled) return;
      if (files.length < 1) return;
      
      if (files.length > maxUploadNum) {
        console.warn(`单次批量上传最多${maxUploadNum}张`);
      }
      
      onUpload(files.slice(0, maxUploadNum));
    },
  });

  const handleDragEnter = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled) {
      setIsDragOver(true);
    }
  };

  const handleDragLeave = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDragOver = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    
    if (disabled) return;
    
    const files = Array.from(e.dataTransfer.files);
    handleFiles(files);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (disabled) return;
    
    const files = Array.from(e.target.files || []);
    handleFiles(files);
    
    // 清空input值，允许重复选择相同文件
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleClick = () => {
    if (disabled) return;
    fileInputRef.current?.click();
  };

  const formatAcceptDesc = acceptDesc || accept?.replace(/\./g, ' ');

  return (
    <div className={classNames(styles.fileUpload, className)}>
      <div
        className={classNames(styles.uploadContainer, {
          [styles.dragOver]: isDragOver,
          [styles.disabled]: disabled,
        })}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        onClick={handleClick}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          onChange={handleFileChange}
          style={{ display: 'none' }}
          disabled={disabled}
        />
        
        {!children && (
          <div className={styles.uploadWrapper}>
            <div className={styles.imageWrapper}>
              <div className={styles.uploadIcon}>📁</div>
            </div>
            <div className={styles.actionGuide}>
              点击上传文件 / 拖拽文件到此处{!noPaste && ' / 截图后ctrl+v'}
            </div>
            <div className={styles.desc}>
              {desc || (
                <div>
                  <div>
                    {/(支持|格式)/.test(formatAcceptDesc)
                      ? formatAcceptDesc.replace(/[,.。]$/, '，')
                      : `支持${formatAcceptDesc}等格式，`}
                  </div>
                  <div>上传单个文件大小不超过{size}M</div>
                </div>
              )}
            </div>
          </div>
        )}
        {children}
      </div>
    </div>
  );
} 