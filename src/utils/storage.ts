import { IAnnotationData } from '../types/template';

const STORAGE_KEY = 'template_annotations';

export function saveAnnotations(templateId: string, annotations: IAnnotationData): void {
  try {
    const allData = getAllAnnotations();
    allData[templateId] = annotations;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(allData));
  } catch (error) {
    console.error('Failed to save annotations:', error);
  }
}

export function getAnnotations(templateId: string): IAnnotationData | null {
  try {
    const allData = getAllAnnotations();
    return allData[templateId] || null;
  } catch (error) {
    console.error('Failed to get annotations:', error);
    return null;
  }
}

export function getAllAnnotations(): Record<string, IAnnotationData> {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : {};
  } catch (error) {
    console.error('Failed to get all annotations:', error);
    return {};
  }
}

export function deleteAnnotations(templateId: string): void {
  try {
    const allData = getAllAnnotations();
    delete allData[templateId];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(allData));
  } catch (error) {
    console.error('Failed to delete annotations:', error);
  }
}

export function clearAllAnnotations(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (error) {
    console.error('Failed to clear all annotations:', error);
  }
} 