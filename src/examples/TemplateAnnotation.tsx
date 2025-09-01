import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { generateUUID } from '../utils/uuid';
import notification from '../components/Notification';
import { saveAnnotations, getAnnotations, deleteAnnotations } from '../utils/storage';
import { saveImage, getImage, checkStorageLimit, deleteImage } from '../utils/imageStorage';
import { 
  saveTemplate, 
  getAllTemplates, 
  checkTemplateNameExists, 
  deleteTemplate as deleteTemplateFromStorage 
} from '../utils/templateStorage';
import { deleteAlertRuleByTemplateId } from '../utils/ruleStorage';

import TemplateList from '../components/TemplateList';
import ImageAnnotation from '../components/ImageAnnotation';
import AnnotationDialog from '../components/AnnotationDialog';
import RightPanel from '../components/RightPanel';
import Toolbar, { AnnotationMode } from '../components/ImageAnnotation/Toolbar';
import AddTemplateDialog from '../components/AddTemplateDialog';
import {
  ITemplate,
  IAnnotationRect,
  IAnnotationPoint,
  IFieldMapping,
  IAnnotationData,
} from '../types/template';



const styles = {
  container: {
    display: 'flex',
    width: '100%',
    height: '100%',
    overflow: 'hidden',
  },
} as const;

export default function TemplateAnnotation() {
  const [templates, setTemplates] = useState<ITemplate[]>([]);
  const [activeTemplateId, setActiveTemplateId] = useState<string>('');
  const [annotations, setAnnotations] = useState<IAnnotationRect[]>([]);
  const [dialogVisible, setDialogVisible] = useState(false);
  const [dialogPosition, setDialogPosition] = useState({ x: 0, y: 0 });
  const [pendingAnnotation, setPendingAnnotation] = useState<{
    startPoint: IAnnotationPoint;
    endPoint: IAnnotationPoint;
    polygonPoints?: IAnnotationPoint[]; // 新增用于多边形标注的点
  } | null>(null);
  const [activeAnnotationId, setActiveAnnotationId] = useState<string>('');
  const [annotationMode, setAnnotationMode] = useState<AnnotationMode>('rectangle');
  const [addTemplateDialogVisible, setAddTemplateDialogVisible] = useState(false);

  // 简化的预览状态管理
  const viewContainerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [rotate, setRotate] = useState(0);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0, startX: 0, startY: 0 });

  // 简化的预览工具函数
  const handleZoomIn = useCallback(() => {
    setScale(prev => Math.min(prev + 0.25, 5));
    setPosition({ x: 0, y: 0 });
  }, []);

  const handleZoomOut = useCallback(() => {
    setScale(prev => Math.max(prev - 0.25, 0.1));
    setPosition({ x: 0, y: 0 });
  }, []);

  const handleRotateLeft = useCallback(() => {
    setRotate(prev => prev - 90);
  }, []);

  const handleRotateRight = useCallback(() => {
    setRotate(prev => prev + 90);
  }, []);

  const handleReset = useCallback(() => {
    setScale(1);
    setRotate(0);
    setPosition({ x: 0, y: 0 });
  }, []);

  // 拖动处理
  const handleDragMouseDown = useCallback((event: any) => {
    const isDragModifier = event.metaKey || event.ctrlKey;
    if (isDragModifier) {
      setIsDragging(true);
      dragStartRef.current = {
        x: event.clientX,
        y: event.clientY,
        startX: position.x,
        startY: position.y,
      };
    }
  }, [position]);

  // 全局鼠标事件处理
  useEffect(() => {
    const handleMouseMove = (event: MouseEvent) => {
      if (isDragging) {
        const deltaX = event.clientX - dragStartRef.current.x;
        const deltaY = event.clientY - dragStartRef.current.y;
        setPosition({
          x: dragStartRef.current.startX + deltaX,
          y: dragStartRef.current.startY + deltaY,
        });
      }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging]);

  // 获取当前模板
  const currentTemplate = useMemo(
    () => templates.find(t => t.id === activeTemplateId),
    [templates, activeTemplateId]
  );

  // 获取当前模板的图片URL（优先使用上传的图片）
  const currentImageUrl = useMemo(() => {
    if (!currentTemplate) return '';
    
    const storedImage = getImage(currentTemplate.id);
    if (storedImage) {
      return storedImage.imageData; // 返回base64数据
    }
    
    // 如果没有上传的图片，返回默认图片（如果有的话）
    return currentTemplate.imageUrl !== 'uploaded' ? currentTemplate.imageUrl : '';
  }, [currentTemplate]);

  // 处理图片上传
  const handleImageUpload = useCallback(async (templateId: string, file: File) => {
    try {
      // 检查存储限制
      if (!checkStorageLimit()) {
        notification.warning('存储空间不足', '请删除一些图片后再试');
        return;
      }

      // 保存图片到缓存
      await saveImage(templateId, file);

      // 更新模板状态
      setTemplates(prevTemplates => 
        prevTemplates.map(template => 
          template.id === templateId
            ? { ...template, imageUrl: 'uploaded' } // 标记为已上传
            : template
        )
      );

      // 如果是当前模板，重新加载标注数据
      if (templateId === activeTemplateId) {
        const savedData = getAnnotations(templateId);
        setAnnotations(savedData?.annotations || []);
      }

      notification.success('上传成功', '图片上传成功！');
    } catch (error) {
      console.error('Image upload failed:', error);
      notification.error('上传失败', '图片上传失败，请重试');
    }
  }, [activeTemplateId]);

  // 获取已标记为字段的字段名称列表
  const fieldOptions = useMemo(
    () => annotations
        .filter(ann => ann.markType === 'field' && ann.fieldName)
        .map(ann => ann.fieldName!)
        .filter((name, index, arr) => arr.indexOf(name) === index),
    [annotations]
  );

  // 构建字段映射数据
  const fieldMappings = useMemo(() => {
    //console.log('[TemplateAnnotation] 重新生成字段映射，标注数量:', annotations.length);
    const fieldMap = new Map<string, IFieldMapping>();

    // 先收集所有字段
    annotations.forEach(ann => {
      if (ann.markType === 'field' && ann.fieldName) {
        if (!fieldMap.has(ann.fieldName)) {
          fieldMap.set(ann.fieldName, {
            fieldName: ann.fieldName,
            fieldRect: ann,
          });
          //console.log('[TemplateAnnotation] 收集字段标注', { fieldName: ann.fieldName, rect: ann });
        }
      }
    });

    // 再匹配值
    annotations.forEach(ann => {
      if (ann.markType === 'value' && ann.relatedField) {
        const mapping = fieldMap.get(ann.relatedField);
        if (mapping) {
          mapping.valueName = ann.relatedField;
          mapping.valueRect = ann;
          //console.log('[TemplateAnnotation] 关联值标注', { fieldName: ann.relatedField, valueRect: ann });
        }
      }
    });

    return Array.from(fieldMap.values());
  }, [annotations]);

  // 初始化模板状态（从缓存加载模板和检查图片状态）
  useEffect(() => {
    // 从缓存中加载模板
    const savedTemplates = getAllTemplates();
    //console.log('[TemplateAnnotation] 加载模板列表', { count: savedTemplates.length });
    
    // 检查哪些模板已上传图片
    const updatedTemplates = savedTemplates.map(template => {
      const storedImage = getImage(template.id);
      return {
        ...template,
        imageUrl: storedImage ? 'uploaded' : template.imageUrl
      };
    });
    
    setTemplates(updatedTemplates);
    //console.log('[TemplateAnnotation] 初始化模板状态（带图片标识）', { total: updatedTemplates.length });
    
    // 设置默认选中的模板
    if (updatedTemplates.length > 0) {
      setActiveTemplateId(updatedTemplates[0].id);
      console.log('[TemplateAnnotation] 默认选中模板', { templateId: updatedTemplates[0].id });
    }
  }, []);

  // 加载当前模板的标注数据
  useEffect(() => {
    if (activeTemplateId) {
      const savedData = getAnnotations(activeTemplateId);
      setAnnotations(savedData?.annotations || []);
      //console.log('[TemplateAnnotation] 加载标注数据', { templateId: activeTemplateId, count: savedData?.annotations?.length || 0 });
      setActiveAnnotationId('');
    }
  }, [activeTemplateId]);

  // 保存标注数据
  const saveCurrentAnnotations = useCallback((newAnnotations: IAnnotationRect[]) => {
    if (activeTemplateId) {
      const annotationData: IAnnotationData = {
        templateId: activeTemplateId,
        annotations: newAnnotations,
      };
      saveAnnotations(activeTemplateId, annotationData);
      //console.log('[TemplateAnnotation] 保存标注数据', { templateId: activeTemplateId, count: newAnnotations.length });
    }
  }, [activeTemplateId]);

  // 切换模板
  const handleTemplateChange = useCallback((templateId: string) => {
    setActiveTemplateId(templateId);
  }, []);

  // 开始矩形标注
  const handleAnnotationAdd = useCallback((startPoint: IAnnotationPoint, endPoint: IAnnotationPoint) => {
    //console.log('[TemplateAnnotation] 开始矩形标注', { startPoint, endPoint });
    setPendingAnnotation({ startPoint, endPoint });
    
    // 设置对话框位置（相对于窗口）
    setDialogPosition({
      x: window.innerWidth / 2,
      y: window.innerHeight / 2,
    });
    setDialogVisible(true);
  }, []);

  // 开始多边形标注
  const handlePolygonAdd = useCallback((annotation: IAnnotationRect) => {
    if (annotation.shapeType !== 'polygon' || !annotation.points || annotation.points.length < 3) {
      console.warn('[TemplateAnnotation] 无效的多边形标注数据', annotation);
      return;
    }

    console.log('[TemplateAnnotation] 开始多边形标注', { 
      points: annotation.points, 
      pointsCount: annotation.points.length,
      annotation 
    });
    
    // 直接使用多边形标注数据，不再转换为矩形格式
    setPendingAnnotation({
      startPoint: annotation.points[0],
      endPoint: annotation.points[annotation.points.length - 1],
      polygonPoints: [...annotation.points] // 保存完整的多边形点
    });
    
    // 设置对话框位置（相对于窗口）
    setDialogPosition({
      x: window.innerWidth / 2,
      y: window.innerHeight / 2,
    });
    setDialogVisible(true);
  }, []);

  // 检查字段是否已有关联值
  const checkExistingRelation = useCallback((fieldName: string): boolean => {
    return annotations.some(ann => 
      ann.markType === 'value' && ann.relatedField === fieldName
    );
  }, [annotations]);

  // 检查字段名称是否已存在
  const checkExistingField = useCallback((fieldName: string): boolean => {
    return annotations.some(ann => 
      ann.markType === 'field' && ann.fieldName === fieldName.trim()
    );
  }, [annotations]);

  // 确认标注
  const handleAnnotationConfirm = useCallback((data: {
    fieldName?: string;
    relatedField?: string;
    markType: 'field' | 'value';
  }) => {
    if (!pendingAnnotation) return;

    console.log('[TemplateAnnotation] 确认标注', { data, pendingAnnotation });
    
    let newAnnotation: IAnnotationRect;
    
    // 检查是否是多边形标注
    if (pendingAnnotation.polygonPoints && pendingAnnotation.polygonPoints.length >= 3) {
      // 多边形标注：保存完整的多边形点坐标
      newAnnotation = {
        id: generateUUID(),
        points: [...pendingAnnotation.polygonPoints],
        shapeType: 'polygon',
        fieldName: data.fieldName,
        relatedField: data.relatedField,
        markType: data.markType,
      };
      
      console.log('[TemplateAnnotation] 创建多边形标注:', {
        points: pendingAnnotation.polygonPoints,
        pointsCount: pendingAnnotation.polygonPoints.length,
        newAnnotation
      });
    } else {
      // 矩形标注：使用原有的矩形逻辑
      const { startPoint, endPoint } = pendingAnnotation;
      
      // 计算矩形的四个顶点
      const left = Math.min(startPoint.x, endPoint.x);
      const top = Math.min(startPoint.y, endPoint.y);
      const right = Math.max(startPoint.x, endPoint.x);
      const bottom = Math.max(startPoint.y, endPoint.y);

      newAnnotation = {
        id: generateUUID(),
        topLeft: { x: left, y: top },
        topRight: { x: right, y: top },
        bottomRight: { x: right, y: bottom },
        bottomLeft: { x: left, y: bottom },
        shapeType: 'rectangle',
        fieldName: data.fieldName,
        relatedField: data.relatedField,
        markType: data.markType,
      };
      
      console.log('[TemplateAnnotation] 创建矩形标注:', { newAnnotation });
    }

    let updatedAnnotations = [...annotations];

    // 如果是值标注且要替换现有关联，先删除旧的关联值
    if (data.markType === 'value' && data.relatedField) {
      const existingValueAnnotation = annotations.find(
        ann => ann.markType === 'value' && ann.relatedField === data.relatedField
      );
      
      if (existingValueAnnotation) {
        // 从数组中移除现有的关联值
        updatedAnnotations = updatedAnnotations.filter(
          ann => ann.id !== existingValueAnnotation.id
        );
        
        // 如果删除的是当前高亮的标注，清除高亮
        if (existingValueAnnotation.id === activeAnnotationId) {
          setActiveAnnotationId('');
        }
      }
    }

    // 添加新标注
    updatedAnnotations.push(newAnnotation);
    
    // 更新状态和缓存
    setAnnotations(updatedAnnotations);
    console.log('[TemplateAnnotation] 新增标注完成', { newAnnotation, total: updatedAnnotations.length });
    saveCurrentAnnotations(updatedAnnotations);
    setPendingAnnotation(null);
  }, [annotations, pendingAnnotation, saveCurrentAnnotations, activeAnnotationId]);

  // 点击标注框
  const handleAnnotationClick = useCallback((annotation: IAnnotationRect) => {
    console.log('[TemplateAnnotation] 点击标注框', { id: annotation.id, markType: annotation.markType, fieldName: annotation.fieldName, relatedField: annotation.relatedField, rect: annotation });
    setActiveAnnotationId(annotation.id);
  }, []);

  // 点击字段名称
  const handleFieldClick = useCallback((fieldName: string) => {
    const fieldAnnotation = annotations.find(
      ann => ann.markType === 'field' && ann.fieldName === fieldName
    );
    if (fieldAnnotation) {
      setActiveAnnotationId(fieldAnnotation.id);
    }
  }, [annotations]);

  // 点击值名称
  const handleValueClick = useCallback((fieldName: string) => {
    const valueAnnotation = annotations.find(
      ann => ann.markType === 'value' && ann.relatedField === fieldName
    );
    if (valueAnnotation) {
      setActiveAnnotationId(valueAnnotation.id);
    }
  }, [annotations]);

  // 删除字段（包含字段和映射值）
  const handleDeleteField = useCallback((fieldName: string) => {
    console.log('[TemplateAnnotation] 删除字段及其映射值', { fieldName });
    // 找到要删除的标注
    const fieldAnnotation = annotations.find(
      ann => ann.markType === 'field' && ann.fieldName === fieldName
    );
    const valueAnnotation = annotations.find(
      ann => ann.markType === 'value' && ann.relatedField === fieldName
    );

    // 收集要删除的标注ID
    const idsToDelete: string[] = [];
    if (fieldAnnotation) {
      idsToDelete.push(fieldAnnotation.id);
    }
    if (valueAnnotation) {
      idsToDelete.push(valueAnnotation.id);
    }

    if (idsToDelete.length === 0) return;

    // 从标注列表中删除相关标注
    const updatedAnnotations = annotations.filter(annotation => 
      !idsToDelete.includes(annotation.id)
    );

    // 更新状态
    setAnnotations(updatedAnnotations);
    console.log('[TemplateAnnotation] 删除完成', { fieldName, remaining: updatedAnnotations.length });
    
    // 如果当前高亮的标注被删除，清除高亮
    if (idsToDelete.includes(activeAnnotationId)) {
      setActiveAnnotationId('');
    }

    // 保存到缓存
    saveCurrentAnnotations(updatedAnnotations);
  }, [annotations, activeAnnotationId, saveCurrentAnnotations]);

  // 删除映射值（仅删除映射值）
  const handleDeleteValue = useCallback((fieldName: string) => {
    console.log('[TemplateAnnotation] 删除映射值', { fieldName });
    // 找到要删除的映射值标注
    const valueAnnotation = annotations.find(
      ann => ann.markType === 'value' && ann.relatedField === fieldName
    );

    if (!valueAnnotation) return;

    // 从标注列表中删除映射值标注
    const updatedAnnotations = annotations.filter(annotation => 
      annotation.id !== valueAnnotation.id
    );

    // 更新状态
    setAnnotations(updatedAnnotations);
    console.log('[TemplateAnnotation] 删除映射值完成', { fieldName, remaining: updatedAnnotations.length });
    
    // 如果当前高亮的标注被删除，清除高亮
    if (valueAnnotation.id === activeAnnotationId) {
      setActiveAnnotationId('');
    }

    // 保存到缓存
    saveCurrentAnnotations(updatedAnnotations);
  }, [annotations, activeAnnotationId, saveCurrentAnnotations]);

  // 新增模板
  const handleAddTemplate = useCallback(() => {
    setAddTemplateDialogVisible(true);
  }, []);

  // 确认新增模板
  const handleAddTemplateConfirm = useCallback((templateName: string) => {
    const newTemplate: ITemplate = {
      id: generateUUID(),
      name: templateName,
      imageUrl: '',
    };

    // 保存到缓存
    saveTemplate(newTemplate);

    // 更新本地状态
    setTemplates(prevTemplates => [...prevTemplates, newTemplate]);
    console.log('[TemplateAnnotation] 新增模板', { id: newTemplate.id, name: templateName });

    // 切换到新模板
    setActiveTemplateId(newTemplate.id);

    notification.success('创建成功', '模板创建成功！');
  }, []);

  // 删除模板
  const handleDeleteTemplate = useCallback((templateId: string) => {
    try {
      console.log('[TemplateAnnotation] 删除模板', { templateId });
      // 删除模板数据
      deleteTemplateFromStorage(templateId);
      
      // 删除相关图片
      deleteImage(templateId);
      
      // 删除相关标注数据
      deleteAnnotations(templateId);

      // 删除相关预警规则
      deleteAlertRuleByTemplateId(templateId);

      // 更新本地状态
      setTemplates(prevTemplates => prevTemplates.filter(t => t.id !== templateId));
      console.log('[TemplateAnnotation] 删除模板完成', { templateId });

      // 如果删除的是当前模板，切换到第一个模板
      if (templateId === activeTemplateId) {
        const remainingTemplates = templates.filter(t => t.id !== templateId);
        if (remainingTemplates.length > 0) {
          setActiveTemplateId(remainingTemplates[0].id);
        } else {
          setActiveTemplateId('');
        }
      }

      notification.success('删除成功', '模板删除成功！');
    } catch (error) {
      console.error('Delete template failed:', error);
      notification.error('删除失败', '模板删除失败，请重试');
    }
  }, [templates, activeTemplateId]);

  // 检查模板名称是否存在
  const handleCheckTemplateNameExists = useCallback((name: string) => {
    return checkTemplateNameExists(name);
  }, []);

  // 如果没有模板，显示提示信息
  if (templates.length === 0) {
    return (
      <div style={styles.container}>
        {/* 左侧模板列表 */}
        <TemplateList
          templates={templates}
          activeTemplateId={activeTemplateId}
          onTemplateChange={handleTemplateChange}
          onImageUpload={handleImageUpload}
          onAddTemplate={handleAddTemplate}
          onDeleteTemplate={handleDeleteTemplate}
        />

        {/* 中间提示区域 */}
        <div style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#f5f5f5',
          color: '#999',
          fontSize: '16px',
          flexDirection: 'column'
        }}>
          <div>暂无模板数据</div>
          <div style={{ fontSize: '14px', marginTop: '8px' }}>
            点击左侧"新增"按钮创建第一个模板
          </div>
        </div>

        {/* 右侧面板 */}
        <RightPanel
          mappings={[]}
          onFieldClick={handleFieldClick}
          onValueClick={handleValueClick}
          onDeleteField={handleDeleteField}
          onDeleteValue={handleDeleteValue}
          activeTemplateId={activeTemplateId}
          annotations={[]}
        />

        {/* 新增模板对话框 */}
        <AddTemplateDialog
          visible={addTemplateDialogVisible}
          onClose={() => setAddTemplateDialogVisible(false)}
          onConfirm={handleAddTemplateConfirm}
          onCheckTemplateNameExists={handleCheckTemplateNameExists}
        />
      </div>
    );
  }

  if (!currentTemplate) {
    return <div>模板数据加载中...</div>;
  }

  return (
    <div style={styles.container}>
      {/* 左侧模板列表 */}
      <TemplateList
        templates={templates}
        activeTemplateId={activeTemplateId}
        onTemplateChange={handleTemplateChange}
        onImageUpload={handleImageUpload}
        onAddTemplate={handleAddTemplate}
        onDeleteTemplate={handleDeleteTemplate}
      />

      {/* 中间图片标注区域 */}
      <div style={{ 
        flex: 1, 
        display: 'flex', 
        flexDirection: 'column', 
        height: '100%'
      }} ref={viewContainerRef}>
        {/* 工具栏 */}
        <Toolbar
          scale={scale}
          rotate={rotate}
          annotationMode={annotationMode}
          onZoomIn={handleZoomIn}
          onZoomOut={handleZoomOut}
          onRotateLeft={handleRotateLeft}
          onRotateRight={handleRotateRight}
          onReset={handleReset}
          onFitToWidth={handleReset}
          onAnnotationModeChange={setAnnotationMode}
        />
        
        {currentImageUrl ? (
          <ImageAnnotation
            imageUrl={currentImageUrl}
            annotations={annotations}
            activeAnnotationId={activeAnnotationId}
            scale={scale}
            rotate={rotate}
            position={position}
            annotationMode={annotationMode}
            onAnnotationAdd={handleAnnotationAdd}
            onPolygonAdd={handlePolygonAdd}
            onAnnotationClick={handleAnnotationClick}
            onMouseDown={handleDragMouseDown}
          />
        ) : (
          <div style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: '#f5f5f5',
            color: '#999',
            fontSize: '16px',
            flexDirection: 'column'
          }}>
            <div style={{ fontSize: '48px', marginBottom: '16px' }}>📷</div>
            <div>请先上传样本图片</div>
            <div style={{ fontSize: '14px', marginTop: '8px' }}>
              点击左侧模板列表中的上传按钮上传图片
            </div>
          </div>
        )}
      </div>

      {/* 右侧面板 */}
      <RightPanel
        mappings={fieldMappings}
        onFieldClick={handleFieldClick}
        onValueClick={handleValueClick}
        onDeleteField={handleDeleteField}
        onDeleteValue={handleDeleteValue}
        activeTemplateId={activeTemplateId}
        annotations={annotations}
      />

      {/* 标注设置对话框 */}
      <AnnotationDialog
        visible={dialogVisible}
        position={dialogPosition}
        fieldOptions={fieldOptions}
        onCheckExistingRelation={checkExistingRelation}
        onCheckExistingField={checkExistingField}
        onClose={() => {
          setDialogVisible(false);
          setPendingAnnotation(null);
        }}
        onConfirm={handleAnnotationConfirm}
      />

      {/* 新增模板对话框 */}
      <AddTemplateDialog
        visible={addTemplateDialogVisible}
        onClose={() => setAddTemplateDialogVisible(false)}
        onConfirm={handleAddTemplateConfirm}
        onCheckTemplateNameExists={handleCheckTemplateNameExists}
      />
    </div>
  );
} 