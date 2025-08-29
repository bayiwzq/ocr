import { ITemplate } from '../types/template';

const TEMPLATE_STORAGE_KEY = 'custom_templates';

// 保存模板到缓存
export function saveTemplate(template: ITemplate): void {
  try {
    const templates = getAllTemplates();
    const existingIndex = templates.findIndex(t => t.id === template.id);
    
    if (existingIndex >= 0) {
      templates[existingIndex] = template;
    } else {
      templates.push(template);
    }
    
    localStorage.setItem(TEMPLATE_STORAGE_KEY, JSON.stringify(templates));
  } catch (error) {
    console.error('Failed to save template:', error);
    throw new Error('模板保存失败');
  }
}

// 获取所有模板
export function getAllTemplates(): ITemplate[] {
  try {
    const data = localStorage.getItem(TEMPLATE_STORAGE_KEY);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error('Failed to get templates:', error);
    return [];
  }
}

// 检查模板名称是否已存在
export function checkTemplateNameExists(name: string, excludeId?: string): boolean {
  try {
    const templates = getAllTemplates();
    return templates.some(template => 
      template.name.trim().toLowerCase() === name.trim().toLowerCase() && 
      template.id !== excludeId
    );
  } catch (error) {
    console.error('Failed to check template name:', error);
    return false;
  }
}

// 删除模板
export function deleteTemplate(templateId: string): void {
  try {
    const templates = getAllTemplates();
    const filteredTemplates = templates.filter(t => t.id !== templateId);
    localStorage.setItem(TEMPLATE_STORAGE_KEY, JSON.stringify(filteredTemplates));
  } catch (error) {
    console.error('Failed to delete template:', error);
    throw new Error('模板删除失败');
  }
}

// 获取指定模板
export function getTemplate(templateId: string): ITemplate | null {
  try {
    const templates = getAllTemplates();
    return templates.find(t => t.id === templateId) || null;
  } catch (error) {
    console.error('Failed to get template:', error);
    return null;
  }
}

// 清空所有模板
export function clearAllTemplates(): void {
  try {
    localStorage.removeItem(TEMPLATE_STORAGE_KEY);
  } catch (error) {
    console.error('Failed to clear templates:', error);
  }
} 