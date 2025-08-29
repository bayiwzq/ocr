import { IFile, IWorkspaceFiles, CheckStatus, FileCategory, RecognitionStatus } from '../types/file';
import { IImportConfig } from '../types/import';
import { getWorkspaceImports } from './importStorage';
import { getAllTemplates } from './templateStorage';
import { generateUUID } from './uuid';

const FILE_STORAGE_KEY = 'workspace_files';

// 从导入配置创建文件记录
export function createFileFromImport(importConfig: IImportConfig): IFile {
  const now = new Date().toISOString();
  
  // 根据上传的图片确定文件类别
  let fileCategory: FileCategory = '其他';
  let fileName = '未知文件';
  let templateName: string | undefined;
  
  if (importConfig.uploadedImage) {
    const { name, type } = importConfig.uploadedImage;
    fileName = name;
    
    if (type.startsWith('image/')) {
      fileCategory = '图片';
    }
  }
  
  // 获取模板名称
  if (importConfig.templateId) {
    const templates = getAllTemplates();
    const template = templates.find(t => t.id === importConfig.templateId);
    templateName = template?.name;
  }
  
  return {
    id: generateUUID(),
    workspaceId: importConfig.workspaceId,
    fileName,
    checkStatus: '待核对', // 新导入的文件默认为待核对
    recognitionStatus: '识别中', // 默认为识别中
    fileCategory,
    templateName, // 模板名称
    importConfigId: importConfig.id, // 关联的导入配置ID
    uploadDate: now,
    modifiedTime: now,
    fileSize: importConfig.uploadedImage?.size,
  };
}

// 初始化工作空间的文件数据（从导入记录生成）
export function initWorkspaceFiles(workspaceId: string): void {
  try {
    const existingFiles = getWorkspaceFiles(workspaceId);
    if (existingFiles.length > 0) return; // 如果已有数据则不初始化
    
    // 从导入配置生成文件记录
    const imports = getWorkspaceImports(workspaceId);
    const filesFromImports = imports
      .filter(imp => imp.uploadedImage) // 只有上传了图片的导入配置才生成文件
      .map(imp => createFileFromImport(imp));
    
    if (filesFromImports.length > 0) {
      saveWorkspaceFiles(workspaceId, filesFromImports);
    }
  } catch (error) {
    console.error('Failed to init workspace files:', error);
  }
}

// 添加导入文件到工作空间
export function addImportedFile(importConfig: IImportConfig): void {
  try {
    if (!importConfig.uploadedImage) return; // 没有图片则不创建文件记录
    
    const existingFiles = getWorkspaceFiles(importConfig.workspaceId);
    
    // 检查是否已存在基于importConfigId的文件
    const existingFileIndex = existingFiles.findIndex(file => 
      file.importConfigId === importConfig.id
    );
    
    if (existingFileIndex >= 0) {
      // 如果文件已存在，更新文件信息（保持原有的recognitionStatus）
      const existingFile = existingFiles[existingFileIndex];
      const updatedFile = {
        ...existingFile,
        fileName: importConfig.uploadedImage.name,
        fileSize: importConfig.uploadedImage.size,
        modifiedTime: new Date().toISOString(),
      };
      
      // 更新模板名称
      if (importConfig.templateId) {
        const templates = getAllTemplates();
        const template = templates.find(t => t.id === importConfig.templateId);
        updatedFile.templateName = template?.name;
      }
      
      const updatedFiles = [...existingFiles];
      updatedFiles[existingFileIndex] = updatedFile;
      saveWorkspaceFiles(importConfig.workspaceId, updatedFiles);
    } else {
      // 如果文件不存在，创建新文件
      const newFile = createFileFromImport(importConfig);
      const updatedFiles = [...existingFiles, newFile];
      saveWorkspaceFiles(importConfig.workspaceId, updatedFiles);
    }
  } catch (error) {
    console.error('Failed to add imported file:', error);
  }
}

export function saveWorkspaceFiles(workspaceId: string, files: IFile[]): void {
  try {
    const allWorkspaceFiles = getAllWorkspaceFiles();
    const existingIndex = allWorkspaceFiles.findIndex(wf => wf.workspaceId === workspaceId);
    
    const workspaceFiles: IWorkspaceFiles = {
      workspaceId,
      files,
    };
    
    if (existingIndex >= 0) {
      allWorkspaceFiles[existingIndex] = workspaceFiles;
    } else {
      allWorkspaceFiles.push(workspaceFiles);
    }
    
    localStorage.setItem(FILE_STORAGE_KEY, JSON.stringify(allWorkspaceFiles));
  } catch (error) {
    console.error('Failed to save workspace files:', error);
  }
}

export function getWorkspaceFiles(workspaceId: string): IFile[] {
  try {
    const allWorkspaceFiles = getAllWorkspaceFiles();
    const workspaceFiles = allWorkspaceFiles.find(wf => wf.workspaceId === workspaceId);
    return workspaceFiles ? workspaceFiles.files : [];
  } catch (error) {
    console.error('Failed to get workspace files:', error);
    return [];
  }
}

export function getAllWorkspaceFiles(): IWorkspaceFiles[] {
  try {
    const filesJson = localStorage.getItem(FILE_STORAGE_KEY);
    return filesJson ? JSON.parse(filesJson) : [];
  } catch (error) {
    console.error('Failed to get all workspace files:', error);
    return [];
  }
}

export function deleteWorkspaceFiles(workspaceId: string): void {
  try {
    const allWorkspaceFiles = getAllWorkspaceFiles();
    const filteredFiles = allWorkspaceFiles.filter(wf => wf.workspaceId !== workspaceId);
    localStorage.setItem(FILE_STORAGE_KEY, JSON.stringify(filteredFiles));
  } catch (error) {
    console.error('Failed to delete workspace files:', error);
  }
}

export function updateFileCheckStatus(workspaceId: string, fileId: string, checkStatus: CheckStatus): void {
  try {
    const files = getWorkspaceFiles(workspaceId);
    const updatedFiles = files.map(file => 
      file.id === fileId 
        ? { ...file, checkStatus, modifiedTime: new Date().toISOString() }
        : file
    );
    saveWorkspaceFiles(workspaceId, updatedFiles);
  } catch (error) {
    console.error('Failed to update file check status:', error);
  }
}

// 新增：根据 importConfigId 更新文件的识别状态
export function updateFileRecognitionStatusByImportConfig(
  workspaceId: string,
  importConfigId: string,
  recognitionStatus: RecognitionStatus
): void {
  try {
    console.log('开始更新文件识别状态:', { workspaceId, importConfigId, recognitionStatus });
    
    const files = getWorkspaceFiles(workspaceId);
    console.log('当前工作空间文件列表:', files);
    
    const updatedFiles = files.map(file => {
      if (file.importConfigId === importConfigId) {
        console.log('找到匹配的文件，更新状态:', { 
          fileId: file.id, 
          fileName: file.fileName, 
          oldStatus: file.recognitionStatus, 
          newStatus: recognitionStatus 
        });
        return { ...file, recognitionStatus, modifiedTime: new Date().toISOString() };
      }
      return file;
    });
    
    console.log('更新后的文件列表:', updatedFiles);
    saveWorkspaceFiles(workspaceId, updatedFiles);
    console.log('文件识别状态更新完成');
  } catch (error) {
    console.error('Failed to update file recognition status:', error);
  }
}

export function deleteFile(workspaceId: string, fileId: string): void {
  try {
    const files = getWorkspaceFiles(workspaceId);
    const updatedFiles = files.filter(file => file.id !== fileId);
    saveWorkspaceFiles(workspaceId, updatedFiles);
  } catch (error) {
    console.error('Failed to delete file:', error);
  }
} 