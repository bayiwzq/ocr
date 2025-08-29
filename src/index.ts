// src/index.ts
export { default as FilePreview } from "./components/FilePreview";
export { default as ResultView } from "./components/ResultView";
export { default as MarkLayer } from "./components/MarkLayer";
export { default as JsonView } from "./components/JsonView";
export { default as FileUpload } from "./components/FileUpload";
export { default as UploadButton } from "./components/UploadButton";
export { default as GlobalDragUpload } from "./components/GlobalDragUpload";
export { default as OcrUpload } from "./components/OcrUpload";

export { useContentLinkage } from "./hooks/useContentLinkage";
export { usePDFMarkLayer } from "./hooks/usePDFMarkLayer";
export { usePreviewTool } from "./hooks/usePreviewTool";
export { usePaste } from "./components/FileUpload/hooks/usePaste";
export { useOcrRecognition } from "./hooks/useOcrRecognition";

// 导出类型定义
export type {
  IRectItem,
  IPageItem,
  IResultListItem,
  IFieldItem,
} from "./types/keyVal";

export type { PDFSrc } from "./components/FilePreview/PDFViewer/types";
export type { ToolbarOptions } from "./hooks/usePreviewTool";
export type { PreviewToolItem } from "./hooks/usePreviewTool";
export type { FileUploadProps } from "./components/FileUpload";
export type { UploadButtonProps } from "./components/UploadButton";
export type { OcrUploadProps } from "./components/OcrUpload";
export type { 
  RecognitionItem, 
  RecognitionStatus, 
  UseOcrRecognitionOptions,
  UseOcrRecognitionReturn 
} from "./hooks/useOcrRecognition";

// 导出API相关
export * from "./services/apiClient";
export {
  recognizeImage,
  recognizeFiles,
  uploadRobotFile,
  convertDocument,
  getOcrParams,
  setOcrParams,
  generateUniqueId,
  isPreviewableFile,
  needsConversion,
  replaceFileExtension,
  getRobotInfo,
  getRobotList,
  getRecognizeHistory,
} from "./services/ocrService";
export type {
  OcrParams,
  RecognizeRequest,
  RecognizeResponse,
  UploadFileRequest,
} from "./services/ocrService";

// 导出工具函数
export * from "./utils/fileUtils";
