// 字段识别相关的类型定义

// 标注框的坐标信息
export interface IAnnotationBox {
  id: string;
  // 矩形标注使用这些字段
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  label: string;
  // 多边形标注支持
  isPolygon?: boolean;
  polygonPoints?: Array<{ x: number; y: number }>;
}

// 字段识别项
export interface IFieldRecognitionItem {
  id: string;
  annotationName: string;    // 标注名称
  recognizedValue: string;   // 识别的标注值
  currentValue: string;      // 当前输入的值
  isConfirmed: boolean;      // 是否已确认
  hasWarning?: boolean;      // 是否有规则警告
  warnings?: string[];       // 警告信息列表
  annotationBox?: IAnnotationBox; // 标注框信息
  // 印章相关信息（仅用于印章编辑）
  stampInfo?: {
    stampId: string;
    originalValue: string;
  };
}

// 图片信息
export interface IRecognitionImage {
  id: string;
  url: string;
  width: number;
  height: number;
  fileName: string;
}

// 字段设置对话框的props
export interface IFieldSettingDialogProps {
  visible: boolean;
  field: IFieldRecognitionItem | null;
  onClose: () => void;
  onConfirm: (fieldId: string, newValue: string) => void;
  onValueChange: (fieldId: string, newValue: string) => void;
} 