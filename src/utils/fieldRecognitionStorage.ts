import type { IFieldRecognitionItem, IRecognitionImage } from '../types/fieldRecognition';
import { 
  getLatestOcrResult, 
  getOcrResults, 
  extractFieldsFromOcrResult, 
  extractImageFromOcrResult,
  type IOcrRecognitionResult 
} from './ocrResultStorage';

// 存储键名（按文件分区存储）
const FIELD_RECOGNITION_STORAGE_KEY = 'field_recognition_data';
const RECOGNITION_IMAGES_STORAGE_KEY = 'recognition_images';
const getFieldKey = (fileId?: string) => fileId ? `${FIELD_RECOGNITION_STORAGE_KEY}:${fileId}` : FIELD_RECOGNITION_STORAGE_KEY;
const getImageKey = (fileId?: string) => fileId ? `${RECOGNITION_IMAGES_STORAGE_KEY}:${fileId}` : RECOGNITION_IMAGES_STORAGE_KEY;

// 字段识别数据结构
export interface IFieldRecognitionData {
  fields: IFieldRecognitionItem[];
}

// 获取字段识别数据
export function getFieldRecognitionData(fileId?: string): IFieldRecognitionData {
  console.log('[FieldRecognitionStorage] 开始获取字段识别数据:', { fileId });
  
  let confirmedFields: any[] = [];
  let cachedFields: any[] = [];
  
  try {
    // 首先尝试从缓存读取保存的字段数据（按fileId隔离）
    const data = localStorage.getItem(getFieldKey(fileId));
    if (data) {
      const parsedData = JSON.parse(data);
      cachedFields = parsedData.fields || [];
      console.log('[FieldRecognitionStorage] 从缓存读取到字段数据:', {
        fieldsCount: parsedData.fields?.length || 0,
        fields: parsedData.fields,
        confirmedFieldsCount: parsedData.fields?.filter((f: any) => f.isConfirmed)?.length || 0
      });
      
      // 分离已确认和未确认的字段
      confirmedFields = parsedData.fields?.filter((f: any) => f.isConfirmed) || [];
      const unconfirmedFields = parsedData.fields?.filter((f: any) => !f.isConfirmed) || [];
      
      console.log('[FieldRecognitionStorage] 字段分类:', {
        confirmedCount: confirmedFields.length,
        unconfirmedCount: unconfirmedFields.length
      });
      
      // 如果有已确认字段，保留它们，对未确认字段重新匹配
      if (confirmedFields.length > 0) {
        console.log('[FieldRecognitionStorage] 发现已确认字段，保留它们，对未确认字段重新匹配');
      }
      
      // 如果所有字段都已确认，则直接返回缓存数据，无需重新合并
      if (confirmedFields.length > 0 && confirmedFields.length === cachedFields.length) {
        console.log('[FieldRecognitionStorage] 所有字段都已确认，直接返回缓存数据，跳过OCR重新匹配');
        return { fields: cachedFields };
      }
    } else {
      console.log('[FieldRecognitionStorage] 缓存中没有字段数据');
    }
  } catch (error) {
    console.error('[FieldRecognitionStorage] 读取缓存字段数据失败:', error);
  }
  
  // 尝试从OCR识别结果中提取字段数据
  try {
    console.log('[FieldRecognitionStorage] 开始从OCR结果中提取字段数据');
    
    let extractedFields: any[] = [];
    
    // 如果指定了fileId，尝试找到对应的OCR结果
    if (fileId) {
      console.log('[FieldRecognitionStorage] 尝试根据fileId查找OCR结果:', fileId);
      const allResults = getOcrResults();
      console.log('[FieldRecognitionStorage] 所有OCR结果数量:', allResults.length);
      
      const fileResult = allResults.find((result: IOcrRecognitionResult) => {
        const matches = result.config.uploadedImage?.name && result.id.includes(fileId);
        console.log('[FieldRecognitionStorage] OCR结果匹配检查:', {
          resultId: result.id,
          uploadedImageName: result.config.uploadedImage?.name,
          fileId,
          matches
        });
        return matches;
      });
      
      if (fileResult) {
        console.log('[FieldRecognitionStorage] 找到匹配的OCR结果:', {
          resultId: fileResult.id,
          uploadedImageName: fileResult.config.uploadedImage?.name,
          templateId: fileResult.config.templateId
        });
        extractedFields = extractFieldsFromOcrResult(fileResult);
        console.log('[FieldRecognitionStorage] 从OCR结果提取的字段数量:', extractedFields.length);
      } else {
        console.warn('[FieldRecognitionStorage] 未找到匹配fileId的OCR结果');
      }
    }
    
    // 如果没有找到指定fileId的结果，尝试使用最新的OCR识别结果
    if (extractedFields.length === 0) {
      console.log('[FieldRecognitionStorage] 尝试使用最新的OCR识别结果');
      const latestOcrResult = getLatestOcrResult();
      if (latestOcrResult) {
        console.log('[FieldRecognitionStorage] 使用最新的OCR识别结果:', {
          resultId: latestOcrResult.id,
          uploadedImageName: latestOcrResult.config.uploadedImage?.name,
          templateId: latestOcrResult.config.templateId
        });
        extractedFields = extractFieldsFromOcrResult(latestOcrResult);
        console.log('[FieldRecognitionStorage] 从最新OCR结果提取的字段数量:', extractedFields.length);
      } else {
        console.warn('[FieldRecognitionStorage] 没有找到任何OCR识别结果');
      }
    }
    
    // 合并已确认字段和新提取的字段
    if (extractedFields.length > 0 || confirmedFields.length > 0) {
      // 创建字段映射，避免重复
      const fieldMap = new Map();
      
      // 先添加已确认的字段
      confirmedFields.forEach(field => {
        console.log('[FieldRecognitionStorage] 添加已确认字段:', {
          id: field.id,
          annotationName: field.annotationName,
          currentValue: field.currentValue,
          recognizedValue: field.recognizedValue,
          isConfirmed: field.isConfirmed
        });
        fieldMap.set(field.annotationName, field);
      });
      
      // 添加新提取的字段，如果字段名已存在且已确认，则跳过
      extractedFields.forEach(field => {
        const existingField = fieldMap.get(field.annotationName);
        console.log('[FieldRecognitionStorage] 处理提取字段:', {
          id: field.id,
          annotationName: field.annotationName,
          existingField: existingField ? {
            id: existingField.id,
            currentValue: existingField.currentValue,
            isConfirmed: existingField.isConfirmed
          } : null,
          extractedValue: field.recognizedValue
        });
        if (!existingField || !existingField.isConfirmed) {
          // 如果字段不存在或未确认，直接添加
          console.log('[FieldRecognitionStorage] 添加新字段或未确认字段');
          fieldMap.set(field.annotationName, field);
        } else if (existingField.isConfirmed) {
          // 如果字段已确认，保留确认状态和用户修改的值，但更新其他OCR信息
          console.log('[FieldRecognitionStorage] 保留已确认字段，更新OCR信息');
          const confirmedField = { ...existingField };
          // 保留用户确认的值和状态
          confirmedField.currentValue = existingField.currentValue;
          confirmedField.isConfirmed = existingField.isConfirmed;
          confirmedField.hasWarning = existingField.hasWarning;
          confirmedField.warnings = existingField.warnings;
          // 更新OCR相关的信息（如位置、识别值等）
          confirmedField.recognizedValue = field.recognizedValue;
          confirmedField.annotationBox = field.annotationBox;
          console.log('[FieldRecognitionStorage] 合并后的确认字段:', {
            annotationName: confirmedField.annotationName,
            currentValue: confirmedField.currentValue,
            recognizedValue: confirmedField.recognizedValue,
            isConfirmed: confirmedField.isConfirmed
          });
          fieldMap.set(field.annotationName, confirmedField);
        }
      });
      
      const mergedFields = Array.from(fieldMap.values());
      console.log('[FieldRecognitionStorage] 字段合并结果:', {
        confirmedFieldsCount: confirmedFields.length,
        extractedFieldsCount: extractedFields.length,
        mergedFieldsCount: mergedFields.length,
        finalFields: mergedFields.map(f => ({ name: f.annotationName, isConfirmed: f.isConfirmed }))
      });
      
      // 详细记录每个字段的最终值
      // mergedFields.forEach(field => {
      //   console.log('[FieldRecognitionStorage] 最终字段值:', {
      //     id: field.id,
      //     annotationName: field.annotationName,
      //     currentValue: field.currentValue,
      //     recognizedValue: field.recognizedValue,
      //     isConfirmed: field.isConfirmed
      //   });
      // });
      
      // 保存合并后的字段数据到缓存（按文件保存）
      const fieldData = { fields: mergedFields };
      saveFieldRecognitionData(fieldData, fileId);
      console.log('[FieldRecognitionStorage] 合并后的字段数据已保存到缓存');
      return fieldData;
    }
  } catch (error) {
    console.error('[FieldRecognitionStorage] 从OCR结果提取字段失败:', error);
  }
  
  // 如果没有找到任何数据，返回空字段列表
  console.warn('[FieldRecognitionStorage] 未找到任何字段数据，返回空列表');
  return {
    fields: [],
  };
}

// 保存字段识别数据
export function saveFieldRecognitionData(data: IFieldRecognitionData, fileId?: string): void {
  try {
    localStorage.setItem(getFieldKey(fileId), JSON.stringify(data));
  } catch (error) {
    console.error('Failed to save field recognition data:', error);
    throw new Error('保存字段识别数据失败');
  }
}

// 更新单个字段的值
export function updateFieldValue(fieldId: string, newValue: string, fileId?: string): void {
  // 直接从缓存读取，避免触发合并逻辑
  try {
    const data = localStorage.getItem(getFieldKey(fileId));
    if (data) {
      const parsedData = JSON.parse(data);
      const field = parsedData.fields?.find((f: any) => f.id === fieldId);
      if (field) {
        field.currentValue = newValue;
        localStorage.setItem(getFieldKey(fileId), JSON.stringify(parsedData));
        console.log('[FieldRecognitionStorage] 直接更新字段值:', { fieldId, newValue });
      }
    }
  } catch (error) {
    console.error('[FieldRecognitionStorage] 直接更新字段值失败:', error);
  }
}

// 确认字段
export function confirmField(fieldId: string, fileId?: string): void {
  // 直接从缓存读取，避免触发合并逻辑
  try {
    const data = localStorage.getItem(getFieldKey(fileId));
    if (data) {
      const parsedData = JSON.parse(data);
      const field = parsedData.fields?.find((f: any) => f.id === fieldId);
      if (field) {
        field.isConfirmed = true;
        localStorage.setItem(getFieldKey(fileId), JSON.stringify(parsedData));
        console.log('[FieldRecognitionStorage] 直接确认字段:', { fieldId });
      }
    }
  } catch (error) {
    console.error('[FieldRecognitionStorage] 直接确认字段失败:', error);
  }
}

// 获取识别图片列表
export function getRecognitionImages(fileId?: string): IRecognitionImage[] {
  try {
    // 首先尝试从缓存读取保存的图片数据（按fileId隔离）
    const data = localStorage.getItem(getImageKey(fileId));
    if (data) {
      return JSON.parse(data);
    }
  } catch (error) {
    console.error('Failed to get recognition images:', error);
  }
  
  // 如果没有保存的图片数据，尝试从OCR识别结果中提取
  try {
    // 如果指定了fileId，尝试找到对应的OCR结果
    if (fileId) {
      const allResults = getOcrResults();
      const fileResult = allResults.find((result: IOcrRecognitionResult) => 
        result.config.uploadedImage?.name && 
        result.id.includes(fileId)
      );
      if (fileResult) {
        const extractedImage = extractImageFromOcrResult(fileResult);
        if (extractedImage) {
          return [extractedImage];
        }
      }
    }
    
    // 否则使用最新的OCR识别结果
    const latestOcrResult = getLatestOcrResult();
    if (latestOcrResult) {
      const extractedImage = extractImageFromOcrResult(latestOcrResult);
      if (extractedImage) {
        return [extractedImage];
      }
    }
  } catch (error) {
    console.error('Failed to extract image from OCR result:', error);
  }
  
  // 如果没有找到任何数据，返回空图片列表
  return [];
}

// 保存识别图片
export function saveRecognitionImages(images: IRecognitionImage[], fileId?: string): void {
  try {
    localStorage.setItem(getImageKey(fileId), JSON.stringify(images));
  } catch (error) {
    console.error('Failed to save recognition images:', error);
    throw new Error('保存识别图片失败');
  }
}

// 获取当前显示的图片（默认第一张）
export function getCurrentImage(fileId?: string): IRecognitionImage | null {
  const images = getRecognitionImages(fileId);
  return images.length > 0 ? images[0] : null;
} 

// 重置指定文件的字段核对状态
export function resetFieldConfirmationStatus(fileId: string): void {
  try {
    console.log('[FieldRecognitionStorage] 开始重置字段核对状态:', { fileId });
    
    const data = localStorage.getItem(getFieldKey(fileId));
    if (!data) {
      console.log('[FieldRecognitionStorage] 文件没有字段数据，无需重置');
      return;
    }
    
    const parsedData = JSON.parse(data);
    const fields = parsedData.fields || [];
    
    if (fields.length === 0) {
      console.log('[FieldRecognitionStorage] 字段列表为空，无需重置');
      return;
    }
    
    // 重置所有字段的核对状态
    const resetFields = fields.map((field: any) => ({
      ...field,
      isConfirmed: false
    }));
    
    // 保存重置后的字段数据
    const resetData = { fields: resetFields };
    saveFieldRecognitionData(resetData, fileId);
    
    console.log('[FieldRecognitionStorage] 字段核对状态重置完成:', {
      fileId,
      totalFields: fields.length,
      resetFields: resetFields.length
    });
  } catch (error) {
    console.error('[FieldRecognitionStorage] 重置字段核对状态失败:', error);
  }
} 