// 图片存储相关的工具函数

const IMAGE_STORAGE_KEY = 'template_images';

export interface IStoredImage {
  templateId: string;
  imageData: string; // base64 数据
  fileName: string;
  fileSize: number;
  uploadTime: number;
}

// 将文件转换为base64
export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to convert file to base64'));
      }
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

// 保存图片到本地存储
export async function saveImage(templateId: string, file: File): Promise<void> {
  try {
    const imageData = await fileToBase64(file);
    
    const storedImage: IStoredImage = {
      templateId,
      imageData,
      fileName: file.name,
      fileSize: file.size,
      uploadTime: Date.now(),
    };
    
    const allImages = getAllImages();
    
    // 如果该模板已有图片，替换之
    const existingIndex = allImages.findIndex(img => img.templateId === templateId);
    if (existingIndex >= 0) {
      allImages[existingIndex] = storedImage;
    } else {
      allImages.push(storedImage);
    }
    
    localStorage.setItem(IMAGE_STORAGE_KEY, JSON.stringify(allImages));
  } catch (error) {
    console.error('Failed to save image:', error);
    throw new Error('图片保存失败');
  }
}

// 获取指定模板的图片
export function getImage(templateId: string): IStoredImage | null {
  try {
    const allImages = getAllImages();
    return allImages.find(img => img.templateId === templateId) || null;
  } catch (error) {
    console.error('Failed to get image:', error);
    return null;
  }
}

// 获取所有图片
export function getAllImages(): IStoredImage[] {
  try {
    const data = localStorage.getItem(IMAGE_STORAGE_KEY);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error('Failed to get all images:', error);
    return [];
  }
}

// 删除指定模板的图片
export function deleteImage(templateId: string): void {
  try {
    const allImages = getAllImages();
    const filteredImages = allImages.filter(img => img.templateId !== templateId);
    localStorage.setItem(IMAGE_STORAGE_KEY, JSON.stringify(filteredImages));
  } catch (error) {
    console.error('Failed to delete image:', error);
  }
}

// 清空所有图片
export function clearAllImages(): void {
  try {
    localStorage.removeItem(IMAGE_STORAGE_KEY);
  } catch (error) {
    console.error('Failed to clear all images:', error);
  }
}

// 获取存储大小（MB）
export function getStorageSize(): number {
  try {
    const allImages = getAllImages();
    const totalSize = allImages.reduce((sum, img) => sum + img.fileSize, 0);
    return totalSize / (1024 * 1024); // 转换为MB
  } catch (error) {
    console.error('Failed to get storage size:', error);
    return 0;
  }
}

// 检查存储限制（建议不超过50MB）
export function checkStorageLimit(): boolean {
  const size = getStorageSize();
  return size < 50; // 50MB limit
} 