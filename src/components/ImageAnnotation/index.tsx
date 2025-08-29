import React, { useRef, useState, useCallback, useEffect } from 'react';
import classNames from 'classnames';
import MarkLayer from '../MarkLayer';
import useMarkTool from '../../hooks/useMarkTool';
import { IAnnotationRect, IAnnotationPoint } from '../../types/template';
import { IRectItem } from '../../types/keyVal';
import { generateUUID } from '../../utils/uuid';
import { AnnotationMode } from './Toolbar';
import styles from './index.module.less';

interface IImageAnnotationProps {
  className?: string;
  style?: React.CSSProperties;
  imageUrl: string;
  annotations: IAnnotationRect[];
  activeAnnotationId?: string;
  scale: number;
  rotate: number;
  position: { x: number; y: number };
  annotationMode: AnnotationMode;
  onAnnotationAdd: (startPoint: IAnnotationPoint, endPoint: IAnnotationPoint) => void;
  onPolygonAdd?: (annotation: IAnnotationRect) => void;
  onAnnotationClick: (annotation: IAnnotationRect) => void;
  onMouseDown?: (e: any) => void;
}

export default function ImageAnnotation({
  className,
  style,
  imageUrl,
  annotations,
  activeAnnotationId,
  scale,
  rotate,
  position,
  annotationMode,
  onAnnotationAdd,
  onPolygonAdd,
  onAnnotationClick,
  onMouseDown,
}: IImageAnnotationProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [startPoint, setStartPoint] = useState<IAnnotationPoint | null>(null);
  const [currentPoint, setCurrentPoint] = useState<IAnnotationPoint | null>(null);
  
  // 多边形标注状态
  const [polygonPoints, setPolygonPoints] = useState<IAnnotationPoint[]>([]);
  const [isPolygonMode, setIsPolygonMode] = useState(false);
  const lastNearFirstClickTsRef = useRef<number>(0);

  // 使用现有的标注工具hook
  const { renderRate, markStyle, updateMark } = useMarkTool({
    imgRef: imageRef,
    viewContainerRef: containerRef,
  });

  // 检测是否按下了拖动修饰键（Ctrl 或 Cmd）
  const isDragModifierPressed = useCallback((event: React.MouseEvent | MouseEvent | KeyboardEvent) => {
    // macOS 使用 metaKey (Command键)，其他系统使用 ctrlKey
    return event.metaKey || event.ctrlKey;
  }, []);

  // 获取相对于图片的坐标（考虑缩放）
  const getImageCoordinate = useCallback((event: React.MouseEvent): IAnnotationPoint | null => {
    if (!imageRef.current) return null;

    const rect = imageRef.current.getBoundingClientRect();
    // 计算相对于图片的坐标，考虑缩放因子
    const relativeX = (event.clientX - rect.left) / rect.width;
    const relativeY = (event.clientY - rect.top) / rect.height;
    
    // 转换为图片原始尺寸的坐标
    const x = relativeX * imageRef.current.naturalWidth;
    const y = relativeY * imageRef.current.naturalHeight;

    return { x, y };
  }, [scale]);

  // 将图片坐标转换为屏幕坐标，便于使用固定像素阈值判断
  const imagePointToScreen = useCallback((point: IAnnotationPoint): { x: number; y: number } | null => {
    if (!imageRef.current) return null;
    const rect = imageRef.current.getBoundingClientRect();
    const screenX = rect.left + (point.x / imageRef.current.naturalWidth) * rect.width;
    const screenY = rect.top + (point.y / imageRef.current.naturalHeight) * rect.height;
    return { x: screenX, y: screenY };
  }, []);

  // 处理多边形点击
  const handlePolygonClick = useCallback((event: React.MouseEvent) => {
    const point = getImageCoordinate(event);
    if (!point) return;

    // 检查是否点击了起始点（闭合多边形）——至少已有3个点才允许闭合
    if (polygonPoints.length >= 3) {
      const firstPoint = polygonPoints[0];
      // 使用屏幕像素距离判断，避免受图片分辨率影响
      const firstScreen = imagePointToScreen(firstPoint);
      const clickPos = { x: event.clientX, y: event.clientY };
      let distance = Infinity;
      if (firstScreen) {
        distance = Math.sqrt(
          Math.pow(clickPos.x - firstScreen.x, 2) + Math.pow(clickPos.y - firstScreen.y, 2)
        );
      }
      
      // 如果点击的位置接近起始点，采用时间阈值判断是否为双击
      const CLOSE_THRESHOLD_PX = 8; // 更小阈值以减少误触
      const isNearFirst = distance < CLOSE_THRESHOLD_PX;
      if (isNearFirst) {
        const now = Date.now();
        const prev = lastNearFirstClickTsRef.current || 0;
        const DOUBLE_CLICK_MS = 300;
        if (now - prev <= DOUBLE_CLICK_MS) {
          // 创建多边形标注数据结构
          const polygonAnnotation: IAnnotationRect = {
            id: `polygon-${Date.now()}`,
            points: [...polygonPoints],
            shapeType: 'polygon',
            markType: 'value', // 默认为值标注，用户可以在对话框中修改
            fieldName: '',
            relatedField: ''
          };
          
          onPolygonAdd?.(polygonAnnotation);
          setPolygonPoints([]);
          setIsPolygonMode(false);
          lastNearFirstClickTsRef.current = 0;
          return;
        }
        // 记录第一次近起点点击时间，不闭合也不新增点
        lastNearFirstClickTsRef.current = now;
        return;
      }
    }

    // 添加新的点
    setPolygonPoints(prev => [...prev, point]);
    // 添加新点后重置近起点点击时间，避免上一轮近起点单击影响下一次点击
    lastNearFirstClickTsRef.current = 0;
    if (!isPolygonMode) {
      setIsPolygonMode(true);
    }
  }, [polygonPoints, isPolygonMode, getImageCoordinate, imagePointToScreen, onPolygonAdd]);

  // 鼠标按下开始绘制
  const handleMouseDown = useCallback((event: React.MouseEvent) => {
    // 如果按住拖动修饰键，处理图片拖拽
    if (isDragModifierPressed(event)) {
      onMouseDown?.(event);
      return;
    }
    
    event.preventDefault(); // 阻止默认的拖拽行为
    event.stopPropagation(); // 阻止事件冒泡
    
    // 多边形模式下处理点击
    if (annotationMode === 'polygon') {
      handlePolygonClick(event);
      return;
    }
    
    // 矩形模式下处理拖拽
    const point = getImageCoordinate(event);
    if (!point) return;

    setIsDrawing(true);
    setStartPoint(point);
    setCurrentPoint(point);
  }, [getImageCoordinate, isDragModifierPressed, onMouseDown, annotationMode, handlePolygonClick]);

  // 鼠标移动更新绘制区域
  const handleMouseMove = useCallback((event: React.MouseEvent) => {
    if (!isDrawing || isDragModifierPressed(event) || annotationMode === 'polygon') return;

    event.preventDefault(); // 阻止默认行为
    
    const point = getImageCoordinate(event);
    if (!point) return;

    setCurrentPoint(point);
  }, [isDrawing, getImageCoordinate, isDragModifierPressed, annotationMode]);

  // 鼠标抬起完成绘制
  const handleMouseUp = useCallback((event: React.MouseEvent) => {
    // 多边形模式下不处理鼠标抬起
    if (annotationMode === 'polygon') return;
    
    if (!isDrawing || !startPoint || isDragModifierPressed(event)) {
      // 如果按住拖动修饰键，清除绘制状态
      if (isDragModifierPressed(event)) {
        setIsDrawing(false);
        setStartPoint(null);
        setCurrentPoint(null);
      }
      return;
    }

    const endPoint = getImageCoordinate(event);
    if (!endPoint) return;

    // 计算移动距离
    const distance = Math.sqrt(
      Math.pow(endPoint.x - startPoint.x, 2) + Math.pow(endPoint.y - startPoint.y, 2)
    );

    setIsDrawing(false);
    
    // 只有拖拽距离足够时才创建标注（至少10像素）
    const minDistance = 10;
    if (distance >= minDistance) {
      onAnnotationAdd(startPoint, endPoint);
    }
    
    setStartPoint(null);
    setCurrentPoint(null);
  }, [isDrawing, startPoint, getImageCoordinate, onAnnotationAdd, isDragModifierPressed, annotationMode]);

  // 将标注数据转换为MarkLayer可用的格式
  const convertAnnotationsToRects = useCallback((): IRectItem[] => {
    const rects: IRectItem[] = annotations.map((annotation) => {
      if (annotation.shapeType === 'polygon' && annotation.points) {
        // 多边形标注：将所有点坐标展平
        const positions: number[] = [];
        annotation.points.forEach(point => {
          positions.push(point.x, point.y);
        });
        
        return {
          uid: annotation.id,
          content_id: annotation.id,
          position: positions,
          type: annotation.markType,
          render_text: annotation.fieldName || annotation.relatedField || '',
        };
      } else if (annotation.shapeType === 'rectangle' && annotation.topLeft && annotation.topRight && annotation.bottomRight && annotation.bottomLeft) {
        // 矩形标注：使用四个角点
        return {
          uid: annotation.id,
          content_id: annotation.id,
          position: [
            annotation.topLeft.x,
            annotation.topLeft.y,
            annotation.topRight.x,
            annotation.topRight.y,
            annotation.bottomRight.x,
            annotation.bottomRight.y,
            annotation.bottomLeft.x,
            annotation.bottomLeft.y,
          ],
          type: annotation.markType,
          render_text: annotation.fieldName || annotation.relatedField || '',
        };
      } else {
        // 兼容旧数据或无效数据
        return {
          uid: annotation.id,
          content_id: annotation.id,
          position: [0, 0, 0, 0, 0, 0, 0, 0],
          type: annotation.markType,
          render_text: annotation.fieldName || annotation.relatedField || '',
        };
      }
    });

    // 如果正在绘制矩形，添加临时的绘制矩形
    if (isDrawing && startPoint && currentPoint && annotationMode === 'rectangle') {
      const left = Math.min(startPoint.x, currentPoint.x);
      const top = Math.min(startPoint.y, currentPoint.y);
      const right = Math.max(startPoint.x, currentPoint.x);
      const bottom = Math.max(startPoint.y, currentPoint.y);

      rects.push({
        uid: 'temp-drawing',
        content_id: 'temp-drawing',
        position: [left, top, right, top, right, bottom, left, bottom],
        type: 'drawing',
        rect_type: 'drawing',
        render_text: '',
      });
    }

    // 如果正在绘制多边形，添加临时的多边形
    if (isPolygonMode && polygonPoints.length > 0) {
      // 过滤有效的坐标点
      const validPolygonPoints = polygonPoints.filter(
        p => typeof p.x === 'number' && typeof p.y === 'number' && 
             !isNaN(p.x) && !isNaN(p.y) && 
             isFinite(p.x) && isFinite(p.y)
      );
      
      // 添加多边形的连接点
      validPolygonPoints.forEach((point, index) => {
        rects.push({
          uid: `polygon-point-${index}`,
          content_id: `polygon-point-${index}`,
          position: [
            point.x - 3, point.y - 3,
            point.x + 3, point.y - 3,
            point.x + 3, point.y + 3,
            point.x - 3, point.y + 3
          ],
          type: 'polygon-point',
          rect_type: 'polygon-point',
          render_text: index === 0 ? '起始点' : '',
        });
      });

      // 在绘制过程中显示蓝色虚线连接
      if (validPolygonPoints.length >= 2) {
        // 绘制已确定的线段
        for (let i = 0; i < validPolygonPoints.length - 1; i++) {
          const current = validPolygonPoints[i];
          const next = validPolygonPoints[i + 1];
          
          // 验证坐标有效性
          if (typeof current.x === 'number' && typeof current.y === 'number' && 
              typeof next.x === 'number' && typeof next.y === 'number' &&
              !isNaN(current.x) && !isNaN(current.y) && 
              !isNaN(next.x) && !isNaN(next.y) &&
              isFinite(current.x) && isFinite(current.y) && 
              isFinite(next.x) && isFinite(next.y)) {
            
            rects.push({
              uid: `polygon-line-${i}`,
              content_id: `polygon-line-${i}`,
              position: [
                current.x, current.y,
                next.x, next.y
              ],
              type: 'polygon-line',
              rect_type: 'polygon-line',
              render_text: '',
            });
          } else {
            console.warn('[ImageAnnotation] 线段坐标无效:', { current, next, index: i });
          }
        }
        
        // 如果有多于2个点，显示从最后一个点到起始点的预览线
        if (validPolygonPoints.length >= 3) {
          const last = validPolygonPoints[validPolygonPoints.length - 1];
          const first = validPolygonPoints[0];
          
          // 验证坐标有效性
          if (typeof last.x === 'number' && typeof last.y === 'number' && 
              typeof first.x === 'number' && typeof first.y === 'number' &&
              !isNaN(last.x) && !isNaN(last.y) && 
              !isNaN(first.x) && !isNaN(first.y) &&
              isFinite(last.x) && isFinite(last.y) && 
              isFinite(first.x) && isFinite(first.y)) {
            
            rects.push({
              uid: 'polygon-preview-line',
              content_id: 'polygon-preview-line',
              position: [
                last.x, last.y,
                first.x, first.y
              ],
              type: 'polygon-preview-line',
              rect_type: 'polygon-preview-line',
              render_text: '',
            });
          } else {
            console.warn('[ImageAnnotation] 预览线坐标无效:', { last, first });
          }
        }
      }

      // 只有在多边形模式关闭后才绘制闭合的多边形轮廓
      // 避免在绘制过程中显示闭合效果
      if (!isPolygonMode && validPolygonPoints.length >= 3) {
        const positions: number[] = [];
        validPolygonPoints.forEach(point => {
          positions.push(point.x, point.y);
        });
        // 闭合多边形
        positions.push(validPolygonPoints[0].x, validPolygonPoints[0].y);

        rects.push({
          uid: 'temp-polygon',
          content_id: 'temp-polygon',
          position: positions,
          type: 'polygon',
          rect_type: 'polygon',
          render_text: '',
        });
      }
    }

    return rects;
  }, [annotations, isDrawing, startPoint, currentPoint, annotationMode, isPolygonMode, polygonPoints]);

  // 处理标注点击
  const handleRectClick = useCallback((rect: IRectItem) => {
    const annotation = annotations.find(ann => ann.id === rect.uid);
    if (annotation) {
      onAnnotationClick(annotation);
    }
  }, [annotations, onAnnotationClick]);

  // 处理图片加载
  const handleImageLoad = useCallback(() => {
    updateMark();
  }, [updateMark]);

  // 监听键盘事件，当按下拖动修饰键时取消当前绘制
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isDragModifierPressed(event) && isDrawing) {
        setIsDrawing(false);
        setStartPoint(null);
        setCurrentPoint(null);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isDrawing, isDragModifierPressed]);

  // 当标注模式改变时，重置状态
  useEffect(() => {
    setIsDrawing(false);
    setStartPoint(null);
    setCurrentPoint(null);
    setPolygonPoints([]);
    setIsPolygonMode(false);
  }, [annotationMode]);

  return (
    <div
      ref={containerRef}
      className={classNames(styles.imageAnnotation, className)}
      style={style}
    >
      <div className={styles.imageContainer}>
        <div
          className={styles.imageWrapper}
          style={{
            transform: `translate3d(${position?.x}px, ${position?.y}px, 0)`,
          }}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={() => {
            setIsDrawing(false);
            setStartPoint(null);
            setCurrentPoint(null);
          }}
        >
          <img
            ref={imageRef}
            src={imageUrl}
            alt="Template"
            className={styles.image}
            style={{ 
              transform: `scale(${scale}, ${scale}) rotate(${rotate}deg)` 
            }}
            onLoad={handleImageLoad}
            onDragStart={(e) => e.preventDefault()}
            draggable={false}
          />
          
                               {/* 使用MarkLayer渲染标注 */}
          <MarkLayer
            style={{
              transform: `scale(${scale}, ${scale}) rotate(${rotate}deg)`,
              ...markStyle,
            }}
            rects={convertAnnotationsToRects()}
            rate={renderRate}
            activeContentId={activeAnnotationId}
            getContainer={() => containerRef.current}
            onClick={handleRectClick}
          />
        </div>
      </div>
    </div>
  );
} 