import React, { useState, useRef, useEffect, useCallback } from 'react';
import type { IRecognitionImage, IAnnotationBox } from '../../types/fieldRecognition';
import styles from './index.module.less';

interface IImageDisplayProps {
  image: IRecognitionImage | null;
  highlightedAnnotation?: IAnnotationBox | null;
  onAnnotationClick?: (annotation: IAnnotationBox) => void;
  onBackClick?: () => void; // 新增返回按钮回调
  jumpToAnnotation?: { x: number; y: number } | null; // 新增跳转标注位置
}

export default function ImageDisplay({
  image,
  highlightedAnnotation,
  onAnnotationClick,
  onBackClick,
  jumpToAnnotation,
}: IImageDisplayProps) {
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  // Keep latest transform values in refs to avoid effect re-trigger loops
  const scaleRef = useRef(1);
  const positionRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  useEffect(() => { scaleRef.current = scale; }, [scale]);
  useEffect(() => { positionRef.current = position; }, [position]);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  // 重置视图
  const resetView = () => {
    setScale(1);
    setPosition({ x: 0, y: 0 });
  };

  // 将图片坐标转换为容器坐标（考虑图片以中心为原点的CSS变换）
  const imageToContainer = useCallback((pt: { x: number; y: number }) => {
    if (!containerRef.current || !imageRef.current) return { x: 0, y: 0 };
    const containerRect = containerRef.current.getBoundingClientRect();
    const containerCenterX = containerRect.width / 2;
    const containerCenterY = containerRect.height / 2;
    return {
      x: containerCenterX + position.x + pt.x * scale,
      y: containerCenterY + position.y + pt.y * scale,
    };
  }, [position, scale]);

  // 跳转到指定图片坐标位置（使其居中）
  const jumpToPosition = useCallback((targetX: number, targetY: number) => {
    if (!containerRef.current) return;
    
    // 计算目标位置，考虑当前缩放和容器尺寸
    const container = containerRef.current;
    const containerWidth = container.clientWidth;
    const containerHeight = container.clientHeight;
    
    // 计算图片在当前缩放下的实际尺寸
    const imageWidth = image ? image.width * scale : 0;
    const imageHeight = image ? image.height * scale : 0;
    
    // 计算目标位置，使其居中显示
    // 注意：targetX和targetY已经是图片原始坐标，需要乘以scale得到缩放后的坐标
    const targetCenterX = targetX * scale;
    const targetCenterY = targetY * scale;
    
    // 计算position，使目标点居中
    // 由于图片使用transform-origin: center，所以需要将目标点移动到容器中心
    const newX = containerWidth / 2 - targetCenterX;
    const newY = containerHeight / 2 - targetCenterY;
    
    console.log('跳转位置计算:', {
      targetX,
      targetY,
      scale,
      containerSize: { width: containerWidth, height: containerHeight },
      imageSize: { width: imageWidth, height: imageHeight },
      targetCenter: { x: targetCenterX, y: targetCenterY },
      newPosition: { x: newX, y: newY }
    });
    
    setPosition({ x: newX, y: newY });
  }, [scale, image]);

  // 检查标注框是否在显示区域内，如果不在则自动移动图片
  const checkAndMoveToAnnotation = useCallback((annotation: IAnnotationBox) => {
    if (!containerRef.current || !image) return;
    
    const container = containerRef.current;
    const containerWidth = container.clientWidth;
    const containerHeight = container.clientHeight;
    
    // 计算当前图片在容器中的可见区域
    const currentPos = positionRef.current;
    const currentScale = scaleRef.current;
    const imageLeft = currentPos.x;
    const imageTop = currentPos.y;
    const imageRight = imageLeft + image.width * currentScale;
    const imageBottom = imageTop + image.height * currentScale;
    
    // 计算标注框在图片中的位置（考虑图片的transform偏移）
    let annotationLeft: number, annotationTop: number, annotationRight: number, annotationBottom: number;
    
    if (annotation.isPolygon && annotation.polygonPoints) {
      // 多边形标注：计算边界框
      const points = annotation.polygonPoints;
      const xCoords = points.map(p => p.x - image.width / 2);
      const yCoords = points.map(p => p.y - image.height / 2);
      
      annotationLeft = Math.min(...xCoords);
      annotationTop = Math.min(...yCoords);
      annotationRight = Math.max(...xCoords);
      annotationBottom = Math.max(...yCoords);
    } else {
      // 矩形标注：直接使用坐标
      annotationLeft = (annotation.x || 0) - image.width / 2;
      annotationTop = (annotation.y || 0) - image.height / 2;
      annotationRight = annotationLeft + (annotation.width || 0);
      annotationBottom = annotationTop + (annotation.height || 0);
    }
    
    // 将标注框坐标转换为容器坐标
    const containerAnnotationLeft = imageLeft + annotationLeft * currentScale;
    const containerAnnotationTop = imageTop + annotationTop * currentScale;
    const containerAnnotationRight = imageLeft + annotationRight * currentScale;
    const containerAnnotationBottom = imageTop + annotationBottom * currentScale;
    
    // 检查标注框是否完全在显示区域内
    const isVisible = containerAnnotationLeft >= 0 && 
                     containerAnnotationTop >= 0 && 
                     containerAnnotationRight <= containerWidth && 
                     containerAnnotationBottom <= containerHeight;
    
    console.log('[ImageDisplay] 标注框可见性检查:', {
      annotation,
      containerSize: { width: containerWidth, height: containerHeight },
      imagePosition: { left: imageLeft, top: imageTop, right: imageRight, bottom: imageBottom },
      annotationBounds: { left: annotationLeft, top: annotationTop, right: annotationRight, bottom: annotationBottom },
      containerAnnotationBounds: { 
        left: containerAnnotationLeft, top: containerAnnotationTop, 
        right: containerAnnotationRight, bottom: containerAnnotationBottom 
      },
      isVisible
    });
    
    // 如果标注框不在显示区域内，则移动图片使其可见
    if (!isVisible) {
      console.log('[ImageDisplay] 标注框不在显示区域内，自动移动图片');
      
      // 计算标注框的中心点
      let annotationCenterX: number, annotationCenterY: number;
      
      if (annotation.isPolygon && annotation.polygonPoints) {
        // 多边形标注：计算所有点的平均值作为中心
        const avgX = annotation.polygonPoints.reduce((sum, p) => sum + p.x, 0) / annotation.polygonPoints.length;
        const avgY = annotation.polygonPoints.reduce((sum, p) => sum + p.y, 0) / annotation.polygonPoints.length;
        annotationCenterX = avgX;
        annotationCenterY = avgY;
      } else {
        // 矩形标注：计算中心点
        annotationCenterX = (annotation.x || 0) + (annotation.width || 0) / 2;
        annotationCenterY = (annotation.y || 0) + (annotation.height || 0) / 2;
      }
      
      // 跳转到标注框中心位置
      jumpToPosition(annotationCenterX, annotationCenterY);
    } else {
      console.log('[ImageDisplay] 标注框已在显示区域内，无需移动');
    }
  }, [image, jumpToPosition]);

  // 缩放控制
  const handleZoomIn = () => {
    setScale(prev => Math.min(prev * 1.2, 3));
  };

  const handleZoomOut = () => {
    setScale(prev => Math.max(prev / 1.2, 0.3));
  };

  // 鼠标拖拽
  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button === 0) { // 左键
      setIsDragging(true);
      setDragStart({
        x: e.clientX - position.x,
        y: e.clientY - position.y,
      });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isDragging) {
      setPosition({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y,
      });
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  // 滚轮缩放 - 已禁用
  // const handleWheel = useCallback((e: WheelEvent) => {
  //   e.preventDefault();
  //   const delta = e.deltaY > 0 ? 0.9 : 1.1;
  //   setScale(prev => Math.max(0.3, Math.min(3, prev * delta)));
  // }, []);

  // 滚轮事件监听器 - 已禁用
  // useEffect(() => {
  //   const container = containerRef.current;
  //   if (container) {
  //     container.addEventListener('wheel', handleWheel, { passive: false });
  //     return () => {
  //       container.removeEventListener('wheel', handleWheel);
  //     }
  //   }
  // }, [handleWheel]);

  // 当图片变化时重置视图并设置适配容器的初始缩放
  useEffect(() => {
    if (image && containerRef.current) {
      // 初始重置位置为居中
      setPosition({ x: 0, y: 0 });
      // 设置初始缩放为80%
      setScale(0.8);
    }
  }, [image]);

  // 当高亮标注变化时，仅在变更时检查一次，避免拖拽时重复回弹
  useEffect(() => {
    if (highlightedAnnotation && image) {
      const timer = setTimeout(() => {
        checkAndMoveToAnnotation(highlightedAnnotation);
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [highlightedAnnotation, image]);

  // 当跳转标注位置变化时，自动跳转到指定位置
  useEffect(() => {
    if (jumpToAnnotation && image) {
      console.log('[ImageDisplay] 自动跳转到标注位置:', jumpToAnnotation);
      jumpToPosition(jumpToAnnotation.x, jumpToAnnotation.y);
    }
  }, [jumpToAnnotation, image, jumpToPosition]);

  if (!image) {
    return (
      <div className={styles.container}>
        <div className={styles.emptyState}>
          <div className={styles.emptyIcon}>🖼️</div>
          <div className={styles.emptyText}>暂无图片数据</div>
          <div className={styles.emptyHint}>请从缓存中加载图片</div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {/* 工具栏 */}
      <div className={styles.toolbar}>
        <div className={styles.toolGroup}>
          {/* 返回按钮 */}
          {onBackClick && (
            <button className={styles.backButton} onClick={onBackClick} title="返回工作空间">
              ← 返回
            </button>
          )}
          <button className={styles.toolButton} onClick={handleZoomIn} title="放大">
            放大
          </button>
          <button className={styles.toolButton} onClick={handleZoomOut} title="缩小">
            缩小
          </button>
          <button className={styles.toolButton} onClick={resetView} title="重置">
            重置
          </button>
        </div>
        
        <div className={styles.imageInfo}>
          <span className={styles.fileName}>{image.fileName}</span>
          <span className={styles.scaleInfo}>{Math.round(scale * 100)}%</span>
        </div>
      </div>

      {/* 图片展示区域 */}
              <div
          ref={containerRef}
          className={styles.imageContainer}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          // 确保不阻止滚轮事件，允许页面正常滚动
          onWheel={(e) => {
            // 不阻止默认行为，允许滚轮事件冒泡到父容器
            e.stopPropagation();
          }}
        >
          <div
            className={styles.imageWrapper}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            style={{
              transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`,
              cursor: isDragging ? 'grabbing' : 'grab',
            }}
          >
          <img
            ref={imageRef}
            src={image.url}
            alt={image.fileName}
            className={styles.image}
            draggable={false}
          />
          
          {/* 标注框层：坐标与图片同一坐标系（未乘scale/translate），因为父层使用transform */}
          {highlightedAnnotation && (
            <>
              {/* 添加调试信息 */}
              {(() => {
                if (imageRef.current) {
                  const imgNaturalWidth = imageRef.current.naturalWidth;
                  const imgRenderWidth = imageRef.current.offsetWidth;
                  const renderRate = imgRenderWidth / imgNaturalWidth;
                  console.log('[ImageDisplay] 图片尺寸信息:', {
                    naturalWidth: imgNaturalWidth,
                    naturalHeight: imageRef.current.naturalHeight,
                    renderWidth: imgRenderWidth,
                    renderHeight: imageRef.current.offsetHeight,
                    renderRate,
                    scale,
                    position
                  });
                }
                return null;
              })()}
              {highlightedAnnotation.isPolygon && highlightedAnnotation.polygonPoints ? (
                // 多边形标注：显示蓝色虚线和多边形区域
                // 注意：图片使用transform: translate(-50%, -50%)居中，需要补偿这个偏移
                (() => {
                  // 补偿图片的translate(-50%, -50%)变换
                  const compensatedPoints = highlightedAnnotation.polygonPoints.map(point => ({
                    x: point.x - (image ? image.width / 2 : 0),
                    y: point.y - (image ? image.height / 2 : 0)
                  }));
                  
                  return (
                    <div className={styles.polygonAnnotation}>
                      {/* 绘制多边形路径 */}
                      <svg
                        className={styles.polygonSvg}
                        style={{
                          position: 'absolute',
                          left: '0',
                          top: '0',
                          width: image ? image.width : '100%',
                          height: image ? image.height : '100%',
                          pointerEvents: 'none'
                        }}
                        viewBox={`0 0 ${image ? image.width : 100} ${image ? image.height : 100}`}
                      >
                        {(() => {
                          try {
                            // 过滤有效的坐标点
                            const validPoints = compensatedPoints.filter(
                              p => typeof p.x === 'number' && typeof p.y === 'number' && 
                                   !isNaN(p.x) && !isNaN(p.y) && 
                                   isFinite(p.x) && isFinite(p.y)
                            );
                            
                            // 添加详细的调试信息
                            console.log('[ImageDisplay] 多边形坐标验证:', {
                              originalPoints: highlightedAnnotation.polygonPoints,
                              compensatedPoints,
                              validPoints,
                              invalidPoints: compensatedPoints.filter(
                                p => !(typeof p.x === 'number' && typeof p.y === 'number' && 
                                      !isNaN(p.x) && !isNaN(p.y) && 
                                      isFinite(p.x) && isFinite(p.y))
                              )
                            });
                            
                            if (validPoints.length >= 3) {
                              const pointsString = validPoints.map(p => `${p.x},${p.y}`).join(' ');
                              console.log('[ImageDisplay] 渲染多边形:', {
                                pointsString,
                                validPoints,
                                svgElement: 'polygon',
                                svgDimensions: {
                                  width: image ? image.width : '100%',
                                  height: image ? image.height : '100%'
                                },
                                attributes: {
                                  points: pointsString,
                                  fill: "rgba(0, 123, 255, 0.1)",
                                  stroke: "#007bff",
                                  strokeWidth: "2",
                                  strokeDasharray: "5,5"
                                }
                              });
                              
                              return (
                                <polygon
                                  points={pointsString}
                                  fill="rgba(255, 0, 0, 0.1)"
                                  stroke="#ff0000"
                                  strokeWidth="2"
                                  fillRule="evenodd"
                                  style={{
                                    vectorEffect: 'non-scaling-stroke'
                                  }}
                                />
                              );
                            } else {
                              console.warn('[ImageDisplay] 多边形坐标点无效或不足3个点:', {
                                originalPoints: highlightedAnnotation.polygonPoints,
                                compensatedPoints,
                                validPoints,
                                validPointsLength: validPoints.length
                              });
                              return null;
                            }
                          } catch (error) {
                            console.error('[ImageDisplay] 多边形渲染错误:', error, {
                              highlightedAnnotation,
                              polygonPoints: highlightedAnnotation.polygonPoints,
                              compensatedPoints
                            });
                            return null;
                          }
                        })()}
                      </svg>
                      
                      {/* 标注标签 */}
                      {compensatedPoints[0] && 
                       typeof compensatedPoints[0].x === 'number' && 
                       typeof compensatedPoints[0].y === 'number' && (
                        <div 
                          className={styles.polygonLabel}
                          style={{
                            position: 'absolute',
                            left: `${compensatedPoints[0].x}px`,
                            top: `${compensatedPoints[0].y - 25}px`,
                            backgroundColor: 'rgba(255, 0, 0, 0.9)',
                            color: 'white',
                            padding: '2px 6px',
                            borderRadius: '3px',
                            fontSize: '12px',
                            whiteSpace: 'nowrap',
                            zIndex: 1000,
                            pointerEvents: 'auto'
                          }}
                        >
                          {highlightedAnnotation.label}
                          {/* 编辑按钮 */}
                          <button
                            style={{
                              marginLeft: '8px',
                              padding: '0 6px',
                              height: '18px',
                              lineHeight: '18px',
                              backgroundColor: '#fff',
                              color: '#ff4d4f',
                              border: 'none',
                              borderRadius: '2px',
                              cursor: 'pointer'
                            }}
                            onClick={(e) => {
                              e.stopPropagation();
                              // 通过自定义事件通知父级打开印章编辑弹窗
                              const currentStamp = (window as any).currentEditingStamp;
                              window.dispatchEvent(new CustomEvent('openStampEditDialog', {
                                detail: {
                                  type: 'stamp',
                                  label: highlightedAnnotation.label,
                                  value: highlightedAnnotation.label.replace('印章: ', ''),
                                  stampId: currentStamp?.id || ''
                                }
                              }));
                            }}
                          >编辑</button>
                        </div>
                      )}
                      

                    </div>
                  );
                })()
              ) : (
                // 矩形标注：直接使用图片原始坐标（作为图片子元素，跟随图片transform）
                // 注意：图片使用transform: translate(-50%, -50%)居中，需要补偿这个偏移
                (() => {
                  // 补偿图片的translate(-50%, -50%)变换
                  const compensatedX = (highlightedAnnotation.x || 0) - (image ? image.width / 2 : 0);
                  const compensatedY = (highlightedAnnotation.y || 0) - (image ? image.height / 2 : 0);
                  
                  return (
                <div
                  className={styles.annotationBox}
                  style={{
                    left: `${compensatedX}px`,
                    top: `${compensatedY}px`,
                    width: `${highlightedAnnotation.width}px`,
                    height: `${highlightedAnnotation.height}px`,
                  }}
                  onClick={() => onAnnotationClick?.(highlightedAnnotation)}
                >
                  <div className={styles.annotationLabel}>
                    {highlightedAnnotation.label}
                    {/* 编辑按钮 */}
                    <button
                      style={{
                        marginLeft: '8px',
                        padding: '0 6px',
                        height: '16px',
                        lineHeight: '16px',
                        backgroundColor: '#fff',
                        color: '#ff4d4f',
                        border: 'none',
                        borderRadius: '2px',
                        cursor: 'pointer'
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        window.dispatchEvent(new CustomEvent('openFieldSettingDialog'));
                      }}
                    >编辑</button>
                  </div>

                </div>
                  );
                })()
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
} 