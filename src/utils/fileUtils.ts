/**
 * 验证文件类型
 * @param file 文件对象
 * @param accept 接受的文件类型字符串，如 '.png,.jpg,.pdf'
 * @returns 是否为有效类型
 */
export function validateFileType(file: File, accept?: string): boolean {
  if (!accept) return true;
  
  const acceptTypes = accept.split(',').map(type => type.trim().toLowerCase());
  const fileName = file.name.toLowerCase();
  const fileType = file.type.toLowerCase();
  
  return acceptTypes.some(acceptType => {
    if (acceptType.startsWith('.')) {
      // 扩展名匹配
      return fileName.endsWith(acceptType);
    } else {
      // MIME类型匹配
      return fileType.includes(acceptType);
    }
  });
}

/**
 * 验证文件大小
 * @param file 文件对象
 * @param maxSize 最大大小（MB）
 * @returns 是否在大小限制内
 */
export function validateFileSize(file: File, maxSize: number): boolean {
  const fileSizeMB = file.size / 1024 / 1024;
  return fileSizeMB <= maxSize;
}

/**
 * 格式化文件大小
 * @param bytes 字节数
 * @returns 格式化后的文件大小字符串
 */
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

/**
 * 获取文件扩展名
 * @param fileName 文件名
 * @returns 文件扩展名（包含点号）
 */
export function getFileExtension(fileName: string): string {
  const lastDotIndex = fileName.lastIndexOf('.');
  return lastDotIndex !== -1 ? fileName.substring(lastDotIndex) : '';
}

/**
 * 检查文件是否为图片
 * @param file 文件对象
 * @returns 是否为图片文件
 */
export function isImageFile(file: File): boolean {
  return file.type.startsWith('image/');
}

/**
 * 检查文件是否为PDF
 * @param file 文件对象
 * @returns 是否为PDF文件
 */
export function isPDFFile(file: File): boolean {
  return file.type === 'application/pdf' || getFileExtension(file.name).toLowerCase() === '.pdf';
} 