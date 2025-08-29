// 文件分辨率选项
export type FileResolution = 72 | 144 | 216;

// 表格语法选项
export type TableSyntax = 'html' | 'md' | 'none';

// 获取页面图片选项
export type PageImages = 'objects' | 'page' | 'none' | 'both';

// 图片类型选项
export type ImageType = 'base64str' | 'default';

// 解析模式选项
export type ParseMode = 'scan' | 'auto';

// 非正文展示模式选项
export type NonTextMode = 'annotation' | 'none' | 'body';

// 公式识别等级选项
export type FormulaLevel = 0 | 1 | 2;

// 上传图片信息接口
export interface IUploadedImage {
  id: string;
  name: string;
  size: number;
  type: string;
  base64: string;
  uploadTime: string;
}

// 导入配置接口
export interface IImportConfig {
  // 基本信息
  id: string;                             // 导入配置ID
  workspaceId: string;                    // 关联的工作空间ID
  templateId: string | null;              // 关联的模板标注ID
  uploadedImage: IUploadedImage | null;   // 上传的图片信息
  
  // 输入框字段
  pdfPassword: string;                    // PDF密码
  parseStartPage: number | null;          // 解析起点页码
  parsePageCount: number;                 // 解析的页数
  
  // 下拉框字段
  fileResolution: FileResolution;         // 文件分辨率
  tableSyntax: TableSyntax;              // 表格语法
  pageImages: PageImages;                // 获取页面图片
  imageType: ImageType;                  // 图片类型
  parseMode: ParseMode;                  // 解析模式
  nonTextMode: NonTextMode;              // 非正文展示模式
  formulaLevel: FormulaLevel;            // 公式识别等级
  
  // 勾选框字段
  recognizeTitle: boolean;               // 识别文档标题
  getJsonResult: boolean;                // 获取JSON结果
  getDirectory: boolean;                 // 目录
  getPageElements: boolean;              // 获取页面元素
  getTextLineDetails: boolean;           // 获取文本行详情
  getExcelFile: boolean;                 // 获取Excel文件
  fullTextResult: boolean;               // 全文识别结果
  mergeParaAndTable: boolean;            // 合并段落和表格
  applyImageAnalysis: boolean;           // apply_image_analysis
  removeWatermark: boolean;              // 去水印
  edgeEnhancement: boolean;              // 切边增强
  edgeCorrection: boolean;               // 切边矫正
}

// 默认配置（不包含基本信息字段）
export const DEFAULT_IMPORT_CONFIG_BASE = {
  pdfPassword: '',
  parseStartPage: null,
  parsePageCount: 1000,
  fileResolution: 144 as FileResolution,
  tableSyntax: 'html' as TableSyntax, // 默认为html
  pageImages: 'none' as PageImages, // 默认为none，不返回任何图像
  imageType: 'default' as ImageType,
  parseMode: 'scan' as ParseMode,
  nonTextMode: 'annotation' as NonTextMode, // 默认为annotation
  formulaLevel: 0 as FormulaLevel, // 默认为0，全识别
  recognizeTitle: true, // 默认为1，生成标题
  getJsonResult: true, // 默认为1，返回detail字段
  getDirectory: false, // 默认为0，不返回catalog字段
  getPageElements: true, // 默认为1，返回pages字段
  getTextLineDetails: false, // 默认为0，不返回raw_ocr
  getExcelFile: false, // 默认为0，不返回excel
  fullTextResult: false, // 默认为0，不返回char_pos
  mergeParaAndTable: true, // 默认为1，合并段落和表格
  applyImageAnalysis: false, // 默认为0，不进行图像分析
  removeWatermark: false, // 默认为0，不去水印
  edgeEnhancement: false, // 默认为0，不开启图表识别
  edgeCorrection: false, // 默认为0，不进行切边矫正
};

// 创建默认导入配置的工厂函数
export const createDefaultImportConfig = (workspaceId: string, id?: string): IImportConfig => ({
  id: id || '',
  workspaceId,
  templateId: null,
  uploadedImage: null,
  ...DEFAULT_IMPORT_CONFIG_BASE,
}); 