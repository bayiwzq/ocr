import { IImportConfig, IUploadedImage } from '../types/import';
import { generateUUID } from './uuid';

const IMPORT_STORAGE_KEY = 'workspace_imports';

// 工作空间导入数据接口
interface IWorkspaceImports {
  workspaceId: string;
  imports: IImportConfig[];
}

// 保存导入配置
export function saveImportConfig(config: IImportConfig): void {
  try {
    const allWorkspaceImports = getAllWorkspaceImports();
    const workspaceIndex = allWorkspaceImports.findIndex(wi => wi.workspaceId === config.workspaceId);
    
    if (workspaceIndex >= 0) {
      const existingImportIndex = allWorkspaceImports[workspaceIndex].imports.findIndex(imp => imp.id === config.id);
      
      if (existingImportIndex >= 0) {
        // 更新现有配置
        allWorkspaceImports[workspaceIndex].imports[existingImportIndex] = config;
      } else {
        // 添加新配置
        allWorkspaceImports[workspaceIndex].imports.push(config);
      }
    } else {
      // 创建新的工作空间导入数据
      allWorkspaceImports.push({
        workspaceId: config.workspaceId,
        imports: [config],
      });
    }
    
    localStorage.setItem(IMPORT_STORAGE_KEY, JSON.stringify(allWorkspaceImports));
  } catch (error) {
    console.error('Failed to save import config:', error);
  }
}

// 获取工作空间的所有导入配置
export function getWorkspaceImports(workspaceId: string): IImportConfig[] {
  try {
    const allWorkspaceImports = getAllWorkspaceImports();
    const workspaceImports = allWorkspaceImports.find(wi => wi.workspaceId === workspaceId);
    return workspaceImports ? workspaceImports.imports : [];
  } catch (error) {
    console.error('Failed to get workspace imports:', error);
    return [];
  }
}

// 获取所有工作空间的导入数据
export function getAllWorkspaceImports(): IWorkspaceImports[] {
  try {
    const importsJson = localStorage.getItem(IMPORT_STORAGE_KEY);
    return importsJson ? JSON.parse(importsJson) : [];
  } catch (error) {
    console.error('Failed to get all workspace imports:', error);
    return [];
  }
}

// 删除导入配置
export function deleteImportConfig(workspaceId: string, importId: string): void {
  try {
    const allWorkspaceImports = getAllWorkspaceImports();
    const workspaceIndex = allWorkspaceImports.findIndex(wi => wi.workspaceId === workspaceId);
    
    if (workspaceIndex >= 0) {
      allWorkspaceImports[workspaceIndex].imports = allWorkspaceImports[workspaceIndex].imports.filter(
        imp => imp.id !== importId
      );
      
      // 如果工作空间没有导入配置了，删除整个工作空间记录
      if (allWorkspaceImports[workspaceIndex].imports.length === 0) {
        allWorkspaceImports.splice(workspaceIndex, 1);
      }
      
      localStorage.setItem(IMPORT_STORAGE_KEY, JSON.stringify(allWorkspaceImports));
    }
  } catch (error) {
    console.error('Failed to delete import config:', error);
  }
}

// 删除工作空间的所有导入配置
export function deleteWorkspaceImports(workspaceId: string): void {
  try {
    const allWorkspaceImports = getAllWorkspaceImports();
    const filteredImports = allWorkspaceImports.filter(wi => wi.workspaceId !== workspaceId);
    localStorage.setItem(IMPORT_STORAGE_KEY, JSON.stringify(filteredImports));
  } catch (error) {
    console.error('Failed to delete workspace imports:', error);
  }
}

// 根据ID获取导入配置
export function getImportConfigById(workspaceId: string, importId: string): IImportConfig | null {
  try {
    const imports = getWorkspaceImports(workspaceId);
    return imports.find(imp => imp.id === importId) || null;
  } catch (error) {
    console.error('Failed to get import config by id:', error);
    return null;
  }
}

// 清除所有导入数据
export function clearAllImports(): void {
  try {
    localStorage.removeItem(IMPORT_STORAGE_KEY);
  } catch (error) {
    console.error('Failed to clear all imports:', error);
  }
}

// 图片处理工具函数
export function createUploadedImage(file: File): Promise<IUploadedImage> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    
    reader.onload = (e) => {
      try {
        const base64 = e.target?.result as string;
        const uploadedImage: IUploadedImage = {
          id: generateUUID(),
          name: file.name,
          size: file.size,
          type: file.type,
          base64,
          uploadTime: new Date().toISOString(),
        };
        resolve(uploadedImage);
      } catch (error) {
        reject(error);
      }
    };
    
    reader.onerror = () => {
      reject(new Error('Failed to read file'));
    };
    
    reader.readAsDataURL(file);
  });
}

// 验证图片文件
export function validateImageFile(file: File): { valid: boolean; error?: string } {
  // 检查文件类型
  if (!file.type.startsWith('image/')) {
    return { valid: false, error: '请选择有效的图片文件' };
  }
  
  // 检查文件大小 (限制10MB)
  const maxSize = 10 * 1024 * 1024; // 10MB
  if (file.size > maxSize) {
    return { valid: false, error: '图片文件大小不能超过10MB' };
  }
  
  // 检查支持的图片格式
  const supportedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
  if (!supportedTypes.includes(file.type)) {
    return { valid: false, error: '仅支持 JPEG、PNG、GIF、WebP 格式的图片' };
  }
  
  return { valid: true };
} 