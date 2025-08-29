export type CheckStatus = '待核对' | '已确认' | '推迟处理' | '已拒绝';
export type RecognitionStatus = '识别中' | '识别成功' | '识别失败';
export type FileCategory = 'PDF' | '图片' | 'Word' | 'Excel' | '其他';

export interface IFile {
  id: string;
  workspaceId: string;
  fileName: string;
  checkStatus: CheckStatus;
  recognitionStatus: RecognitionStatus;
  fileCategory: FileCategory;
  templateName?: string; // 模板名称
  importConfigId?: string; // 关联的导入配置ID
  uploadDate: string;
  modifiedTime: string;
  fileSize?: number;
  filePath?: string;
}

export interface IWorkspaceFiles {
  workspaceId: string;
  files: IFile[];
} 