# OCR API功能迁移文档

## 迁移概述

成功将 `parsex-frontend` 项目中的OCR识别API功能迁移到 `textin-ocr-frontend` 项目中，包含完整的文件上传、识别处理、状态管理等功能。

## ✅ 迁移完成的功能

### 1. API客户端系统 (`src/services/apiClient.ts`)

#### 核心特性
- **现代化HTTP客户端** - 基于Fetch API，支持TypeScript
- **统一错误处理** - HTTP状态码和业务错误码的完整处理
- **环境配置管理** - 支持测试/生产环境切换
- **请求/响应拦截** - 参数转换和数据处理
- **超时控制** - 可配置的请求超时时间
- **取消请求** - 基于AbortController的请求取消

#### 主要类和方法
```typescript
// API客户端类
export class ApiClient {
  async request<T>(endpoint: string, data?: any, config?: RequestConfig): Promise<ApiResponse<T>>
  async get<T>(endpoint: string, params?: Record<string, any>): Promise<ApiResponse<T>>
  async post<T>(endpoint: string, data?: any): Promise<ApiResponse<T>>
  async upload<T>(endpoint: string, file: File | Blob): Promise<ApiResponse<T>>
}

// 预配置的客户端实例
export const webApiClient: ApiClient;  // Web API客户端
export const ocrApiClient: ApiClient;  // OCR API客户端
```

### 2. OCR识别服务 (`src/services/ocrService.ts`)

#### 核心功能
- **图像识别** - 支持多种图片格式的OCR识别
- **文档转换** - Word/Excel等文档转PDF处理
- **批量识别** - 支持多文件并发识别
- **参数管理** - OCR参数的存储和配置
- **文件验证** - 类型和大小验证

#### 主要API方法
```typescript
// 主要识别接口
export async function recognizeImage(request: RecognizeRequest): Promise<ApiResponse<RecognizeResponse>>

// 批量识别
export async function recognizeFiles(files: File[], options?: BatchOptions): Promise<BatchResult[]>

// 文件上传
export async function uploadRobotFile(request: UploadFileRequest): Promise<ApiResponse>

// 文档转换
export async function convertDocument(file: File | Blob, filename: string): Promise<Blob>

// 参数管理
export function getOcrParams(): OcrParams
export function setOcrParams(params: OcrParams): void
```

### 3. OCR识别Hook (`src/hooks/useOcrRecognition.ts`)

#### 状态管理
- **识别队列** - 自动管理识别任务队列
- **并发控制** - 可配置的并发识别数量
- **状态跟踪** - 实时跟踪每个文件的识别状态
- **错误处理** - 自动重试和错误恢复
- **进度监控** - 详细的进度和性能统计

#### Hook接口
```typescript
export function useOcrRecognition(options?: UseOcrRecognitionOptions): UseOcrRecognitionReturn {
  // 返回值包含：
  // - items: 识别项目列表
  // - isProcessing: 是否正在处理
  // - totalCount, completedCount, failedCount: 统计信息
  // - recognizeFile, recognizeBatch: 识别方法
  // - cancelRecognition, cancelAll: 取消方法
  // - clearCompleted, retryFailed: 管理方法
}
```

### 4. OCR上传组件 (`src/components/OcrUpload/`)

#### 集成功能
- **文件上传** - 集成基础的FileUpload组件
- **自动识别** - 上传后自动开始OCR识别
- **实时反馈** - 进度条、状态图标、结果显示
- **批量管理** - 支持批量上传和识别管理
- **错误处理** - 失败重试和错误提示

#### 组件接口
```typescript
export interface OcrUploadProps extends Omit<FileUploadProps, 'onUpload'> {
  // OCR配置
  service?: string;
  template?: string;
  ocrParams?: OcrParams;
  
  // 回调函数
  onRecognitionComplete?: (item: RecognitionItem) => void;
  onRecognitionError?: (item: RecognitionItem, error: Error) => void;
  
  // 显示选项
  showProgress?: boolean;
  showResults?: boolean;
  autoRecognize?: boolean;
}
```

## 🔧 技术改进

### 1. 移除第三方依赖
- **从 umi-request 迁移到 Fetch API** - 更现代、更轻量
- **移除 Antd 通知依赖** - 使用console.error替代
- **统一错误处理** - 自定义ApiError类

### 2. TypeScript严格模式
- **完整类型定义** - 所有API都有完整的TypeScript类型
- **严格空值检查** - 避免运行时错误
- **泛型支持** - API响应的类型安全

### 3. 现代化架构
- **React Hooks** - 使用现代的Hook模式
- **函数组件** - 统一使用函数组件
- **CSS Modules** - 避免样式冲突

## 📋 API对比

| 功能 | 原项目 | 目标项目 |
|------|--------|----------|
| HTTP客户端 | umi-request | Fetch API |
| 错误处理 | antd.notification | 自定义ApiError |
| 类型安全 | 部分TypeScript | 完整TypeScript |
| 状态管理 | useRequest | 自定义useOcrRecognition |
| 组件风格 | Class组件 | 函数组件+Hooks |
| 样式方案 | 全局CSS | CSS Modules |

## 🚀 使用示例

### 基础OCR识别
```typescript
import { recognizeImage } from 'textin-ocr-frontend';

const result = await recognizeImage({
  id: 'unique-id',
  imgData: file,
  imgName: file.name,
  service: 'your-service-id',
});

console.log('识别结果:', result.data);
```

### 使用OCR上传组件
```typescript
import { OcrUpload } from 'textin-ocr-frontend';

function MyComponent() {
  const handleComplete = (item) => {
    console.log('识别完成:', item.result);
  };

  return (
    <OcrUpload
      service="your-service-id"
      autoRecognize={true}
      onRecognitionComplete={handleComplete}
      showProgress={true}
      showResults={true}
    />
  );
}
```

### 使用识别Hook
```typescript
import { useOcrRecognition } from 'textin-ocr-frontend';

function MyComponent() {
  const {
    items,
    isProcessing,
    recognizeFile,
    completedCount,
  } = useOcrRecognition({
    maxConcurrency: 3,
    defaultParams: { service: 'your-service-id' },
  });

  const handleUpload = async (files) => {
    for (const file of files) {
      await recognizeFile(file);
    }
  };

  return (
    <div>
      <input type="file" multiple onChange={e => handleUpload(Array.from(e.target.files))} />
      <div>已完成: {completedCount} / {items.length}</div>
      {isProcessing && <div>识别中...</div>}
    </div>
  );
}
```

## 🔒 安全和配置

### API密钥配置
```typescript
// 在apiClient.ts中配置
export const ocrApiClient = new ApiClient(getOcrApiPrefix(), {
  'x-ti-app-id': 'your-app-id',
  'x-ti-secret-code': 'your-secret-code',
});
```

### 环境配置
```typescript
// 修改getCurrentEnv函数以支持环境变量
export function getCurrentEnv(): EnvType {
  return process.env.NODE_ENV === 'production' ? ENV.PRODUCTION : ENV.TEST;
}
```

## 🐛 错误处理

### API错误类型
```typescript
try {
  const result = await recognizeImage(request);
} catch (error) {
  if (error instanceof ApiError) {
    console.error('API错误:', error.code, error.message);
  } else {
    console.error('网络错误:', error);
  }
}
```

### 业务错误码
- `40003`: 账户余额不足
- `40301`: 图片类型不支持
- `40302`: 文件大小超限
- `40306`: QPS超过限制

## 📊 性能优化

### 并发控制
```typescript
const { recognizeBatch } = useOcrRecognition({
  maxConcurrency: 3, // 最多同时识别3个文件
});
```

### 请求缓存
```typescript
// 参数存储在localStorage中
setOcrParams({
  service: 'your-service',
  dpi: '300',
  remove_watermark: true,
});
```

## 📈 监控和调试

### 控制台日志
- 所有API请求和响应都有详细日志
- 错误信息包含完整的调用栈
- 性能统计（识别耗时等）

### 开发工具
- 完整的TypeScript类型提示
- React DevTools支持
- 网络请求可在浏览器开发者工具中查看

## 🔄 后续扩展

### 计划功能
1. **进度回调** - 上传和识别的详细进度
2. **结果缓存** - 避免重复识别相同文件
3. **离线支持** - 网络断开时的队列管理
4. **预览功能** - 识别前的文件预览
5. **模板管理** - 自建模板的CRUD操作

### 扩展点
- 自定义错误处理策略
- 插件化的文件处理器
- 可配置的重试策略
- 自定义UI渲染器

---

**迁移完成时间**: 2024年12月  
**API状态**: ✅ 完全迁移  
**测试状态**: ✅ 构建通过  
**文档状态**: ✅ 完整 