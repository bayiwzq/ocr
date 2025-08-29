import React, { useMemo, useState, useCallback, useRef, useEffect } from 'react';
import type { IFieldRecognitionItem } from '../../types/fieldRecognition';
import { getOcrResultById } from '../../utils/ocrResultStorage';
import notification from '../Notification';
import styles from './index.module.less';

// 印章数据接口
interface IStampData {
  id: string;           // 印章唯一标识
  value: string;        // 印章文本内容
  stamp_shape: string;  // 印章形状
  type: string;         // 印章类型
  color: string;        // 印章颜色
  pos?: number[];       // 印章位置坐标 [左上x,左上y,右上x,右上y,右下x,右下y,左下x,左下y]
  currentValue?: string; // 当前编辑的值
  isConfirmed?: boolean; // 是否已核对
}

export interface IFieldRecognitionStats {
  recognizedCount: number; // 已识别（匹配成功的字段个数）
  totalCount: number;      // 总数（当前模板标注数据的总数）
  confirmedCount: number;  // 已核对（当前已确认的字段数量）
  warningCount: number;    // 预警（经过标注字段规则组校验未通过的数量）
}

interface IFieldRecognitionTableProps {
  fields: IFieldRecognitionItem[];
  stats: IFieldRecognitionStats;
  onFieldClick: (field: IFieldRecognitionItem) => void;
  onValueChange: (fieldId: string, newValue: string) => void;
  onConfirmField: (fieldId: string) => void;
  onCompleteCheck: () => void; // 新增核对完成回调
  onFieldsChange: (fields: IFieldRecognitionItem[]) => void; // 新增字段列表变更回调
  onStampClick?: (stamp: IStampData) => void; // 新增印章点击回调
  importConfigId?: string; // 导入配置ID，用于获取OCR结果
}

export default function FieldRecognitionTable({
  fields,
  stats,
  onFieldClick,
  onValueChange,
  onConfirmField,
  onCompleteCheck,
  onFieldsChange,
  onStampClick,
  importConfigId,
}: IFieldRecognitionTableProps) {
  const [activeTab, setActiveTab] = useState<'basic' | 'stamp'>('basic');
  const [isSectionOpen, setIsSectionOpen] = useState(true);
  const [hideEmptyValues, setHideEmptyValues] = useState(false);
  const [searchText, setSearchText] = useState('');
  // 第二列不再内联编辑，仅用于触发弹窗
  const valueCellRefs = useRef<Record<string, HTMLDivElement | null>>({});
  // 更多菜单展开的字段ID
  const [openMenuFieldId, setOpenMenuFieldId] = useState<string | null>(null);
  // 本地：每行错误信息展开状态
  const [expandedWarnings, setExpandedWarnings] = useState<Record<string, boolean>>({});

  // 印章数据状态
  const [stampData, setStampData] = useState<IStampData[]>([]);

  // 提取印章数据
  useEffect(() => {
    if (!importConfigId) {
      setStampData([]);
      return;
    }
    
    // 首先尝试从缓存中获取印章数据
    const cachedStampData = localStorage.getItem(`stampData_${importConfigId}`);
    if (cachedStampData) {
      try {
        const parsed = JSON.parse(cachedStampData);
        // 检查是否有已核对的印章数据
        const hasConfirmedStamps = parsed.some((stamp: IStampData) => stamp.isConfirmed);
        
        if (hasConfirmedStamps) {
          // 如果有已核对的印章，直接使用缓存数据
          console.log('[FieldRecognitionTable] 使用缓存的印章数据:', parsed);
          setStampData(parsed);
          return;
        }
      } catch (error) {
        console.error('[FieldRecognitionTable] 解析缓存的印章数据失败:', error);
      }
    }
    
    // 如果没有缓存数据或没有已核对的印章，则从OCR结果中提取
    const ocrResult = getOcrResultById(importConfigId);
    console.log('获取OCR结果:', ocrResult);
    if (!ocrResult?.result?.pages) {
      setStampData([]);
      return;
    }
    
    const stamps: IStampData[] = [];
    
    // 遍历pages数组
    ocrResult.result.pages.forEach((page: any) => {
      if (page.content && Array.isArray(page.content)) {
        // 遍历content数组
        page.content.forEach((content: any) => {
          // 检查是否为印章类型
          if (content.type === 'image' && content.sub_type === 'stamp' && content.stamp) {
            stamps.push({
              id: `stamp-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
              value: content.stamp.value || '',
              stamp_shape: content.stamp.stamp_shape || '',
              type: content.stamp.type || '',
              color: content.stamp.color || '',
              pos: content.pos || undefined, // 添加pos字段
              currentValue: content.stamp.value || '',
              isConfirmed: false,
            });
          }
        });
      }
    });
    
    console.log('提取的印章数据:', stamps);
    setStampData(stamps);
    
    // 保存到缓存
    if (stamps.length > 0) {
      localStorage.setItem(`stampData_${importConfigId}`, JSON.stringify(stamps));
    }
  }, [importConfigId]);

  const handleInputChange = (fieldId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    // 用户输入时，保持原始输入值，不进行勾选符号处理
    // 因为用户可能想要手动添加或修改勾选符号
    onValueChange(fieldId, e.target.value);
  };

  // 支持 textarea 的变更处理
  const handleTextareaChange = (fieldId: string, e: React.ChangeEvent<HTMLTextAreaElement>) => {
    onValueChange(fieldId, e.target.value);
  };

  // 点击第二列进入编辑，根据文本是否溢出列宽决定使用 textarea 还是 input
  const handleValueCellClick = (field: IFieldRecognitionItem) => {
    // 点击第二列打开字段设置弹框（由父组件通过 onFieldClick 实现）
    onFieldClick(field);
  };

  const handleConfirmClick = (fieldId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    onConfirmField(fieldId);
  };

  // 处理去除空格按钮点击
  const handleTrimClick = (fieldId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const field = fields.find(f => f.id === fieldId);
    if (field) {
      // 去除当前值中的空格
      const trimmedValue = (field.currentValue || '').replace(/\s+/g, '');
      // 调用onValueChange更新值并保存到缓存
      onValueChange(fieldId, trimmedValue);
    }
    // 操作后关闭菜单
    setOpenMenuFieldId(null);
  };

  // 处理删除内容中的英文字母
  const handleRemoveEnglishClick = (fieldId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const field = fields.find(f => f.id === fieldId);
    if (field) {
      const sourceValue = (field.currentValue ?? field.recognizedValue ?? '') as string;
      const withoutEnglish = sourceValue.replace(/[A-Za-z]+/g, '').trim();
      onValueChange(fieldId, withoutEnglish);
    }
    setOpenMenuFieldId(null);
  };

  // 处理删除字段按钮点击
  const handleDeleteField = (fieldId: string) => {
    // 删除字段
    const updatedFields = fields.filter(f => f.id !== fieldId);
    onFieldsChange(updatedFields);
    
    // 关闭更多菜单
    setOpenMenuFieldId(null);
  };

  // 处理印章点击
  const handleStampClick = (stamp: IStampData) => {
    if (onStampClick) {
      onStampClick(stamp);
    }
  };

  // 处理印章核对完成
  const handleStampConfirmAll = () => {
    // 标记所有印章为已核对状态
    const updatedStamps = stampData.map(stamp => ({
      ...stamp,
      isConfirmed: true
    }));
    
    // 更新本地状态
    setStampData(updatedStamps);
    
    // 保存到缓存
    if (importConfigId) {
      localStorage.setItem(`stampData_${importConfigId}`, JSON.stringify(updatedStamps));
    }
    
    notification.success('印章核对完成', '所有印章已标记为已核对状态');
  };

  // 处理单个印章确认
  const handleStampConfirmClick = (stampId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    
    // 标记指定印章为已核对状态
    const updatedStamps = stampData.map(stamp => 
      stamp.id === stampId ? { ...stamp, isConfirmed: true } : stamp
    );
    
    // 更新本地状态
    setStampData(updatedStamps);
    
    // 保存到缓存
    if (importConfigId) {
      localStorage.setItem(`stampData_${importConfigId}`, JSON.stringify(updatedStamps));
    }
    
    notification.success('印章确认', '印章已标记为已核对状态');
  };

  // 监听印章值更新事件
  useEffect(() => {
    const handler = (event: CustomEvent) => {
      if (event.detail?.stampId && event.detail?.value) {
        console.log('[FieldRecognitionTable] 收到印章更新事件:', event.detail);
        
        // 使用函数式更新，避免依赖stampData
        setStampData(prevStamps => {
          const updatedStamps = prevStamps.map(stamp => 
            stamp.id === event.detail.stampId 
              ? { ...stamp, currentValue: event.detail.value, isConfirmed: true }
              : stamp
          );
          
          console.log('[FieldRecognitionTable] 更新印章数据:', {
            stampId: event.detail.stampId,
            newValue: event.detail.value,
            updatedStamps
          });
          
          // 保存到缓存
          if (importConfigId) {
            localStorage.setItem(`stampData_${importConfigId}`, JSON.stringify(updatedStamps));
          }
          
          return updatedStamps;
        });
        
        notification.success('印章文本更新', '印章文本已更新并标记为已核对');
      }
    };
    
    window.addEventListener('updateStampValue', handler as EventListener);
    return () => window.removeEventListener('updateStampValue', handler as EventListener);
  }, [importConfigId]); // 移除stampData依赖

  // 处理字段值显示，去掉勾选符号
  const getDisplayValue = (value: string): string => {
    if (!value) return '';
    // 去掉所有勾选符号☑
    return value.replace(/☑/g, '');
  };

  // 检查是否可以完成核对
  const canCompleteCheck = () => {
    // 检查是否所有字段都已确认
    const hasUnconfirmedFields = fields.some(field => !field.isConfirmed);
    const hasWarningFields = fields.some(field => field.hasWarning);
    return !hasUnconfirmedFields && !hasWarningFields;
  };

  const handleCompleteCheck = () => {
    const isAllConfirmed = canCompleteCheck();
    
    if (isAllConfirmed) {
      // 所有字段都已确认，直接完成
      onCompleteCheck();
    } else {
      // 检查未完成核对或预警字段，显示确认对话框
      const confirmedCount = stats.confirmedCount;
      const totalCount = stats.totalCount;
      const warningCount = fields.filter(f => f.hasWarning).length;
      
      let message = '';
      if (warningCount > 0 && confirmedCount < totalCount) {
        message = `部分字段未完成核对（${confirmedCount}/${totalCount}）且存在${warningCount}个预警字段，是否标记核对完成？`;
      } else if (warningCount > 0) {
        message = `存在${warningCount}个预警字段未处理，是否标记核对完成？`;
      } else {
        message = `部分字段未完成核对（${confirmedCount}/${totalCount}），是否标记核对完成？`;
      }
      
      if (window.confirm(message)) {
        onCompleteCheck();
      }
    }
  };

  const filteredFields = useMemo(() => {
    let filtered = fields;
    
    // 搜索过滤：按字段名称匹配
    if (searchText.trim()) {
      filtered = filtered.filter(f => 
        f.annotationName.toLowerCase().includes(searchText.toLowerCase())
      );
    }
    
    // 空值过滤：不显示空值
    if (hideEmptyValues) {
      filtered = filtered.filter(f => (f.currentValue ?? '').toString().trim() !== '');
    }
    
    return filtered;
  }, [fields, hideEmptyValues, searchText]);

  const toggleSection = useCallback(() => setIsSectionOpen(prev => !prev), []);
  const handleTabClick = useCallback((tab: 'basic' | 'stamp') => setActiveTab(tab), []);

  return (
    <div className={styles.tableContainer}>
      <div className={styles.tableHeader}>
        <div className={styles.headerTop}>
          <h3 className={styles.title}>字段识别</h3>
          <button 
            className={styles.completeButton}
            onClick={handleCompleteCheck}
            title="点击完成核对"
          >
            核对完成
          </button>
        </div>
        <div className={styles.statsContainer}>
          <span className={styles.statItem}>
            已识别（<span className={styles.statNumber}>{stats.recognizedCount}</span>/<span className={styles.statTotal}>{stats.totalCount}</span>）
          </span>
          <span className={`${styles.statItem} ${styles.confirmed}`}>
            已核对（<span className={styles.statNumber}>{stats.confirmedCount}</span>/<span className={styles.statTotal}>{stats.totalCount}</span>）
          </span>
          <span className={`${styles.statItem} ${styles.warning}`}>
            预警（<span className={styles.statNumber}>{stats.warningCount}</span>/<span className={styles.statTotal}>{stats.totalCount}</span>）
          </span>
        </div>

        {/* Tabs */}
        <div className={styles.tabs}>
          <button
            className={`${styles.tab} ${activeTab === 'basic' ? styles.activeTab : ''}`}
            onClick={() => handleTabClick('basic')}
          >
            基本信息
          </button>
          <button
            className={`${styles.tab} ${activeTab === 'stamp' ? styles.activeTab : ''}`}
            onClick={() => handleTabClick('stamp')}
          >
            印章({stampData.length})
          </button>
        </div>
      </div>
      
      {activeTab === 'basic' && (
        <>
          {/* Collapsible Section Header */}
          <div className={styles.sectionHeader}>
            <div className={styles.sectionTitle} onClick={toggleSection} title={isSectionOpen ? '收起' : '展开'}>
              <span className={`${styles.caret} ${isSectionOpen ? styles.caretOpen : ''}`}>▸</span>
              <span>基本信息</span>
            </div>
            <div className={styles.sectionActions}>
              <div className={styles.searchContainer}>
                <input
                  type="text"
                  className={styles.searchInput}
                  placeholder="搜索字段名称..."
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                />
              </div>
              <label className={styles.checkboxLabel} title="勾选后不显示空值">
                <input
                  type="checkbox"
                  className={styles.checkbox}
                  checked={hideEmptyValues}
                  onChange={(e) => setHideEmptyValues(e.target.checked)}
                />
                不显示空值
              </label>
            </div>
          </div>

          {isSectionOpen && (
            <div className={styles.table}>
              {/* 已去除表头 */}
              <div className={styles.tableBody}>
                {filteredFields.map((field) => (
                  <div key={field.id} className={styles.bodyRow}>
                    <div 
                      className={styles.nameCell}
                      onClick={() => onFieldClick(field)}
                      title="点击查看标注位置"
                    >
                      <div className={styles.nameCellContent}>
                        <div className={styles.nameTextRow}>
                          <span className={styles.nameText}>{field.annotationName}</span>
                        </div>
                        {field.hasWarning && field.warnings && field.warnings.length > 0 && (
                          <span 
                            className={styles.warningToggle}
                            onClick={(e) => { e.stopPropagation(); setExpandedWarnings(prev => ({ ...prev, [field.id]: !prev[field.id] })); }}
                          >
                            详情
                          </span>
                        )}
                        {field.hasWarning && field.warnings && field.warnings.length > 0 && expandedWarnings[field.id] && (
                          <div className={styles.nameWarnings}>
                            {field.warnings.map((w, idx) => (
                              <div key={idx} className={styles.nameWarningItem}>⚠️ {w}</div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                    <div 
                      className={styles.valueCell}
                      ref={(el) => { valueCellRefs.current[field.id] = el; }}
                    >
                      <div 
                        className={styles.valueDisplay}
                        onClick={() => handleValueCellClick(field)}
                      >
                        <div
                          className={`${styles.valueText} ${field.hasWarning ? styles.warningValue : ''} ${field.isConfirmed ? styles.confirmedValue : ''}`}
                        >
                          {getDisplayValue((field.currentValue ?? field.recognizedValue ?? '') as string)}
                        </div>
                        <div 
                          className={styles.actions}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className={styles.moreWrapper}>
                            <button 
                              className={styles.moreButton}
                              title="更多"
                              onClick={() => setOpenMenuFieldId(openMenuFieldId === field.id ? null : field.id)}
                            >
                              ⋯
                            </button>
                            {openMenuFieldId === field.id && (
                              <div className={styles.moreMenu}>
                                <div 
                                  className={styles.moreMenuItem}
                                  onClick={(e) => handleTrimClick(field.id, e)}
                                >
                                  去除空格
                                </div>
                                <div 
                                  className={styles.moreMenuItem}
                                  onClick={(e) => handleRemoveEnglishClick(field.id, e)}
                                >
                                  删除内容中的英文
                                </div>
                                <div 
                                  className={styles.moreMenuItem}
                                  onClick={() => handleDeleteField(field.id)}
                                >
                                  删除本字段
                                </div>
                              </div>
                            )}
                          </div>
                          <button
                            className={`${styles.confirmCircle} ${field.isConfirmed ? styles.confirmCircleConfirmed : ''}`}
                            onClick={(e) => handleConfirmClick(field.id, e)}
                            title={field.isConfirmed ? '已确认' : '点击确认'}
                            onMouseDown={(e) => e.preventDefault()}
                          >
                            ✓
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
      
              {activeTab === 'stamp' && (
          <div className={styles.stampContainer}>
            {stampData.length > 0 ? (
              stampData.map((stamp, index) => (
                <div 
                  key={stamp.id} 
                  className={styles.stampTableWrapper}
                  onClick={() => handleStampClick(stamp)}
                  style={{ cursor: 'pointer' }}
                >
                  <div className={styles.stampTableTitle}>
                    印章 {index + 1}
                    <button
                      className={`${styles.stampConfirmCircle} ${stamp.isConfirmed ? styles.stampConfirmCircleConfirmed : ''}`}
                      onClick={(e) => handleStampConfirmClick(stamp.id, e)}
                      title={stamp.isConfirmed ? '已确认' : '点击确认'}
                      onMouseDown={(e) => e.preventDefault()}
                    >
                      ✓
                    </button>
                  </div>
                  <div className={styles.stampTable}>
                    <div className={styles.stampRow}>
                      <div className={styles.stampLabel}>印章文本</div>
                      <div 
                        className={styles.stampValue}
                        style={{ 
                          color: stamp.isConfirmed ? '#52c41a' : 'inherit',
                          fontWeight: stamp.isConfirmed ? 'bold' : 'normal'
                        }}
                      >
                        {stamp.currentValue || stamp.value || '-'}
                      </div>
                    </div>
                    <div className={styles.stampRow}>
                      <div className={styles.stampLabel}>印章形状</div>
                      <div className={styles.stampValue}>{stamp.stamp_shape || '-'}</div>
                    </div>
                    <div className={styles.stampRow}>
                      <div className={styles.stampLabel}>印章类型</div>
                      <div className={styles.stampValue}>{stamp.type || '-'}</div>
                      </div>
                    <div className={styles.stampRow}>
                      <div className={styles.stampLabel}>印章颜色</div>
                      <div className={styles.stampValue}>{stamp.color || '-'}</div>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className={styles.stampEmptyState}>
                <div className={styles.emptyIcon}>🖊️</div>
                <div className={styles.emptyText}>暂无印章数据</div>
              </div>
            )}
          </div>
        )}
      
      {fields.length === 0 && (
        <div className={styles.emptyState}>
          <div className={styles.emptyIcon}>📝</div>
          <div className={styles.emptyText}>暂无字段数据</div>
        </div>
      )}
    </div>
  );
} 