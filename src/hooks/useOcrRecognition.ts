/**
 * OCR识别Hook
 * 管理文件识别状态、队列和结果处理
 */

import { useState, useCallback, useRef } from 'react';
import { 
  recognizeImage, 
  recognizeFiles,
  generateUniqueId,
  RecognizeRequest,
  RecognizeResponse,
  OcrParams 
} from '../services/ocrService';
import { ApiError } from '../services/apiClient';

// 识别状态枚举
export enum RecognitionStatus {
  IDLE = 'idle',
  PENDING = 'pending',
  PROCESSING = 'processing',
  COMPLETED = 'completed',
  FAILED = 'failed',
  CANCELLED = 'cancelled',
}

// 文件识别项接口
export interface RecognitionItem {
  id: string;
  file: File;
  status: RecognitionStatus;
  progress: number;
  result?: RecognizeResponse;
  error?: Error;
  startTime?: number;
  endTime?: number;
}

// Hook选项接口
export interface UseOcrRecognitionOptions {
  maxConcurrency?: number;
  defaultParams?: OcrParams;
  onProgress?: (item: RecognitionItem) => void;
  onComplete?: (item: RecognitionItem) => void;
  onError?: (item: RecognitionItem, error: Error) => void;
  onBatchComplete?: (items: RecognitionItem[]) => void;
}

// Hook返回值接口
export interface UseOcrRecognitionReturn {
  // 状态
  items: RecognitionItem[];
  isProcessing: boolean;
  totalCount: number;
  completedCount: number;
  failedCount: number;
  
  // 操作方法
  recognizeFile: (file: File, params?: Partial<RecognizeRequest>) => Promise<RecognitionItem>;
  recognizeBatch: (files: File[], params?: Partial<RecognizeRequest>) => Promise<RecognitionItem[]>;
  cancelRecognition: (id: string) => void;
  cancelAll: () => void;
  clearCompleted: () => void;
  clearAll: () => void;
  retryFailed: () => Promise<void>;
  
  // 查询方法
  getItem: (id: string) => RecognitionItem | undefined;
  getItemsByStatus: (status: RecognitionStatus) => RecognitionItem[];
}

export function useOcrRecognition(options: UseOcrRecognitionOptions = {}): UseOcrRecognitionReturn {
  const {
    maxConcurrency = 3,
    defaultParams = {},
    onProgress,
    onComplete,
    onError,
    onBatchComplete,
  } = options;

  const [items, setItems] = useState<RecognitionItem[]>([]);
  const abortControllersRef = useRef<Map<string, AbortController>>(new Map());

  // 计算状态统计
  const isProcessing = items.some(item => 
    item.status === RecognitionStatus.PENDING || item.status === RecognitionStatus.PROCESSING
  );
  const totalCount = items.length;
  const completedCount = items.filter(item => item.status === RecognitionStatus.COMPLETED).length;
  const failedCount = items.filter(item => item.status === RecognitionStatus.FAILED).length;

  // 更新单个项目
  const updateItem = useCallback((id: string, updates: Partial<RecognitionItem>) => {
    setItems(prevItems => 
      prevItems.map(item => 
        item.id === id ? { ...item, ...updates } : item
      )
    );
  }, []);

  // 添加新项目
  const addItem = useCallback((file: File): RecognitionItem => {
    const newItem: RecognitionItem = {
      id: generateUniqueId(),
      file,
      status: RecognitionStatus.PENDING,
      progress: 0,
      startTime: Date.now(),
    };

    setItems(prevItems => [...prevItems, newItem]);
    return newItem;
  }, []);

  // 处理单个文件识别
  const processRecognition = useCallback(async (
    item: RecognitionItem, 
    params: Partial<RecognizeRequest>
  ) => {
    const abortController = new AbortController();
    abortControllersRef.current.set(item.id, abortController);

    try {
      // 更新状态为处理中
      updateItem(item.id, { 
        status: RecognitionStatus.PROCESSING,
        progress: 10 
      });
      onProgress?.(item);

      // 构建识别请求
      const request: RecognizeRequest = {
        id: item.id,
        imgData: item.file,
        imgName: item.file.name,
        ...defaultParams,
        ...params,
      };

      // 调用识别API
      const response = await recognizeImage(request);

      // 检查是否被取消
      if (abortController.signal.aborted) {
        updateItem(item.id, { status: RecognitionStatus.CANCELLED });
        return;
      }

      // 更新成功结果
      const updatedItem: Partial<RecognitionItem> = {
        status: RecognitionStatus.COMPLETED,
        progress: 100,
        result: response.data,
        endTime: Date.now(),
      };

      updateItem(item.id, updatedItem);
      onComplete?.({ ...item, ...updatedItem } as RecognitionItem);

    } catch (error) {
      // 检查是否被取消
      if (abortController.signal.aborted) {
        updateItem(item.id, { status: RecognitionStatus.CANCELLED });
        return;
      }

      // 更新失败状态
      const updatedItem: Partial<RecognitionItem> = {
        status: RecognitionStatus.FAILED,
        error: error as Error,
        endTime: Date.now(),
      };

      updateItem(item.id, updatedItem);
      onError?.({ ...item, ...updatedItem } as RecognitionItem, error as Error);

    } finally {
      abortControllersRef.current.delete(item.id);
    }
  }, [defaultParams, updateItem, onProgress, onComplete, onError]);

  // 识别单个文件
  const recognizeFile = useCallback(async (
    file: File, 
    params: Partial<RecognizeRequest> = {}
  ): Promise<RecognitionItem> => {
    const item = addItem(file);
    
    // 异步处理，不阻塞返回
    processRecognition(item, params).catch(console.error);
    
    return item;
  }, [addItem, processRecognition]);

  // 批量识别文件
  const recognizeBatch = useCallback(async (
    files: File[], 
    params: Partial<RecognizeRequest> = {}
  ): Promise<RecognitionItem[]> => {
    const newItems = files.map(file => addItem(file));
    
    // 使用队列控制并发
    const processQueue = async () => {
      const batches: RecognitionItem[][] = [];
      for (let i = 0; i < newItems.length; i += maxConcurrency) {
        batches.push(newItems.slice(i, i + maxConcurrency));
      }

      for (const batch of batches) {
        await Promise.all(
          batch.map(item => processRecognition(item, params))
        );
      }

      onBatchComplete?.(newItems);
    };

    // 异步处理批量任务
    processQueue().catch(console.error);
    
    return newItems;
  }, [addItem, processRecognition, maxConcurrency, onBatchComplete]);

  // 取消单个识别
  const cancelRecognition = useCallback((id: string) => {
    const controller = abortControllersRef.current.get(id);
    if (controller) {
      controller.abort();
      updateItem(id, { status: RecognitionStatus.CANCELLED });
    }
  }, [updateItem]);

  // 取消所有识别
  const cancelAll = useCallback(() => {
    abortControllersRef.current.forEach(controller => controller.abort());
    abortControllersRef.current.clear();
    
    setItems(prevItems => 
      prevItems.map(item => 
        item.status === RecognitionStatus.PENDING || item.status === RecognitionStatus.PROCESSING
          ? { ...item, status: RecognitionStatus.CANCELLED }
          : item
      )
    );
  }, []);

  // 清除已完成的项目
  const clearCompleted = useCallback(() => {
    setItems(prevItems => 
      prevItems.filter(item => 
        item.status !== RecognitionStatus.COMPLETED && 
        item.status !== RecognitionStatus.CANCELLED
      )
    );
  }, []);

  // 清除所有项目
  const clearAll = useCallback(() => {
    cancelAll();
    setItems([]);
  }, [cancelAll]);

  // 重试失败的项目
  const retryFailed = useCallback(async () => {
    const failedItems = items.filter(item => item.status === RecognitionStatus.FAILED);
    
    for (const item of failedItems) {
      updateItem(item.id, { 
        status: RecognitionStatus.PENDING,
        error: undefined,
        startTime: Date.now(),
      });
      
      // 重新处理
      processRecognition(item, {}).catch(console.error);
    }
  }, [items, updateItem, processRecognition]);

  // 查询方法
  const getItem = useCallback((id: string) => {
    return items.find(item => item.id === id);
  }, [items]);

  const getItemsByStatus = useCallback((status: RecognitionStatus) => {
    return items.filter(item => item.status === status);
  }, [items]);

  return {
    // 状态
    items,
    isProcessing,
    totalCount,
    completedCount,
    failedCount,
    
    // 操作方法
    recognizeFile,
    recognizeBatch,
    cancelRecognition,
    cancelAll,
    clearCompleted,
    clearAll,
    retryFailed,
    
    // 查询方法
    getItem,
    getItemsByStatus,
  };
} 