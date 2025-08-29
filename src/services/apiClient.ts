/**
 * API客户端配置
 * 基于原项目的request配置，适配目标项目风格
 */

// 环境配置
export const ENV = {
  TEST: 'test',
  PRODUCTION: 'production',
} as const;

export type EnvType = typeof ENV[keyof typeof ENV];

// API服务器地址配置
export const API_URLS = {
  [ENV.TEST]: 'https://web-api.textin.com',
  [ENV.PRODUCTION]: 'https://web-api.textin.com',
};

export const OCR_URLS = {
  [ENV.TEST]: 'https://api.textin.com',
  [ENV.PRODUCTION]: 'https://api.textin.com',
};

// 获取当前环境
export function getCurrentEnv(): EnvType {
  // 可以通过环境变量或其他方式判断
  return ENV.PRODUCTION;
}

// 获取API前缀
export function getWebApiPrefix(): string {
  return API_URLS[getCurrentEnv()];
}

export function getOcrApiPrefix(): string {
  return OCR_URLS[getCurrentEnv()];
}

// HTTP状态码错误信息
export const HTTP_ERROR_MESSAGES: Record<number, string> = {
  200: '服务器成功返回请求的数据。',
  201: '新建或修改数据成功。',
  202: '一个请求已经进入后台排队（异步任务）。',
  204: '删除数据成功。',
  400: '发出的请求有错误，服务器没有进行新建或修改数据的操作。',
  401: '登录失效',
  403: '用户得到授权，但是访问是被禁止的。',
  404: '发出的请求针对的是不存在的记录，服务器没有进行操作。',
  406: '验证码错误',
  410: '请求的资源被永久删除，且不会再得到的。',
  413: '上传的文件太大',
  422: '当创建一个对象时，发生一个验证错误。',
  500: '服务器发生错误，请检查服务器。',
  502: '网关错误。',
  503: '服务不可用，服务器暂时过载或维护。',
  504: '网关超时。',
  440: '请求频繁',
};

// 业务错误码信息
export const BUSINESS_ERROR_MESSAGES: Record<string, string> = {
  40003: '账户余额不足',
  40004: '参数错误，请查看技术文档，检查传参',
  40007: '机器人不存在或未发布',
  40008: '机器人未开通，请至市场开通后重试',
  40301: '图片类型不支持',
  40302: '上传文件大小不符，文件大小不超过 50M',
  40303: '文件类型不支持',
  40304: '图片尺寸不符，图像宽高须介于 20 和 10000（像素）之间',
  40305: '识别文件未上传',
  40306: 'qps超过限制',
  30203: '基础服务故障，请稍后重试',
};

// API响应基础类型
export interface ApiResponse<T = any> {
  code: number;
  msg: string;
  data?: T;
  result?: T;
  message?: string;
}

// 请求配置接口
export interface RequestConfig {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  headers?: Record<string, string>;
  timeout?: number;
  responseType?: 'json' | 'blob' | 'text';
  onUploadProgress?: (progressEvent: ProgressEvent) => void;
}

// API错误类
export class ApiError extends Error {
  public code: number;
  public response?: Response;

  constructor(message: string, code: number, response?: Response) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.response = response;
  }
}

// 错误处理函数
export function handleApiError(error: any): never {
  if (error instanceof ApiError) {
    throw error;
  }

  if (error.response) {
    const { status } = error.response;
    const message = HTTP_ERROR_MESSAGES[status] || `请求失败 (${status})`;
    console.error(`API Error ${status}:`, message);
    throw new ApiError(message, status, error.response);
  }

  if (error.name === 'AbortError') {
    throw new ApiError('请求被取消', 0);
  }

  if (error.name === 'TypeError' && error.message.includes('fetch')) {
    throw new ApiError('网络连接失败，请检查网络设置', 0);
  }

  console.error('Unknown API Error:', error);
  throw new ApiError('网络异常，请稍后重试', 0);
}

// 参数转换工具函数
export function objectKeyToSnakeCase(obj: Record<string, any>): Record<string, any> {
  const result: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj)) {
    const snakeKey = key.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
    result[snakeKey] = value;
  }
  return result;
}

// URL参数拼接
export function buildUrlWithParams(baseUrl: string, params: Record<string, any>): string {
  const url = new URL(baseUrl, window.location.origin);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      url.searchParams.append(key, String(value));
    }
  });
  return url.toString();
}

// 基础API客户端类
export class ApiClient {
  private baseUrl: string;
  private defaultHeaders: Record<string, string>;

  constructor(baseUrl: string, defaultHeaders: Record<string, string> = {}) {
    this.baseUrl = baseUrl;
    this.defaultHeaders = {
      'Cache-Control': 'no-cache',
      'pragma': 'no-cache',
      ...defaultHeaders,
    };
  }

  async request<T = any>(
    endpoint: string,
    data?: any,
    config: RequestConfig = {}
  ): Promise<ApiResponse<T>> {
    const {
      method = 'GET',
      headers = {},
      timeout = 30000,
      responseType = 'json',
      onUploadProgress,
    } = config;

    const url = endpoint.startsWith('http') ? endpoint : `${this.baseUrl}${endpoint}`;
    
    const requestHeaders = {
      ...this.defaultHeaders,
      ...headers,
    };

    const abortController = new AbortController();
    const timeoutId = setTimeout(() => abortController.abort(), timeout);

    try {
      let body: any;
      
      if (data) {
        if (data instanceof File || data instanceof Blob) {
          body = data;
        } else if (data instanceof FormData) {
          body = data;
        } else {
          requestHeaders['Content-Type'] = 'application/json';
          body = JSON.stringify(objectKeyToSnakeCase(data));
        }
      }

      const response = await fetch(url, {
        method,
        headers: requestHeaders,
        body,
        signal: abortController.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new ApiError(
          HTTP_ERROR_MESSAGES[response.status] || `HTTP ${response.status}`,
          response.status,
          response
        );
      }

      let responseData: any;
      if (responseType === 'blob') {
        responseData = await response.blob();
      } else if (responseType === 'text') {
        responseData = await response.text();
      } else {
        responseData = await response.json();
      }

      // 处理业务错误
      if (responseType === 'json' && responseData.code !== undefined && responseData.code !== 200) {
        const errorMessage = BUSINESS_ERROR_MESSAGES[responseData.code] || responseData.msg || '请求失败';
        throw new ApiError(errorMessage, responseData.code);
      }

      return responseData;
    } catch (error) {
      clearTimeout(timeoutId);
      handleApiError(error);
    }
  }

  // GET请求
  async get<T = any>(endpoint: string, params?: Record<string, any>, config?: RequestConfig): Promise<ApiResponse<T>> {
    const url = params ? buildUrlWithParams(endpoint, params) : endpoint;
    return this.request<T>(url, undefined, { ...config, method: 'GET' });
  }

  // POST请求
  async post<T = any>(endpoint: string, data?: any, config?: RequestConfig): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, data, { ...config, method: 'POST' });
  }

  // PUT请求
  async put<T = any>(endpoint: string, data?: any, config?: RequestConfig): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, data, { ...config, method: 'PUT' });
  }

  // DELETE请求
  async delete<T = any>(endpoint: string, config?: RequestConfig): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, undefined, { ...config, method: 'DELETE' });
  }

  // 文件上传
  async upload<T = any>(
    endpoint: string,
    file: File | Blob,
    config?: RequestConfig & { onProgress?: (progress: number) => void }
  ): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, file, {
      ...config,
      method: 'POST',
      headers: {
        'Content-Type': 'application/octet-stream',
        ...config?.headers,
      },
    });
  }
}

// 创建默认的API客户端实例
export const webApiClient = new ApiClient(getWebApiPrefix());
export const ocrApiClient = new ApiClient(getOcrApiPrefix(), {
  'x-ti-app-id': '9d8d92b9d7755151c5c308cb0dfa65ee',
  'x-ti-secret-code': '946c2e338b5906bc3bf4aa0bb16af29d',
}); 