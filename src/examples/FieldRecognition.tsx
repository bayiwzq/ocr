import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { 
  IFieldRecognitionItem, 
  IRecognitionImage, 
  IAnnotationBox
} from '../types/fieldRecognition';
import { 
  getFieldRecognitionData, 
  updateFieldValue, 
  confirmField, 
  getCurrentImage,
  saveFieldRecognitionData
} from '../utils/fieldRecognitionStorage';
import { 
  getAnnotations 
} from '../utils/storage';
import { 
  updateFileCheckStatus 
} from '../utils/fileStorage';
import { 
  getImportConfigById 
} from '../utils/importStorage';
import { 
  getImage as getTemplateImage 
} from '../utils/imageStorage';
import { 
  CheckStatus 
} from '../types/file';
import { 
  IAnnotationPoint 
} from '../types/template';
import ImageDisplay from '../components/ImageDisplay';
import FieldRecognitionTable, { type IFieldRecognitionStats } from '../components/FieldRecognitionTable';
import FieldSettingDialog from '../components/FieldSettingDialog';
import notification from '../components/Notification';
import styles from './FieldRecognition.module.less';
import { 
  getAlertRuleByTemplateId 
} from '../utils/ruleStorage';
import { 
  validateFieldValue 
} from '../utils/ocrResultStorage';

interface IFieldRecognitionProps {
  selectedFile?: any;
}

export default function FieldRecognition({ selectedFile }: IFieldRecognitionProps) {
  const [fields, setFields] = useState<IFieldRecognitionItem[]>([]);
  const [currentImage, setCurrentImage] = useState<IRecognitionImage | null>(null);
  const [highlightedAnnotation, setHighlightedAnnotation] = useState<IAnnotationBox | null>(null);
  const [dialogVisible, setDialogVisible] = useState(false);
  const [selectedField, setSelectedField] = useState<IFieldRecognitionItem | null>(null);
  const [totalAnnotationCount, setTotalAnnotationCount] = useState(0);
  const [uploadedSize, setUploadedSize] = useState<{ width: number; height: number } | null>(null);
  const [templateSize, setTemplateSize] = useState<{ width: number; height: number } | null>(null);
  const [jumpToPosition, setJumpToPosition] = useState<{ x: number; y: number } | null>(null);

  // 加载数据
  useEffect(() => {
    const fileId = selectedFile?.id;
    
    // 在进入页面时处理OCR数据解析
    console.log('[FieldRecognition] 进入字段识别页面，开始处理OCR数据解析...', {
      selectedFile,
      fileId,
      importConfigId: selectedFile?.importConfigId,
      workspaceId: selectedFile?.workspaceId
    });
    
    const data = getFieldRecognitionData(fileId);
    console.log('[FieldRecognition] 获取到的字段识别数据:', {
      data,
      fieldsCount: data.fields?.length || 0,
      fields: data.fields
    });
    
    // 详细记录每个字段的值
    // if (data.fields) {
    //   data.fields.forEach(field => {
    //     console.log('[FieldRecognition] 字段详情:', {
    //       id: field.id,
    //       annotationName: field.annotationName,
    //       currentValue: field.currentValue,
    //       recognizedValue: field.recognizedValue,
    //       isConfirmed: field.isConfirmed
    //     });
    //   });
    // }
    
    setFields(data.fields);
    
    // 通过 importConfigId 获取 templateId 和 uploadedImage
    let templateId: string | null = null;
    let uploadedImageBase64: string | null = null;
    let uploadedImageName: string | null = null;
    if (selectedFile?.importConfigId && selectedFile?.workspaceId) {
      const importConfig = getImportConfigById(selectedFile.workspaceId, selectedFile.importConfigId);
      templateId = importConfig?.templateId || null;
      uploadedImageBase64 = importConfig?.uploadedImage?.base64 || null;
      uploadedImageName = importConfig?.uploadedImage?.name || null;
      
      console.log('[FieldRecognition] 导入配置信息:', {
        importConfig,
        templateId,
        hasUploadedImage: !!uploadedImageBase64,
        uploadedImageName
      });
    }

    (async () => {
      // 优先显示用户上传的图片，保证字段识别页与用户输入一致
      if (uploadedImageBase64 && uploadedImageName) {
        const img = new Image();
        img.onload = () => {
          const userImage: IRecognitionImage = {
            id: selectedFile?.id || uploadedImageName,
            url: uploadedImageBase64 as string,
            width: img.naturalWidth,
            height: img.naturalHeight,
            fileName: uploadedImageName as string,
          };
          setCurrentImage(userImage);
          setUploadedSize({ width: img.naturalWidth, height: img.naturalHeight });
        };
        img.src = uploadedImageBase64;
      } else {
        // 回退：使用OCR结果中的图片
        const image = getCurrentImage(fileId);
        setCurrentImage(image);
        if (image) {
          setUploadedSize({ width: image.width, height: image.height });
        } else {
          setUploadedSize(null);
        }
      }

      // 并行：若有关联模板，读取模板图片自然尺寸以用于坐标缩放
      if (templateId) {
        const stored = getTemplateImage(templateId);
        if (stored?.imageData) {
          const timg = new Image();
          timg.onload = () => {
            setTemplateSize({ width: timg.naturalWidth, height: timg.naturalHeight });
          };
          timg.src = stored.imageData;
        } else {
          setTemplateSize(null);
        }
      } else {
        setTemplateSize(null);
      }
    })();
    
    // 获取模板标注总数（识别为值的标注数量）
    if (templateId) {
      const annotationData = getAnnotations(templateId);
      if (annotationData?.annotations) {
        const valueAnnotations = annotationData.annotations.filter(ann => ann.markType === 'value');
        setTotalAnnotationCount(valueAnnotations.length);
      }
    } else {
      console.log('未找到关联的模板ID，无法获取标注信息');
      setTotalAnnotationCount(0);
    }
    
    console.log('字段识别数据处理完成:', { selectedFile, fileId, data, templateId });
  }, [selectedFile]);

  // 进入页面后根据缓存规则校验一次，未通过则标记为未确认、黄色并设置错误信息
  useEffect(() => {
    if (!selectedFile?.importConfigId || !selectedFile?.workspaceId) return;
    const importConfig = getImportConfigById(selectedFile.workspaceId, selectedFile.importConfigId);
    const templateId = importConfig?.templateId || null;
    if (!templateId) return;

    const alertRule = getAlertRuleByTemplateId(templateId);
    if (!alertRule) return;

    setFields(prev => {
      // 构建context对象，包含所有字段的当前值
      const context: Record<string, string> = {};
      prev.forEach(field => {
        context[field.annotationName] = field.currentValue || '';
      });
      
      return prev.map(f => {
        const value = (f.currentValue ?? '').toString();
        const { isValid, warnings } = validateFieldValue(f.annotationName, value, alertRule, context);
        if (!isValid) {
          return {
            ...f,
            isConfirmed: false,
            hasWarning: true,
            warnings: warnings && warnings.length > 0 ? warnings : ['未通过规则校验']
          };
        }
        return {
          ...f,
          hasWarning: false,
          warnings: []
        };
      });
    });
  }, [selectedFile, setFields]);

  // 计算统计数据
  const stats: IFieldRecognitionStats = useMemo(() => {
    const recognizedCount = fields.filter(field => field.recognizedValue).length;
    const confirmedCount = fields.filter(field => field.isConfirmed).length;
    const warningCount = fields.filter(field => field.hasWarning).length;
    
    // 获取印章数据
    let stampCount = 0;
    let confirmedStampCount = 0;
    if (selectedFile?.importConfigId) {
      const cachedStampData = localStorage.getItem(`stampData_${selectedFile.importConfigId}`);
      if (cachedStampData) {
        try {
          const stamps = JSON.parse(cachedStampData);
          stampCount = stamps.length;
          confirmedStampCount = stamps.filter((stamp: any) => stamp.isConfirmed).length;
        } catch (error) {
          console.error('[FieldRecognition] 解析印章数据失败:', error);
        }
      }
    }
    
    return {
      recognizedCount: recognizedCount + stampCount,
      totalCount: totalAnnotationCount + stampCount,
      confirmedCount: confirmedCount + confirmedStampCount,
      warningCount
    };
  }, [fields, totalAnnotationCount, selectedFile?.importConfigId]);

  // 处理返回按钮点击
  const handleBackClick = useCallback(() => {
    window.dispatchEvent(new CustomEvent('navigateToWorkspace'));
  }, []);

  // 解析值标注框坐标（优先使用模板映射并缩放到用户图片尺寸）
  const resolveValueAnnotationBox = useCallback((fieldName: string) => {
    if (!selectedFile?.importConfigId) return null;

    const importConfig = getImportConfigById(selectedFile.workspaceId, selectedFile.importConfigId);
    const templateId = importConfig?.templateId || null;
    if (!templateId) return null;

    const annotationData = getAnnotations(templateId);
    const valueAnn = annotationData?.annotations?.find(ann => ann.markType === 'value' && ann.relatedField === fieldName);
    if (!valueAnn) return null;

    // 根据标注类型处理坐标
    let isPolygon = false;
    let polygonPoints: IAnnotationPoint[] | undefined;
    let x: number | undefined, y: number | undefined, width: number | undefined, height: number | undefined;
    
    if (valueAnn.shapeType === 'polygon' && valueAnn.points) {
      // 多边形标注：直接使用多边形点坐标，不转换为边界框
      isPolygon = true;
      
      // 验证多边形坐标的有效性
      const validPoints = valueAnn.points.filter(
        p => typeof p.x === 'number' && typeof p.y === 'number' && 
             !isNaN(p.x) && !isNaN(p.y) && 
             isFinite(p.x) && isFinite(p.y)
      );
      
      if (validPoints.length >= 3) {
        polygonPoints = validPoints;
        console.log('[FieldRecognition] 多边形标注坐标:', {
          fieldName,
          points: validPoints,
          originalPoints: valueAnn.points
        });
      } else {
        console.warn('[FieldRecognition] 多边形坐标无效或点数不足:', {
          fieldName,
          originalPoints: valueAnn.points,
          validPoints
        });
        return null;
      }
    } else if (valueAnn.shapeType === 'rectangle' && valueAnn.topLeft && valueAnn.topRight && valueAnn.bottomRight && valueAnn.bottomLeft) {
      // 矩形标注：正确解析四个角点坐标（与模板标注页面的存储格式保持一致）
      x = valueAnn.topLeft.x;
      y = valueAnn.topLeft.y;
      width = valueAnn.topRight.x - valueAnn.topLeft.x;
      height = valueAnn.bottomLeft.y - valueAnn.topLeft.y;
      
      console.log('[FieldRecognition] 矩形标注坐标解析:', {
        fieldName,
        originalCoords: {
          topLeft: valueAnn.topLeft,
          topRight: valueAnn.topRight,
          bottomRight: valueAnn.bottomRight,
          bottomLeft: valueAnn.bottomLeft
        },
        calculatedCoords: { x, y, width, height }
      });
      
      isPolygon = false;
    } else {
      // 兼容旧数据或无效数据
      console.warn('无效的标注数据:', valueAnn);
      return null;
    }

    // 若有模板图片尺寸与用户图片尺寸，则进行坐标缩放映射
    if (templateSize && uploadedSize) {
      const templateToUserScaleX = uploadedSize.width / templateSize.width;
      const templateToUserScaleY = uploadedSize.height / templateSize.height;
      
      // 使用统一的缩放比例，避免变形
      const templateToUserScale = Math.min(templateToUserScaleX, templateToUserScaleY);
      
      if (isPolygon && polygonPoints) {
        // 多边形标注：缩放所有点坐标
        const scaledPoints = polygonPoints.map(point => ({
          x: point.x * templateToUserScale,
          y: point.y * templateToUserScale
        }));
        
        // 验证缩放后的坐标
        const validScaledPoints = scaledPoints.filter(
          p => typeof p.x === 'number' && typeof p.y === 'number' && 
               !isNaN(p.x) && !isNaN(p.y) && 
               isFinite(p.x) && isFinite(p.y)
        );
        
        if (validScaledPoints.length >= 3) {
          polygonPoints = validScaledPoints;
        } else {
          console.warn('[FieldRecognition] 缩放后的多边形坐标无效:', {
            fieldName,
            originalPoints: polygonPoints,
            scaledPoints,
            validScaledPoints
          });
          return null;
        }
      } else if (x !== undefined && y !== undefined && width !== undefined && height !== undefined) {
        // 矩形标注：缩放边界框坐标
        const originalCoords = { x, y, width, height };
        x = x * templateToUserScale;
        y = y * templateToUserScale;
        width = width * templateToUserScale;
        height = height * templateToUserScale;
        
        console.log('[FieldRecognition] 矩形标注坐标缩放:', {
          fieldName,
          templateToUserScale,
          originalCoords,
          scaledCoords: { x, y, width, height }
        });
      }
      
      console.log('坐标缩放计算:', {
        templateSize,
        uploadedSize,
        templateToUserScale,
        isPolygon,
        scaledPolygonPoints: polygonPoints,
        scaledRectCoords: { x, y, width, height }
      });
    }

    return {
      id: valueAnn.id,
      x,
      y,
      width,
      height,
      label: valueAnn.relatedField || fieldName,
      // 多边形标注信息
      isPolygon,
      polygonPoints: isPolygon ? polygonPoints : undefined
    };
  }, [selectedFile, templateSize, uploadedSize]);

  // 处理字段点击 - 仅显示标注框，不弹出设置弹窗
  const handleFieldClick = useCallback((field: IFieldRecognitionItem) => {
    const valueBoxFromTemplate = resolveValueAnnotationBox(field.annotationName);
    if (valueBoxFromTemplate) {
      setHighlightedAnnotation(valueBoxFromTemplate);
      console.log('显示模板值标注框位置:', valueBoxFromTemplate);
    } else if (field.annotationBox) {
      setHighlightedAnnotation(field.annotationBox);
      console.log('显示字段自带标注框位置:', field.annotationBox);
    } else {
      setHighlightedAnnotation(null);
      notification.info('无法定位', '未找到该字段的"值"标注区域，无法在图片中显示标注框');
    }

    setSelectedField(field);
    // 不再弹出字段设置弹窗
    setDialogVisible(false);
  }, [resolveValueAnnotationBox]);

  // 处理字段值变化 - 实时同步
  const handleValueChange = useCallback((fieldId: string, newValue: string) => {
    // 检查是否为印章编辑字段
    if (fieldId.startsWith('stamp-edit-')) {
      // 印章编辑字段，只更新本地状态，不触发印章数据更新
      // 印章数据更新将在用户点击确认按钮后通过handleDialogConfirm处理
      return;
    }
    
    setFields(prevFields => 
      prevFields.map(field => 
        field.id === fieldId 
          ? { ...field, currentValue: newValue }
          : field
      )
    );
    updateFieldValue(fieldId, newValue, selectedFile?.id);
  }, [selectedFile?.id]);

  // 确认字段值
  const handleConfirmField = useCallback((fieldId: string) => {
    const currentField = fields.find(f => f.id === fieldId);
    if (!currentField) return;

    // 检查文件的导入配置和模板信息
    if (selectedFile?.importConfigId && selectedFile?.workspaceId) {
      const importConfig = getImportConfigById(selectedFile.workspaceId, selectedFile.importConfigId);
      const templateId = importConfig?.templateId || null;
      if (templateId) {
        const alertRule = getAlertRuleByTemplateId(templateId);
        if (alertRule) {
          // 构建context对象，包含所有字段的当前值
          const context: Record<string, string> = {};
          fields.forEach(field => {
            context[field.annotationName] = field.currentValue || '';
          });
          
          const { isValid, warnings } = validateFieldValue(currentField.annotationName, currentField.currentValue || '', alertRule, context);
          if (isValid) {
            // 符合规则，标记为绿色并确认
            setFields(prevFields => 
              prevFields.map(field => 
                field.id === fieldId 
                  ? { ...field, isConfirmed: true, hasWarning: false, warnings: [] }
                  : field
              )
            );
            confirmField(fieldId, selectedFile?.id);
            notification.success('字段确认', '字段值符合规则，已确认');
          } else {
            // 不符合规则，显示预警
            setFields(prevFields => 
              prevFields.map(field => 
                field.id === fieldId 
                  ? { ...field, isConfirmed: false, hasWarning: true, warnings: warnings && warnings.length ? warnings : ['未通过规则校验'] }
                  : field
              )
            );
            notification.warning('规则校验失败', warnings && warnings.length ? warnings.join(', ') : '字段值不符合规则');
          }
          return;
        }
      }
    }

    // 没有规则或找不到规则，直接确认
    setFields(prevFields => 
      prevFields.map(field => 
        field.id === fieldId 
          ? { ...field, isConfirmed: true }
          : field
      )
    );
    confirmField(fieldId, selectedFile?.id);
  }, [selectedFile?.id, fields]);
  // 处理字段列表变更（如删除字段）
  const handleFieldsChange = useCallback((updatedFields: IFieldRecognitionItem[]) => {
    setFields(updatedFields);
    // 更新缓存中的字段数据
    saveFieldRecognitionData({ fields: updatedFields }, selectedFile?.id);
  }, [selectedFile?.id]);

  // 处理对话框中的字段确认
  const handleDialogConfirm = useCallback((fieldId: string, newValue: string) => {
    // 检查是否为印章编辑字段
    if (fieldId.startsWith('stamp-edit-')) {
      // 印章编辑字段，通过事件通知FieldRecognitionTable更新对应的印章数据
      // 从selectedField中获取印章信息，因为印章编辑字段是虚拟字段
      if (selectedField?.stampInfo?.stampId) {
        console.log('[FieldRecognition] 印章编辑确认:', {
          stampId: selectedField.stampInfo.stampId,
          newValue: newValue
        });
        
        window.dispatchEvent(new CustomEvent('updateStampValue', {
          detail: { 
            stampId: selectedField.stampInfo.stampId,
            value: newValue 
          }
        }));
      } else {
        console.error('[FieldRecognition] 印章编辑确认失败: 未找到印章ID');
      }
      return;
    }

    // 先更新值
    handleValueChange(fieldId, newValue);

    // 获取模板与规则，针对该字段做校验
    if (selectedFile?.importConfigId && selectedFile?.workspaceId) {
      const importConfig = getImportConfigById(selectedFile.workspaceId, selectedFile.importConfigId);
      const templateId = importConfig?.templateId || null;
      console.log('templateId', templateId);
      if (templateId) {
        const alertRule = getAlertRuleByTemplateId(templateId);
        console.log('alertRule', alertRule);
        if (alertRule) {
          setFields(prev => {
            // 构建context对象，包含所有字段的当前值
            const context: Record<string, string> = {};
            prev.forEach(field => {
              if (field.id === fieldId) {
                context[field.annotationName] = newValue; // 使用新值
              } else {
                context[field.annotationName] = field.currentValue || '';
              }
            });
            
            return prev.map(f => {
              if (f.id !== fieldId) return f;
              const { isValid, warnings } = validateFieldValue(f.annotationName, newValue, alertRule, context);
              if (isValid) {
                return { ...f, currentValue: newValue, isConfirmed: true, hasWarning: false, warnings: [] };
              }
              return { ...f, currentValue: newValue, isConfirmed: false, hasWarning: true, warnings: warnings && warnings.length ? warnings : ['未通过规则校验'] };
            });
          });
          // 如果通过，则标记确认
          const context: Record<string, string> = {};
          fields.forEach(field => {
            if (field.id === fieldId) {
              context[field.annotationName] = newValue; // 使用新值
            } else {
              context[field.annotationName] = field.currentValue || '';
            }
          });
          const result = validateFieldValue(
            (fields.find(f => f.id === fieldId)?.annotationName) || '',
            newValue,
            alertRule,
            context
          );
          if (result.isValid) {
            handleConfirmField(fieldId);
          }
          return;
        }
      }
    }
    // 无规则情况下默认确认
    handleConfirmField(fieldId);
  }, [handleValueChange, handleConfirmField, selectedFile, setFields, fields, selectedField]);

  // 处理核对完成
  const handleCompleteCheck = useCallback(() => {
    if (selectedFile?.id && selectedFile?.workspaceId) {
      updateFileCheckStatus(selectedFile.workspaceId, selectedFile.id, '已确认');
      notification.success('核对完成', '文件核对状态已更新为已确认');
      window.dispatchEvent(new CustomEvent('navigateToWorkspace'));
    }
  }, [selectedFile]);

  // 关闭对话框
  const handleDialogClose = useCallback(() => {
    setDialogVisible(false);
    setSelectedField(null);
    setHighlightedAnnotation(null);
  }, []);

  // 处理标注框点击
  const handleAnnotationClick = useCallback((annotation: IAnnotationBox) => {
    const field = fields.find(f => f.annotationBox?.id === annotation.id || f.annotationName === annotation.label);
    if (field) {
      handleFieldClick(field);
    }
  }, [fields, handleFieldClick]);

  // 处理印章点击
  const handleStampClick = useCallback((stamp: any) => {
    if (stamp.pos && stamp.pos.length === 8) {
      // 解析pos字段的8个坐标值
      const [topLeftX, topLeftY, topRightX, topRightY, bottomRightX, bottomRightY, bottomLeftX, bottomLeftY] = stamp.pos;
      
      // 计算印章的中心点坐标
      const centerX = (topLeftX + topRightX + bottomRightX + bottomLeftX) / 4;
      const centerY = (topLeftY + topRightY + bottomRightY + bottomLeftY) / 4;
      
      // 创建印章标注框，保存印章ID信息
      const stampAnnotation: IAnnotationBox = {
        id: `stamp-${stamp.id}`,
        x: Math.min(topLeftX, topRightX, bottomRightX, bottomLeftX),
        y: Math.min(topLeftY, topRightY, bottomRightY, bottomLeftY),
        width: Math.max(topLeftX, topRightX, bottomRightX, bottomLeftX) - Math.min(topLeftX, topRightX, bottomRightX, bottomLeftX),
        height: Math.max(topLeftY, topRightY, bottomRightY, bottomLeftY) - Math.min(topLeftY, topRightY, bottomRightY, bottomLeftY),
        label: `印章: ${stamp.currentValue || stamp.value || '未知'}`,
        isPolygon: true,
        polygonPoints: [
          { x: topLeftX, y: topLeftY },
          { x: topRightX, y: topRightY },
          { x: bottomRightX, y: bottomRightY },
          { x: bottomLeftX, y: bottomLeftY }
        ]
      };
      
      // 保存当前印章信息到全局状态，供编辑弹框使用
      (window as any).currentEditingStamp = stamp;
      
      console.log('[FieldRecognition] 印章点击处理:', {
        stamp,
        pos: stamp.pos,
        centerPoint: { x: centerX, y: centerY },
        stampAnnotation
      });
      
      // 设置高亮标注框
      setHighlightedAnnotation(stampAnnotation);
      
      // 跳转到印章位置
      setJumpToPosition({ x: centerX, y: centerY });
    } else {
      notification.warning('印章信息', '印章位置信息不完整，无法显示标注框');
    }
  }, []);

  useEffect(() => {
    const handler = () => {
      if (selectedField) {
        setDialogVisible(true);
      }
    };
    window.addEventListener('openFieldSettingDialog', handler as EventListener);
    return () => window.removeEventListener('openFieldSettingDialog', handler as EventListener);
  }, [selectedField]);

  // 监听印章编辑弹框事件
  useEffect(() => {
    const handler = (event: CustomEvent) => {
      if (event.detail?.type === 'stamp') {
        // 创建虚拟字段用于印章编辑，保存印章信息
        const virtualField: IFieldRecognitionItem = {
          id: `stamp-edit-${Date.now()}`,
          annotationName: '印章文本',
          recognizedValue: event.detail.value,
          currentValue: event.detail.value,
          isConfirmed: false,
          annotationBox: undefined,
          // 保存印章相关信息，用于后续更新
          stampInfo: {
            stampId: event.detail.stampId,
            originalValue: event.detail.value
          }
        };
        
        setSelectedField(virtualField);
        setDialogVisible(true);
      }
    };
    
    window.addEventListener('openStampEditDialog', handler as EventListener);
    return () => window.removeEventListener('openStampEditDialog', handler as EventListener);
  }, []);

  // 对字段进行校验（包含规则校验）
  const validateWithRules = useCallback((templateId: string) => {
    if (!templateId) return;

    const alertRule = getAlertRuleByTemplateId(templateId);
    if (!alertRule) return;

    setFields(prev => {
      // 构建context对象，包含所有字段的当前值
      const context: Record<string, string> = {};
      prev.forEach(field => {
        context[field.annotationName] = field.currentValue || '';
      });
      
      return prev.map(f => {
        const value = (f.currentValue ?? '').toString();
        const { isValid, warnings } = validateFieldValue(f.annotationName, value, alertRule, context);
        if (!isValid) {
          return {
            ...f,
            isConfirmed: false,
            hasWarning: true,
            warnings: warnings && warnings.length > 0 ? warnings : ['未通过规则校验']
          };
        }
        return { ...f, hasWarning: false, warnings: [] };
      });
    });
  }, []);

  return (
    <div className={styles.container}>
      {/* 左侧图片展示区域 - 70% */}
      <div className={styles.leftPanel}>
        <ImageDisplay
          image={currentImage}
          highlightedAnnotation={highlightedAnnotation}
          onAnnotationClick={handleAnnotationClick}
          onBackClick={handleBackClick}
          jumpToAnnotation={jumpToPosition}
        />
      </div>

      {/* 右侧字段识别表格 - 30% */}
      <div className={styles.rightPanel}>
        <FieldRecognitionTable
          fields={fields}
          stats={stats}
          onFieldClick={handleFieldClick}
          onValueChange={handleValueChange}
          onConfirmField={handleConfirmField}
          onCompleteCheck={handleCompleteCheck}
          onFieldsChange={handleFieldsChange} // Pass the new handler
          onStampClick={handleStampClick}
          importConfigId={selectedFile?.importConfigId}
        />
      </div>

      {/* 字段设置对话框 */}
      <FieldSettingDialog
        visible={dialogVisible}
        field={selectedField}
        onClose={handleDialogClose}
        onConfirm={handleDialogConfirm}
        onValueChange={handleValueChange}
      />
    </div>
  );
} 