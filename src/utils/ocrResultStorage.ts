import type { IImportConfig } from '../types/import';
import type { IAnnotationRect, IAnnotationPoint, ITemplate, IAnnotationData, IAlertRule } from '../types/template';
import { getAllTemplates } from './templateStorage';
import { getAnnotations } from './storage';
import { getAlertRuleByTemplateId } from './ruleStorage';

// OCR识别结果接口
export interface IOcrRecognitionResult {
  id: string;
  config: IImportConfig;
  result: any;
  timestamp: string;
}

const OCR_RESULTS_STORAGE_KEY = 'ocr_recognition_results';

// 辅助函数：计算8个坐标点的中心点
function calculateCenterFromPosArray(pos: number[]): { x: number; y: number } {
  if (pos.length !== 8) {
    throw new Error('pos数组应该包含8个元素(4个坐标点的x,y)');
  }
  
  // pos: [左上x, 左上y, 右上x, 右上y, 右下x, 右下y, 左下x, 左下y]
  const x1 = pos[0], y1 = pos[1]; // 左上
  const x2 = pos[2], y2 = pos[3]; // 右上
  const x3 = pos[4], y3 = pos[5]; // 右下
  const x4 = pos[6], y4 = pos[7]; // 左下
  
  const centerX = (x1 + x2 + x3 + x4) / 4;
  const centerY = (y1 + y2 + y3 + y4) / 4;
  
  return { x: centerX, y: centerY };
}

// 辅助函数：检查点是否在标注框内
function isPointInAnnotationRect(point: { x: number; y: number }, annotation: IAnnotationRect): boolean {
  if (annotation.shapeType === 'polygon' && annotation.points) {
    // 多边形标注：使用射线法检测点是否在多边形内
    return isPointInPolygon(point, annotation.points);
  } else if (annotation.shapeType === 'rectangle' && annotation.topLeft && annotation.topRight && annotation.bottomRight && annotation.bottomLeft) {
    // 矩形标注：使用射线法检测点是否在矩形内
    const vertices = [
      { x: annotation.topLeft.x, y: annotation.topLeft.y },
      { x: annotation.topRight.x, y: annotation.topRight.y },
      { x: annotation.bottomRight.x, y: annotation.bottomRight.y },
      { x: annotation.bottomLeft.x, y: annotation.bottomLeft.y }
    ];
    return isPointInPolygon(point, vertices);
  }
  
  return false;
}

// 辅助函数：使用射线法检测点是否在多边形内
function isPointInPolygon(point: { x: number; y: number }, vertices: IAnnotationPoint[]): boolean {
  if (vertices.length < 3) return false;
  
  let inside = false;
  let j = vertices.length - 1;
  
  for (let i = 0; i < vertices.length; i++) {
    const xi = vertices[i].x;
    const yi = vertices[i].y;
    const xj = vertices[j].x;
    const yj = vertices[j].y;
    
    if (((yi > point.y) !== (yj > point.y)) && 
        (point.x < (xj - xi) * (point.y - yi) / (yj - yi) + xi)) {
      inside = !inside;
    }
    j = i;
  }
  
  return inside;
}

// 辅助函数：按从上到下、从左到右排序OCR字段
function sortOcrFieldsByPosition(fields: Array<{ pos: number[]; text: string }>): Array<{ pos: number[]; text: string }> {
  return fields.sort((a, b) => {
    const centerA = calculateCenterFromPosArray(a.pos);
    const centerB = calculateCenterFromPosArray(b.pos);
    
    // 首先按y坐标排序（从上到下）
    if (Math.abs(centerA.y - centerB.y) > 10) { // 10px的容差
      return centerA.y - centerB.y;
    }
    
    // 如果y坐标相近，按x坐标排序（从左到右）
    return centerA.x - centerB.x;
  });
}

// 辅助函数：验证字段值是否符合规则
export function validateFieldValue(fieldName: string, value: string, alertRule: IAlertRule | null, context?: Record<string, string>): {
  isValid: boolean;
  warnings: string[];
} {
  const warnings: string[] = [];
  
  if (!alertRule || !fieldName) {
    return { isValid: true, warnings: [] };
  }
  
  // 查找该字段的规则组
  const fieldRuleGroups = alertRule.ruleGroups.filter(group => group.fieldName === fieldName);
  
  if (fieldRuleGroups.length === 0) {
    return { isValid: true, warnings: [] };
  }
  
  // 检查每个规则组（OR关系）
  let anyGroupPassed = false;
  
  for (const ruleGroup of fieldRuleGroups) {
    let allConditionsPassed = true;
    const groupWarnings: string[] = [];
    
    // 检查规则组内的所有条件（AND关系）
    for (const condition of ruleGroup.conditions) {
      let conditionPassed = false;
      
      // 如果是关联字段条件，获取关联字段的值
      if (condition.relatedFieldId && context) {
        const relatedValue = context[condition.relatedFieldId] || '';
        
        switch (condition.operator) {
          case '包含':
            conditionPassed = value.includes(relatedValue);
            if (!conditionPassed) {
              groupWarnings.push(`值应包含关联字段"${condition.relatedFieldId}"的值"${relatedValue}"`);
            }
            break;
          case '不包含':
            conditionPassed = !value.includes(relatedValue);
            if (!conditionPassed) {
              groupWarnings.push(`值不应包含关联字段"${condition.relatedFieldId}"的值"${relatedValue}"`);
            }
            break;
          case '等于':
            conditionPassed = value === relatedValue;
            if (!conditionPassed) {
              groupWarnings.push(`值应等于关联字段"${condition.relatedFieldId}"的值"${relatedValue}"`);
            }
            break;
          case '不等于':
            conditionPassed = value !== relatedValue;
            if (!conditionPassed) {
              groupWarnings.push(`值不应等于关联字段"${condition.relatedFieldId}"的值"${relatedValue}"`);
            }
            break;
          case '为空':
            conditionPassed = !relatedValue || relatedValue.trim() === '';
            if (!conditionPassed) {
              groupWarnings.push(`关联字段"${condition.relatedFieldId}"应为空`);
            }
            break;
          case '不为空':
            conditionPassed = relatedValue !== '' && relatedValue !== undefined && relatedValue !== null && relatedValue.trim() !== '';
            if (!conditionPassed) {
              groupWarnings.push(`关联字段"${condition.relatedFieldId}"不应为空`);
            }
            break;
          case '固定值':
            const fixedValues = condition.values || [];
            if (fixedValues.length === 0) {
              conditionPassed = false;
              groupWarnings.push('请先配置固定值');
            } else {
              conditionPassed = fixedValues.includes(relatedValue);
              if (!conditionPassed) {
                groupWarnings.push(`关联字段"${condition.relatedFieldId}"的值必须是以下之一: ${fixedValues.join(', ')}`);
              }
            }
            break;
          case '只可为数字':
            conditionPassed = /^[0-9]+$/.test(relatedValue);
            if (!conditionPassed) {
              groupWarnings.push(`关联字段"${condition.relatedFieldId}"的值只能包含数字`);
            }
            break;
          case '只可为英文':
            conditionPassed = /^[A-Za-z]+$/.test(relatedValue);
            if (!conditionPassed) {
              groupWarnings.push(`关联字段"${condition.relatedFieldId}"的值只能包含英文字母`);
            }
            break;
          case '长度':
            const lengthValue = parseInt(condition.value);
            if (isNaN(lengthValue)) {
              conditionPassed = false;
              groupWarnings.push('请配置有效的长度值');
            } else {
              conditionPassed = relatedValue.length === lengthValue;
              if (!conditionPassed) {
                groupWarnings.push(`关联字段"${condition.relatedFieldId}"的值长度必须为 ${lengthValue}，当前长度为 ${relatedValue.length}`);
              }
            }
            break;
          default:
            conditionPassed = true;
        }
      } else {
        // 普通条件校验（非关联字段）
        switch (condition.operator) {
          case '包含':
            conditionPassed = value.includes(condition.value);
            if (!conditionPassed) {
              groupWarnings.push(`值应包含"${condition.value}"`);
            }
            break;
          case '不包含':
            conditionPassed = !value.includes(condition.value);
            if (!conditionPassed) {
              groupWarnings.push(`值不应包含"${condition.value}"`);
            }
            break;
          case '等于':
            conditionPassed = value === condition.value;
            if (!conditionPassed) {
              groupWarnings.push(`值应等于"${condition.value}"`);
            }
            break;
          case '不等于':
            conditionPassed = value !== condition.value;
            if (!conditionPassed) {
              groupWarnings.push(`值不应等于"${condition.value}"`);
            }
            break;
          case '为空':
            conditionPassed = !value || value.trim() === '';
            if (!conditionPassed) {
              groupWarnings.push('值应为空');
            }
            break;
          case '不为空':
            conditionPassed = value !== '' && value !== undefined && value !== null && value.trim() !== '';
            if (!conditionPassed) {
              groupWarnings.push('值不应为空');
            }
            break;
          case '固定值':
            const fixedValues = condition.values || [];
            if (fixedValues.length === 0) {
              conditionPassed = false;
              groupWarnings.push('请先配置固定值');
            } else {
              conditionPassed = fixedValues.includes(value);
              if (!conditionPassed) {
                groupWarnings.push(`值必须是以下之一: ${fixedValues.join(', ')}`);
              }
            }
            break;
          case '只可为数字':
            conditionPassed = /^[0-9]+$/.test(value);
            if (!conditionPassed) {
              groupWarnings.push('值只能包含数字');
            }
            break;
          case '只可为英文':
            conditionPassed = /^[A-Za-z]+$/.test(value);
            if (!conditionPassed) {
              groupWarnings.push('值只能包含英文字母');
            }
            break;
          case '长度':
            const lengthValue = parseInt(condition.value);
            if (isNaN(lengthValue)) {
              conditionPassed = false;
              groupWarnings.push('请配置有效的长度值');
            } else {
              conditionPassed = value.length === lengthValue;
              if (!conditionPassed) {
                groupWarnings.push(`值长度必须为 ${lengthValue}，当前长度为 ${value.length}`);
              }
            }
            break;
          default:
            conditionPassed = true;
        }
      }
      
      if (!conditionPassed) {
        allConditionsPassed = false;
      }
    }
    
    if (allConditionsPassed) {
      anyGroupPassed = true;
      break;
    } else {
      warnings.push(...groupWarnings);
    }
  }
  
  return { isValid: anyGroupPassed, warnings };
}

// 保存OCR识别结果
export function saveOcrResult(result: IOcrRecognitionResult): void {
  try {
    const existingResults = getOcrResults();
    
    // 检查是否已存在相同ID的结果，如果存在则覆盖
    const existingIndex = existingResults.findIndex(existing => existing.id === result.id);
    if (existingIndex >= 0) {
      existingResults[existingIndex] = result;
      console.log('覆盖现有OCR结果:', result.id);
    } else {
      existingResults.push(result);
      console.log('添加新OCR结果:', result.id);
    }
    
    localStorage.setItem(OCR_RESULTS_STORAGE_KEY, JSON.stringify(existingResults));
  } catch (error) {
    console.error('Failed to save OCR result:', error);
    throw new Error('保存OCR识别结果失败');
  }
}

// 获取所有OCR识别结果
export function getOcrResults(): IOcrRecognitionResult[] {
  try {
    const resultsJson = localStorage.getItem(OCR_RESULTS_STORAGE_KEY);
    return resultsJson ? JSON.parse(resultsJson) : [];
  } catch (error) {
    console.error('Failed to get OCR results:', error);
    return [];
  }
}

// 根据ID获取OCR识别结果
export function getOcrResultById(id: string): IOcrRecognitionResult | null {
  try {
    const results = getOcrResults();
    return results.find(result => result.id === id) || null;
  } catch (error) {
    console.error('Failed to get OCR result by ID:', error);
    return null;
  }
}

// 获取最新的OCR识别结果
export function getLatestOcrResult(): IOcrRecognitionResult | null {
  try {
    const results = getOcrResults();
    if (results.length === 0) return null;
    
    // 按时间戳降序排列，返回最新的
    return results.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())[0];
  } catch (error) {
    console.error('Failed to get latest OCR result:', error);
    return null;
  }
}

// 删除OCR识别结果
export function deleteOcrResult(id: string): void {
  try {
    const results = getOcrResults();
    const filteredResults = results.filter(result => result.id !== id);
    localStorage.setItem(OCR_RESULTS_STORAGE_KEY, JSON.stringify(filteredResults));
  } catch (error) {
    console.error('Failed to delete OCR result:', error);
  }
}

// 清空所有OCR识别结果
export function clearOcrResults(): void {
  try {
    localStorage.removeItem(OCR_RESULTS_STORAGE_KEY);
  } catch (error) {
    console.error('Failed to clear OCR results:', error);
  }
}

// 从OCR结果中提取字段数据
export function extractFieldsFromOcrResult(ocrResult: IOcrRecognitionResult): Array<{
  id: string;
  annotationName: string;
  recognizedValue: string;
  currentValue: string;
  isConfirmed: boolean;
  hasWarning?: boolean;
  warnings?: string[];
  annotationBox?: any;
}> {
  try {
    console.log('[OCR匹配] 开始提取字段，OCR结果结构:', {
      id: ocrResult.id,
      config: ocrResult.config,
      resultKeys: Object.keys(ocrResult.result || {}),
      result: ocrResult.result
    });
    
    const fields: Array<{
      id: string;
      annotationName: string;
      recognizedValue: string;
      currentValue: string;
      isConfirmed: boolean;
      hasWarning?: boolean;
      warnings?: string[];
      annotationBox?: any;
    }> = [];

    const { result, config } = ocrResult;
    
    // 获取模板标注数据和预警规则
    let templateAnnotations: IAnnotationRect[] = [];
    let alertRule: IAlertRule | null = null;
    
    if (config.templateId) {
      const annotationData = getAnnotations(config.templateId);
      if (annotationData) {
        templateAnnotations = annotationData.annotations || [];
        console.log('[OCR匹配] 模板标注数据:', {
          templateId: config.templateId,
          totalAnnotations: templateAnnotations.length,
          fieldAnnotations: templateAnnotations.filter(ann => ann.markType === 'field').length,
          valueAnnotations: templateAnnotations.filter(ann => ann.markType === 'value').length,
          annotations: templateAnnotations
        });
      }
      
      // 获取该模板的预警规则
      alertRule = getAlertRuleByTemplateId(config.templateId);
    }

    // 检查OCR结果是否包含pages数据
    if (result && result.pages && Array.isArray(result.pages)) {
      console.log('[OCR匹配] 找到pages数据:', {
        pagesLength: result.pages.length,
        pagesStructure: result.pages.map((page: any, index: number) => ({
          pageIndex: index,
          hasContent: !!page.content,
          contentLength: page.content ? page.content.length : 0,
          contentTypes: page.content ? [...new Set(page.content.map((item: any) => item.type))] : [],
          sampleContent: page.content ? page.content.slice(0, 3) : []
        }))
      });
      
      // 遍历pages数组
      result.pages.forEach((page: any, pageIndex: number) => {
        if (page.content && Array.isArray(page.content)) {
          console.log(`[OCR匹配] 处理第${pageIndex + 1}页，内容项数量:`, page.content.length);
          console.log(`[OCR匹配] 第${pageIndex + 1}页内容类型分布:`, {
            total: page.content.length,
            byType: page.content.reduce((acc: any, item: any) => {
              acc[item.type] = (acc[item.type] || 0) + 1;
              return acc;
            }, {})
          });
          
          // 获取所有type为"line"的OCR识别字段
          const lineFields = page.content.filter((item: any) => 
            item.type === 'line' && item.pos && Array.isArray(item.pos) && item.pos.length === 8
          );
          
          console.log('找到line类型字段数量:', lineFields.length);
          console.log('OCR line字段详情:', lineFields.map((field: any) => ({
            text: field.text,
            pos: field.pos
          })));

          // 额外提取本页的印章(stamp)数据，供核印/印章字段匹配使用
          const pageStamps: Array<{ value?: string; stamp_shape?: string; type?: string; color?: string; }> = [];
          page.content.forEach((content: any) => {
            if (content.type === 'image' && content.sub_type === 'stamp' && content.stamp) {
              pageStamps.push({
                value: content.stamp.value,
                stamp_shape: content.stamp.stamp_shape,
                type: content.stamp.type,
                color: content.stamp.color,
              });
            }
          });
          const stampSummary = pageStamps.map((s) => {
            const parts = [s.value, s.stamp_shape, s.type, s.color].filter(Boolean);
            return parts.join('/');
          }).join('；');
          if (pageStamps.length > 0) {
            console.log('[OCR匹配] 本页检测到印章数据', { count: pageStamps.length, stampSummary });
          }
          
          // 分别收集字段标注和值标注
          const fieldAnnotations = templateAnnotations.filter(ann => ann.markType === 'field');
          const valueAnnotations = templateAnnotations.filter(ann => ann.markType === 'value');
          
          console.log('[OCR匹配] 开始字段匹配:', {
            fieldAnnotationsCount: fieldAnnotations.length,
            valueAnnotationsCount: valueAnnotations.length,
            fieldAnnotations: fieldAnnotations.map(f => ({ fieldName: f.fieldName, shapeType: f.shapeType })),
            valueAnnotations: valueAnnotations.map(v => ({ relatedField: v.relatedField, shapeType: v.shapeType }))
          });
          
          // 处理字段和值的配对
          fieldAnnotations.forEach((fieldAnnotation: IAnnotationRect, fieldIndex: number) => {
            console.log(`[OCR匹配] 处理字段 ${fieldIndex + 1}/${fieldAnnotations.length}:`, {
              fieldName: fieldAnnotation.fieldName,
              shapeType: fieldAnnotation.shapeType,
              fieldAnnotation
            });
            
            // 查找对应的值标注
            const relatedValueAnnotation = valueAnnotations.find(valueAnn => 
              valueAnn.relatedField === fieldAnnotation.fieldName
            );
            
            console.log('[OCR匹配] 关联值标注:', {
              fieldName: fieldAnnotation.fieldName,
              relatedValueAnnotation: relatedValueAnnotation ? {
                relatedField: relatedValueAnnotation.relatedField,
                shapeType: relatedValueAnnotation.shapeType
              } : null
            });
            
            let fieldText = '';
            let valueText = '';
            
            // 提取字段文本
            const fieldMatchingFields = lineFields.filter((ocrField: any) => {
              try {
                const center = calculateCenterFromPosArray(ocrField.pos);
                const inside = isPointInAnnotationRect(center, fieldAnnotation);
                // console.log('[OCR匹配] 字段候选中心点', { 
                //   center, 
                //   text: ocrField.text, 
                //   inside, 
                //   fieldName: fieldAnnotation.fieldName,
                //   fieldAnnotation: {
                //     shapeType: fieldAnnotation.shapeType,
                //     hasPoints: !!fieldAnnotation.points,
                //     hasTopLeft: !!fieldAnnotation.topLeft
                //   }
                // });
                return inside;
              } catch (error) {
                console.warn('计算字段OCR中心点时出错:', error, {
                  ocrField,
                  fieldAnnotation
                });
                return false;
              }
            });
            
            if (fieldMatchingFields.length > 0) {
              const sortedFieldFields = sortOcrFieldsByPosition(fieldMatchingFields);
              fieldText = sortedFieldFields.map(field => field.text).join(' ');
              console.log('[OCR匹配] 字段匹配结果', { fieldName: fieldAnnotation.fieldName, count: fieldMatchingFields.length, fieldText });
            } else {
              console.warn('[OCR匹配] 字段未匹配到OCR文本:', {
                fieldName: fieldAnnotation.fieldName,
                shapeType: fieldAnnotation.shapeType,
                lineFieldsCount: lineFields.length,
                fieldAnnotation
              });
            }
            
            // 提取值文本
            if (relatedValueAnnotation) {
              const valueMatchingFields = lineFields.filter((ocrField: any) => {
                try {
                  const center = calculateCenterFromPosArray(ocrField.pos);
                  const inside = isPointInAnnotationRect(center, relatedValueAnnotation);
                  //console.log('[OCR匹配] 值候选中心点', { center, text: ocrField.text, inside, relatedField: relatedValueAnnotation.relatedField });
                  return inside;
                } catch (error) {
                  console.warn('计算值OCR中心点时出错:', error);
                  return false;
                }
              });
              
              if (valueMatchingFields.length > 0) {
                const sortedValueFields = sortOcrFieldsByPosition(valueMatchingFields);
                
                // 按坐标从上到下从左到右拼接字段值
                valueText = sortedValueFields.map(field => field.text).join(' ');
                console.log('[OCR匹配] 值匹配结果(拼接前)', { count: valueMatchingFields.length, texts: sortedValueFields.map(f => f.text) });
                
                // 处理勾选符号
                if (valueText.includes('☑')) {
                  valueText = valueText.trim();
                  // 统一处理勾选符号：提取☑和☐之间的文本，如果没有☐则取☑后的文本
                  const captures: string[] = [];
                  const pattern = /☑([^☐☑]+)/g;
                  let match: RegExpExecArray | null;
                  while ((match = pattern.exec(valueText)) !== null) {
                    const textBetween = (match[1] || '').trim();
                    if (textBetween) captures.push(textBetween);
                  }
                  
                  if (captures.length > 0) {
                    // 去掉结果中的☐符号
                    valueText = captures.join(' ').replace(/☐/g, '');
                  } else {
                    // 兜底：删除☑及其之前的文本，仅保留☑后的内容，并去掉☐
                    valueText = valueText
                      .split(/\s+/)
                      .map(seg => {
                        const idx = seg.lastIndexOf('☑');
                        return idx >= 0 ? seg.slice(idx + 1).trim() : seg;
                      })
                      .join(' ')
                      .replace(/☐/g, '');
                  }
                  
                  console.log('[OCR匹配] 勾选符号处理:', {
                    fieldName: fieldAnnotation.fieldName || '',
                    originalText: sortedValueFields.map(field => field.text).join(' '),
                    processedText: valueText,
                    hasCheckbox: sortedValueFields.map(field => field.text).join(' ').includes('☑')
                  });
                } else if (valueText.includes('☐')) {
                  // 检查是否有多个连续的☐符号
                  const consecutiveCheckboxPattern = /☐{2,}/g;
                  const hasConsecutiveCheckboxes = consecutiveCheckboxPattern.test(valueText);
                  
                  // 检查是否包含多个☐符号（不一定是连续的）
                  const allCheckboxPattern = /☐/g;
                  const checkboxMatches = valueText.match(allCheckboxPattern);
                  const hasMultipleCheckboxes = checkboxMatches && checkboxMatches.length > 1;
                  
                  if (hasConsecutiveCheckboxes) {
                    // 如果有多个连续的☐符号，去掉这些连续的☐符号，保留其他文本内容
                    valueText = valueText.replace(consecutiveCheckboxPattern, '');
                    console.log('[OCR匹配] 多个连续☐符号处理:', {
                      fieldName: fieldAnnotation.fieldName || '',
                      originalText: sortedValueFields.map(field => field.text).join(' '),
                      processedText: valueText,
                      hasConsecutiveCheckboxes: true
                    });
                  } else if (hasMultipleCheckboxes) {
                    // 如果有多个☐符号（不连续），则解析结果为空
                    valueText = '';
                    console.log('[OCR匹配] 多个☐符号处理:', {
                      fieldName: fieldAnnotation.fieldName || '',
                      originalText: sortedValueFields.map(field => field.text).join(' '),
                      processedText: valueText,
                      checkboxCount: checkboxMatches?.length || 0,
                      hasMultipleCheckboxes: true
                    });
                  } else {
                    // 如果只有单个☐符号（没有☑符号），则解析结果为空
                    valueText = '';
                    console.log('[OCR匹配] 只有☐符号处理:', {
                      fieldName: fieldAnnotation.fieldName || '',
                      originalText: sortedValueFields.map(field => field.text).join(' '),
                      processedText: valueText,
                      hasCheckbox: sortedValueFields.map(field => field.text).join(' ').includes('☐')
                    });
                  }
                }
                
                console.log('值文本处理完成:', {
                  fieldName: fieldAnnotation.fieldName,
                  originalText: sortedValueFields.map(field => field.text).join(' '),
                  processedText: valueText,
                  hasCheckbox: sortedValueFields.map(field => field.text).join(' ').includes('☑')
                });
              }
            }

         
            
            // 根据需求2：如果没有关联的值标注，则留空
            const finalValue = relatedValueAnnotation ? valueText : '';
            
            // 创建字段识别项（字段和值的配对）
            fields.push({
              id: `field-${pageIndex}-${fieldIndex}`,
              annotationName: fieldAnnotation.fieldName || `字段${fieldIndex + 1}`,
              recognizedValue: finalValue,
              currentValue: finalValue,
              isConfirmed: false,
              hasWarning: false, // 初始化为false，后续统一校验
              warnings: [],      // 初始化为空数组，后续统一校验
              // 根据需求1：始终使用"标识为值"的标注框坐标（如果存在）
              annotationBox: relatedValueAnnotation ? (() => {
                if (relatedValueAnnotation.shapeType === 'polygon' && relatedValueAnnotation.points) {
                  // 多边形标注：计算边界框
                  const xs = relatedValueAnnotation.points.map(p => p.x);
                  const ys = relatedValueAnnotation.points.map(p => p.y);
                  const minX = Math.min(...xs);
                  const maxX = Math.max(...xs);
                  const minY = Math.min(...ys);
                  const maxY = Math.max(...ys);
                  
                  return {
                    id: relatedValueAnnotation.id,
                    x: minX,
                    y: minY,
                    width: maxX - minX,
                    height: maxY - minY,
                    label: fieldAnnotation.fieldName || `字段${fieldIndex + 1}`,
                  };
                } else if (relatedValueAnnotation.shapeType === 'rectangle' && relatedValueAnnotation.topLeft && relatedValueAnnotation.topRight && relatedValueAnnotation.bottomLeft) {
                  // 矩形标注：使用四个角点
                  return {
                    id: relatedValueAnnotation.id,
                    x: relatedValueAnnotation.topLeft.x,
                    y: relatedValueAnnotation.topLeft.y,
                    width: relatedValueAnnotation.topRight.x - relatedValueAnnotation.topLeft.x,
                    height: relatedValueAnnotation.bottomLeft.y - relatedValueAnnotation.topLeft.y,
                    label: fieldAnnotation.fieldName || `字段${fieldIndex + 1}`,
                  };
                } else {
                  // 兼容旧数据或无效数据
                  return {
                    id: relatedValueAnnotation.id,
                    x: 0,
                    y: 0,
                    width: 100,
                    height: 100,
                    label: fieldAnnotation.fieldName || `字段${fieldIndex + 1}`,
                  };
                }
              })() : undefined // 如果没有值标注，则不设置标注框（不跳转）
            });
            
            console.log(`字段 "${fieldAnnotation.fieldName}" 配对完成:`, {
              fieldText,
              valueText,
              finalValue: valueText || fieldText
            });
          });
        }
      });
    } else {
      console.warn('OCR结果中没有找到pages数据或格式不正确:', result);
      
      // fallback: 如果没有pages数据，尝试其他格式
      if (result && result.text) {
        fields.push({
          id: 'field-text-fallback',
          annotationName: '识别文本',
          recognizedValue: result.text,
          currentValue: result.text,
          isConfirmed: false,
          hasWarning: false,
          warnings: []
        });
      }
    }

    // 统一进行校验（所有字段都已处理完成）
    if (alertRule && fields.length > 0) {
      // 构建context对象，包含所有字段的当前值
      const context: Record<string, string> = {};
      fields.forEach(field => {
        context[field.annotationName] = field.currentValue || '';
      });

      // 对每个字段进行校验
      fields.forEach(field => {
        const { isValid, warnings } = validateFieldValue(field.annotationName, field.currentValue || '', alertRule, context);
        field.hasWarning = !isValid;
        field.warnings = warnings;
        console.log('[OCR匹配] 校验结果', { 
          field: field.annotationName, 
          value: field.currentValue, 
          isValid, 
          warnings 
        });
      });
    }

    return fields;
  } catch (error) {
    console.error('Failed to extract fields from OCR result:', error);
    return [];
  }
}

// 从OCR结果中提取图片信息
export function extractImageFromOcrResult(ocrResult: IOcrRecognitionResult): {
  id: string;
  url: string;
  width: number;
  height: number;
  fileName: string;
} | null {
  try {
    const { config } = ocrResult;
    
    if (config.uploadedImage?.base64) {
      return {
        id: config.uploadedImage.id,
        url: config.uploadedImage.base64,
        width: 600, // 默认宽度，实际应该从OCR结果或图片元数据中获取
        height: 400, // 默认高度
        fileName: config.uploadedImage.name,
      };
    }
    
    return null;
  } catch (error) {
    console.error('Failed to extract image from OCR result:', error);
    return null;
  }
} 