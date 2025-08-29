/**
 * OCR识别服务
 * 包含文件上传、识别、参数处理等功能
 */

import { ocrApiClient, webApiClient, ApiResponse } from './apiClient';
import { buildUrlWithParams } from './apiClient';

// 文件类型定义
export const UPPERCASE_FILE_TYPES = ['DOC', 'DOCX', 'XLS', 'XLSX', 'PPT', 'PPTX'];

// 支持预览的文件类型
export function isPreviewableFile(filename: string): boolean {
  return /\.(jpg|jpeg|pjp|pjpeg|jfif|png|bmp|tif[f]?|webp|svg|heif|heic|pdf)$/i.test(filename);
}

// 判断是否为图片文件
export function isImageFile(filename: string): boolean {
  return /\.(jpg|jpeg|pjp|pjpeg|jfif|png|bmp|tif[f]?|webp|svg|heif|heic)$/i.test(filename);
}

// 需要转换的文档类型
export function needsConversion(filename: string): boolean {
  return !isPreviewableFile(filename);
}

// 替换文件后缀名
export function replaceFileExtension(filename: string, newExtension: string): string {
  const lastDotIndex = filename.lastIndexOf('.');
  if (lastDotIndex === -1) return `${filename}.${newExtension}`;
  return `${filename.substring(0, lastDotIndex)}.${newExtension}`;
}

// OCR参数接口
export interface OcrParams {
  // 基础参数
  service?: string;           // 机器人服务ID
  template?: string;          // 自建模板ID
  dpi?: string;              // DPI设置
  get_image?: string;        // 获取图片类型: 'page' | 'objects' | 'both'
  page_details?: number;     // 页面详情

  // 图片处理参数
  remove_watermark?: boolean; // 去水印
  crop_enhance?: boolean;     // 裁剪增强
  crop_dewarp?: boolean;      // 纠偏

  // 自定义API参数
  custom_api?: string;        // 自定义API地址
  'x-ti-app-id'?: string;    // 应用ID
  'x-ti-secret-code'?: string; // 密钥

  // 其他参数
  [key: string]: any;
}

// 识别请求接口
export interface RecognizeRequest {
  id?: string;
  imgData?: File | Blob;
  imgName?: string;
  service?: string;
  template?: string;
  exampleFlag?: boolean;
  queryParams?: Record<string, any>;
}

// 识别响应接口
export interface RecognizeResponse {
  id: string;
  result: any;
  pages?: Array<{
    page_number: number;
    angle?: number;
    [key: string]: any;
  }>;
  metrics?: Array<{
    page_id: number;
    angle: number;
    dpi?: string;
    [key: string]: any;
  }>;
  dpi?: string;
  [key: string]: any;
}

// 文件上传请求接口
export interface UploadFileRequest {
  service: string;
  data: File | Blob;
  [key: string]: any;
}

/**
 * 获取OCR参数设置
 * 从本地存储或其他地方获取用户的参数配置
 */
export function getOcrParams(): OcrParams {
  try {
    const stored = localStorage.getItem('ocr_params');
    return stored ? JSON.parse(stored) : {};
  } catch {
    return {};
  }
}

/**
 * 设置OCR参数
 * 保存用户的参数配置到本地存储
 */
export function setOcrParams(params: OcrParams): void {
  try {
    localStorage.setItem('ocr_params', JSON.stringify(params));
  } catch (error) {
    console.warn('Failed to save OCR params:', error);
  }
}

/**
 * 生成唯一ID
 */
export function generateUniqueId(): string {
  return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * 上传文件到机器人服务
 */
export async function uploadRobotFile(request: UploadFileRequest): Promise<ApiResponse> {
  const { data, ...params } = request;
  
  const endpoint = buildUrlWithParams('/robot/recognize', params);
  
  return webApiClient.upload(endpoint, data, {
    headers: {
      'Content-Type': 'application/octet-stream',
    },
  });
}

/**
 * OCR图像识别
 * 主要的识别接口，支持多种参数配置
 */
export async function recognizeImage(request: RecognizeRequest): Promise<ApiResponse<RecognizeResponse>> {
  const {
    service,
    template,
    id,
    imgData,
    imgName,
    exampleFlag = false,
    queryParams,
  } = request;

  // 构建请求参数
  let requestParams: Record<string, any> = {
    img_name: imgName,
    history_id: id,
  };

  // 处理特殊文件类型
  const isUppercaseFile = UPPERCASE_FILE_TYPES.some(type => 
    imgName?.toUpperCase().endsWith(type)
  );
  if (isUppercaseFile && imgName) {
    requestParams.img_name = replaceFileExtension(imgName, 'pdf');
  }

  // 设置服务或模板
  if (service) {
    requestParams.service = service;
  }
  if (template) {
    requestParams.template = template;
  }

  // 处理示例标志
  if (exampleFlag) {
    const { history_id, ...cleanParams } = requestParams;
    requestParams = { ...cleanParams, img_name: id };
  }

  // 添加时间戳（用于上传文件）
  if (imgData) {
    const { history_id, ...cleanParams } = requestParams;
    requestParams = {
      ...cleanParams,
      c_time: Date.now(),
    };
  }

  // 合并用户设置的参数
  const userParams = getOcrParams();
  if (userParams && Object.keys(userParams).length > 0) {
    requestParams = { ...requestParams, ...userParams };
  }

  // 合并查询参数
  if (queryParams) {
    requestParams = { ...requestParams, ...queryParams };
  }

  // 处理Markdown模式特殊逻辑
  const filename = requestParams.img_name || requestParams.file_name || '';
  const needOcrPreview = requestParams.remove_watermark || 
                        requestParams.crop_enhance || 
                        requestParams.crop_dewarp;
  const cannotPreview = (!exampleFlag || requestParams.file_name) && needsConversion(filename);

  if (needOcrPreview || cannotPreview) {
    requestParams.get_image = ['objects', 'both'].includes(requestParams.get_image) ? 'both' : 'page';
    requestParams.page_details = 1;
  }

  // 提取API配置
  const { 
    custom_api, 
    'x-ti-app-id': appId, 
    'x-ti-secret-code': secretCode, 
    ...urlParams 
  } = requestParams;

  const endpoint = custom_api || 'https://api.textin.com/ai/service/v1/pdf_to_markdown';
  const url = buildUrlWithParams(endpoint, urlParams);

  // 构建请求配置
  const requestConfig: any = {
    headers: {},
  };

  if (appId) {
    requestConfig.headers['x-ti-app-id'] = appId;
  }
  if (secretCode) {
    requestConfig.headers['x-ti-secret-code'] = secretCode;
  }

  // 发送请求
  if (imgData) {
    return ocrApiClient.upload(url, imgData, requestConfig);
  } else {
    return ocrApiClient.post(url, undefined, requestConfig);
  }
}

/**
 * 文档转换服务
 * 将Word/Excel等文档转换为PDF
 */
export async function convertDocument(
  file: File | Blob, 
  filename: string
): Promise<Blob> {
  const params = { filename };
  const endpoint = buildUrlWithParams('/files/doc_convert', params);
  
  const response = await webApiClient.upload(endpoint, file, {
    responseType: 'blob',
    timeout: 5000,
  });

  return response.data;
}

/**
 * 批量识别文件
 * 支持多个文件的并发识别
 */
export async function recognizeFiles(
  files: File[],
  options: {
    service?: string;
    template?: string;
    maxConcurrency?: number;
    onProgress?: (completed: number, total: number) => void;
    onFileComplete?: (file: File, result: any, error?: Error) => void;
  } = {}
): Promise<Array<{ file: File; result?: any; error?: Error }>> {
  const {
    service,
    template,
    maxConcurrency = 3,
    onProgress,
    onFileComplete,
  } = options;

  const results: Array<{ file: File; result?: any; error?: Error }> = [];
  let completed = 0;

  const processFile = async (file: File) => {
    try {
      const result = await recognizeImage({
        id: generateUniqueId(),
        imgData: file,
        imgName: file.name,
        service,
        template,
      });

      const fileResult = { file, result: result.data };
      results.push(fileResult);
      onFileComplete?.(file, result.data);
    } catch (error) {
      const fileResult = { file, error: error as Error };
      results.push(fileResult);
      onFileComplete?.(file, undefined, error as Error);
    } finally {
      completed++;
      onProgress?.(completed, files.length);
    }
  };

  // 使用Promise.all控制并发数量
  const batches: Promise<void>[][] = [];
  for (let i = 0; i < files.length; i += maxConcurrency) {
    const batch = files
      .slice(i, i + maxConcurrency)
      .map(file => processFile(file));
    batches.push(batch);
  }

  // 按批次处理
  for (const batch of batches) {
    await Promise.all(batch);
  }

  return results;
}

/**
 * 获取机器人详情
 */
export async function getRobotInfo(service: string): Promise<ApiResponse> {
  return webApiClient.get(`/robot/info/${service}`);
}

/**
 * 获取机器人列表
 */
export async function getRobotList(): Promise<ApiResponse> {
  return webApiClient.get('/robot/list');
}

/**
 * 获取识别历史
 */
export async function getRecognizeHistory(params: {
  pageNum?: number;
  pageSize?: number;
  service?: string;
}): Promise<ApiResponse> {
  return webApiClient.get('/robot/history', params);
} 