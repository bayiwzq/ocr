# 文件上传组件使用指南

本项目新增了一套完整的文件上传组件，支持拖拽、点击选择和粘贴等多种上传方式。

## 组件概览

### 1. FileUpload - 文件上传拖拽区域
功能完整的文件上传组件，支持拖拽和点击上传。

```tsx
import { FileUpload } from 'textin-ocr-frontend';

function MyComponent() {
  const handleUpload = (files: File[]) => {
    console.log('上传的文件:', files);
  };

  return (
    <FileUpload
      onUpload={handleUpload}
      multiple={true}
      maxUploadNum={10}
      size={20}
      accept=".png,.jpg,.jpeg,.pdf,.tif,.tiff"
    />
  );
}
```

#### Props
- `onUpload: (files: File[]) => void` - 文件上传回调
- `multiple?: boolean` - 是否支持多选，默认 true
- `maxUploadNum?: number` - 最大上传数量，默认 50
- `size?: number` - 文件大小限制（MB），默认 10
- `accept?: string` - 接受的文件类型，默认 '.png,.jpg,.jpeg,.pdf,.tif,.tiff'
- `noPaste?: boolean` - 是否禁用粘贴功能，默认 false
- `disabled?: boolean` - 是否禁用，默认 false
- `children?: ReactElement` - 自定义内容
- `className?: string` - 自定义样式类名

### 2. UploadButton - 上传按钮
简洁的按钮形式上传组件。

```tsx
import { UploadButton } from 'textin-ocr-frontend';

function MyComponent() {
  const handleUpload = (files: File[]) => {
    console.log('上传的文件:', files);
  };

  return (
    <UploadButton
      onUpload={handleUpload}
      multiple={true}
      accept=".png,.jpg,.jpeg,.pdf"
    >
      📁 选择文件
    </UploadButton>
  );
}
```

#### Props
- `onUpload: (files: File[]) => void` - 文件上传回调
- `multiple?: boolean` - 是否支持多选，默认 false
- `accept?: string` - 接受的文件类型，默认 '.png,.jpg,.jpeg,.pdf'
- `maxSize?: number` - 文件大小限制（MB），默认 10
- `disabled?: boolean` - 是否禁用，默认 false
- `className?: string` - 自定义样式类名
- `children?: ReactNode` - 按钮内容

### 3. GlobalDragUpload - 全局拖拽上传
提供全局拖拽上传功能，通常包裹在应用的根组件。

```tsx
import { GlobalDragUpload } from 'textin-ocr-frontend';

function App() {
  const handleUpload = (files: File[]) => {
    console.log('全局拖拽上传:', files);
  };

  return (
    <GlobalDragUpload onUpload={handleUpload}>
      <div>
        {/* 你的应用内容 */}
      </div>
    </GlobalDragUpload>
  );
}
```

#### Props
- `onUpload?: (files: File[]) => void` - 文件上传回调
- `multiple?: boolean` - 是否支持多选，默认 true
- `disabled?: boolean` - 是否禁用，默认 false
- `children?: ReactNode` - 子组件

## Hook

### usePaste - 粘贴上传Hook
处理键盘粘贴上传功能。

```tsx
import { usePaste } from 'textin-ocr-frontend';

function MyComponent() {
  usePaste({
    onPaste: (files: File[]) => {
      console.log('粘贴的文件:', files);
    }
  });

  return <div>支持Ctrl+V粘贴上传</div>;
}
```

## 工具函数

### 文件验证和处理
```tsx
import {
  validateFileType,
  validateFileSize,
  formatFileSize,
  getFileExtension,
  isImageFile,
  isPDFFile
} from 'textin-ocr-frontend';

// 验证文件类型
const isValid = validateFileType(file, '.png,.jpg,.pdf');

// 验证文件大小
const isSizeValid = validateFileSize(file, 10); // 10MB

// 格式化文件大小
const sizeText = formatFileSize(file.size); // "2.5 MB"

// 获取文件扩展名
const ext = getFileExtension(file.name); // ".pdf"

// 检查是否为图片
const isImage = isImageFile(file);

// 检查是否为PDF
const isPDF = isPDFFile(file);
```

## 特性

### 🎯 多种上传方式
- **拖拽上传**: 支持拖拽文件到指定区域
- **点击上传**: 点击按钮或区域选择文件
- **粘贴上传**: 支持Ctrl+V粘贴图片文件
- **全局拖拽**: 在任意位置拖拽文件即可上传

### 📋 文件验证
- **类型验证**: 自动验证文件扩展名和MIME类型
- **大小验证**: 限制单个文件的最大大小
- **数量限制**: 控制单次上传的文件数量

### 🎨 高度可定制
- **自定义样式**: 支持CSS Modules和className
- **自定义内容**: 可以完全自定义上传区域的内容
- **禁用状态**: 支持禁用上传功能

### 🔧 开发友好
- **TypeScript**: 完整的类型定义
- **零依赖**: 不依赖任何UI库（如Antd）
- **现代化**: 使用现代React Hooks和函数组件

## 迁移说明

如果你正在从原项目迁移上传功能，主要变化如下：

### 从 DragUpload 迁移到 FileUpload
```tsx
// 原代码
import DragUpload from '@/components/DragUpload';

<DragUpload
  onUpload={handleUpload}
  multiple={true}
  maxUploadNum={50}
/>

// 新代码
import { FileUpload } from 'textin-ocr-frontend';

<FileUpload
  onUpload={handleUpload}
  multiple={true}
  maxUploadNum={50}
/>
```

### 移除Antd依赖
新组件不再依赖Antd，使用原生HTML和CSS实现，更加轻量和可控。

### CSS模块化
所有样式使用CSS Modules，避免全局样式冲突：
```tsx
// 自定义样式
<FileUpload 
  className="my-custom-upload"
  onUpload={handleUpload} 
/>
```

## 最佳实践

1. **全局拖拽**: 在应用根组件使用`GlobalDragUpload`提供最佳用户体验
2. **文件验证**: 始终在客户端进行基础的文件类型和大小验证
3. **用户反馈**: 提供清晰的上传状态和错误提示
4. **性能优化**: 对于大文件，考虑分片上传或压缩处理 