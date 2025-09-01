import React, { useRef } from 'react';
import classNames from 'classnames';
import { ITemplate } from '../../types/template';
import styles from './index.module.less';
import notification from '../Notification';

interface ITemplateListProps {
  className?: string;
  style?: React.CSSProperties;
  templates: ITemplate[];
  activeTemplateId?: string;
  onTemplateChange: (templateId: string) => void;
  onImageUpload: (templateId: string, file: File) => void;
  onAddTemplate: () => void;
  onDeleteTemplate: (templateId: string) => void;
}

export default function TemplateList({
  className,
  style,
  templates,
  activeTemplateId,
  onTemplateChange,
  onImageUpload,
  onAddTemplate,
  onDeleteTemplate,
}: ITemplateListProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const currentUploadTemplateId = useRef<string>('');

  // 处理上传按钮点击
  const handleUploadClick = (templateId: string, e: React.MouseEvent) => {
    e.stopPropagation(); // 阻止模板选择事件
    currentUploadTemplateId.current = templateId;
    fileInputRef.current?.click();
  };

  // 处理删除按钮点击
  const handleDeleteClick = (templateId: string, e: React.MouseEvent) => {
    e.stopPropagation(); // 阻止模板选择事件
    const confirmed = window.confirm('本操作会删除当前模板以及相关标注信息，是否继续？');
    if (confirmed) {
      onDeleteTemplate(templateId);
    }
  };

  // 处理文件选择
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && currentUploadTemplateId.current) {
      // 验证文件类型
      if (!file.type.startsWith('image/')) {
        notification.warning('文件类型错误', '请选择图片文件');
        return;
      }
      
      // 验证文件大小（限制为10MB）
      if (file.size > 10 * 1024 * 1024) {
        notification.warning('文件过大', '图片文件大小不能超过10MB');
        return;
      }

      onImageUpload(currentUploadTemplateId.current, file);
    }
    
    // 清空input值，允许重复选择同一文件
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className={classNames(styles.templateList, className)} style={style}>
      <div className={styles.header}>
        <h3 className={styles.title}>模板映射&规则配置</h3>
        <button
          className={styles.addButton}
          onClick={onAddTemplate}
          title="新增模板"
        >
          新增
        </button>
      </div>
      
      <div className={styles.templateItems}>
        {templates.map((template) => (
          <div
            key={template.id}
            className={classNames(styles.templateItem, {
              [styles.active]: activeTemplateId === template.id,
            })}
            onClick={() => onTemplateChange(template.id)}
          >
            <div className={styles.templateInfo}>
              <span className={styles.templateName}>{template.name}</span>
            </div>
            
            <div className={styles.buttonGroup}>
              <button
                className={styles.uploadButton}
                onClick={(e) => handleUploadClick(template.id, e)}
                title="上传样本图片"
              >
                上传
              </button>
              <button
                className={styles.deleteButton}
                onClick={(e) => handleDeleteClick(template.id, e)}
                title="删除模板"
              >
                删除
              </button>
            </div>
          </div>
        ))}
      </div>
      
      {/* 隐藏的文件输入框 */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={handleFileChange}
      />
    </div>
  );
} 