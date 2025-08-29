import { ReactElement, useState, useCallback } from 'react';
import classNames from 'classnames';
import FileUpload, { FileUploadProps } from '../FileUpload';
import { useOcrRecognition, RecognitionStatus, RecognitionItem } from '../../hooks/useOcrRecognition';
import { RecognizeRequest, OcrParams } from '../../services/ocrService';
import { formatFileSize } from '../../utils/fileUtils';
import styles from './index.module.less';

export interface OcrUploadProps extends Omit<FileUploadProps, 'onUpload'> {
  // OCR相关配置
  service?: string;
  template?: string;
  ocrParams?: OcrParams;
  maxConcurrency?: number;
  
  // 回调函数
  onUpload?: (files: File[]) => void;
  onRecognitionStart?: (items: RecognitionItem[]) => void;
  onRecognitionProgress?: (item: RecognitionItem) => void;
  onRecognitionComplete?: (item: RecognitionItem) => void;
  onRecognitionError?: (item: RecognitionItem, error: Error) => void;
  onBatchComplete?: (items: RecognitionItem[]) => void;
  
  // 显示选项
  showProgress?: boolean;
  showResults?: boolean;
  autoRecognize?: boolean;
  
  // 自定义渲染
  renderProgress?: (item: RecognitionItem) => ReactElement;
  renderResult?: (item: RecognitionItem) => ReactElement;
  renderError?: (item: RecognitionItem) => ReactElement;
}

export default function OcrUpload({
  service,
  template,
  ocrParams = {},
  maxConcurrency = 3,
  onUpload,
  onRecognitionStart,
  onRecognitionProgress,
  onRecognitionComplete,
  onRecognitionError,
  onBatchComplete,
  showProgress = true,
  showResults = true,
  autoRecognize = true,
  renderProgress,
  renderResult,
  renderError,
  className,
  ...uploadProps
}: OcrUploadProps) {
  const [showDetails, setShowDetails] = useState(false);
  
  const {
    items,
    isProcessing,
    totalCount,
    completedCount,
    failedCount,
    recognizeFile,
    recognizeBatch,
    cancelRecognition,
    cancelAll,
    clearCompleted,
    retryFailed,
  } = useOcrRecognition({
    maxConcurrency,
    defaultParams: { service, template, ...ocrParams },
    onProgress: onRecognitionProgress,
    onComplete: onRecognitionComplete,
    onError: onRecognitionError,
    onBatchComplete,
  });

  // 处理文件上传
  const handleUpload = useCallback(async (files: File[]) => {
    onUpload?.(files);
    
    if (autoRecognize) {
      const recognitionItems = await recognizeBatch(files);
      onRecognitionStart?.(recognitionItems);
    }
  }, [onUpload, autoRecognize, recognizeBatch, onRecognitionStart]);

  // 手动开始识别
  const startRecognition = useCallback(async (files: File[]) => {
    const recognitionItems = await recognizeBatch(files);
    onRecognitionStart?.(recognitionItems);
  }, [recognizeBatch, onRecognitionStart]);

  // 渲染状态图标
  const renderStatusIcon = (status: RecognitionStatus) => {
    switch (status) {
      case RecognitionStatus.PENDING:
        return <span className={styles.statusIcon}>⏳</span>;
      case RecognitionStatus.PROCESSING:
        return <span className={styles.statusIcon}>🔄</span>;
      case RecognitionStatus.COMPLETED:
        return <span className={styles.statusIcon}>✅</span>;
      case RecognitionStatus.FAILED:
        return <span className={styles.statusIcon}>❌</span>;
      case RecognitionStatus.CANCELLED:
        return <span className={styles.statusIcon}>🚫</span>;
      default:
        return <span className={styles.statusIcon}>📄</span>;
    }
  };

  // 渲染进度条
  const renderProgressBar = (item: RecognitionItem) => {
    if (renderProgress) {
      return renderProgress(item);
    }

    return (
      <div className={styles.progressContainer}>
        <div className={styles.progressBar}>
          <div 
            className={styles.progressFill}
            style={{ width: `${item.progress}%` }}
          />
        </div>
        <span className={styles.progressText}>{item.progress}%</span>
      </div>
    );
  };

  // 渲染识别结果
  const renderRecognitionResult = (item: RecognitionItem) => {
    if (renderResult) {
      return renderResult(item);
    }

    if (!item.result) return null;

    return (
      <div className={styles.resultContainer}>
        <div className={styles.resultSummary}>
          <span>识别完成</span>
          {item.endTime && item.startTime && (
            <span className={styles.duration}>
              耗时: {((item.endTime - item.startTime) / 1000).toFixed(1)}s
            </span>
          )}
        </div>
        {item.result.pages && (
          <div className={styles.resultDetails}>
            页数: {item.result.pages.length}
          </div>
        )}
      </div>
    );
  };

  // 渲染错误信息
  const renderErrorInfo = (item: RecognitionItem) => {
    if (renderError) {
      return renderError(item);
    }

    if (!item.error) return null;

    return (
      <div className={styles.errorContainer}>
        <div className={styles.errorMessage}>
          识别失败: {item.error.message}
        </div>
        <button 
          className={styles.retryButton}
          onClick={() => recognizeFile(item.file)}
        >
          重试
        </button>
      </div>
    );
  };

  // 渲染文件项
  const renderFileItem = (item: RecognitionItem) => {
    return (
      <div key={item.id} className={styles.fileItem}>
        <div className={styles.fileInfo}>
          <div className={styles.fileHeader}>
            {renderStatusIcon(item.status)}
            <span className={styles.fileName}>{item.file.name}</span>
            <span className={styles.fileSize}>
              {formatFileSize(item.file.size)}
            </span>
          </div>
          
          {/* 进度显示 */}
          {showProgress && (item.status === RecognitionStatus.PROCESSING || item.status === RecognitionStatus.PENDING) && (
            renderProgressBar(item)
          )}
          
          {/* 结果显示 */}
          {showResults && item.status === RecognitionStatus.COMPLETED && (
            renderRecognitionResult(item)
          )}
          
          {/* 错误显示 */}
          {item.status === RecognitionStatus.FAILED && (
            renderErrorInfo(item)
          )}
        </div>
        
        {/* 操作按钮 */}
        <div className={styles.fileActions}>
          {(item.status === RecognitionStatus.PENDING || item.status === RecognitionStatus.PROCESSING) && (
            <button 
              className={styles.cancelButton}
              onClick={() => cancelRecognition(item.id)}
            >
              取消
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className={classNames(styles.ocrUpload, className)}>
      {/* 上传区域 */}
      <FileUpload
        {...uploadProps}
        onUpload={handleUpload}
        disabled={uploadProps.disabled || isProcessing}
      />
      
      {/* 识别状态和控制 */}
      {totalCount > 0 && (
        <div className={styles.recognitionPanel}>
          <div className={styles.statusHeader}>
            <div className={styles.statusInfo}>
              <span>总计: {totalCount}</span>
              <span>已完成: {completedCount}</span>
              {failedCount > 0 && <span>失败: {failedCount}</span>}
              {isProcessing && <span className={styles.processing}>识别中...</span>}
            </div>
            
            <div className={styles.controls}>
              <button 
                className={styles.detailsToggle}
                onClick={() => setShowDetails(!showDetails)}
              >
                {showDetails ? '隐藏详情' : '显示详情'}
              </button>
              
              {isProcessing && (
                <button 
                  className={styles.cancelAllButton}
                  onClick={cancelAll}
                >
                  取消所有
                </button>
              )}
              
              {failedCount > 0 && (
                <button 
                  className={styles.retryAllButton}
                  onClick={retryFailed}
                >
                  重试失败
                </button>
              )}
              
              {completedCount > 0 && (
                <button 
                  className={styles.clearButton}
                  onClick={clearCompleted}
                >
                  清除已完成
                </button>
              )}
            </div>
          </div>
          
          {/* 文件列表 */}
          {showDetails && (
            <div className={styles.fileList}>
              {items.map(renderFileItem)}
            </div>
          )}
        </div>
      )}
    </div>
  );
} 