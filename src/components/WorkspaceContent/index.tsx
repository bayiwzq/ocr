import React, { useState, useMemo } from 'react';
import classNames from 'classnames';
import { IWorkspace } from '../../types/workspace';
import { IFile, CheckStatus } from '../../types/file';
import { IImportConfig } from '../../types/import';
import { getImportConfigById } from '../../utils/importStorage';
import FileTable from '../FileTable';
import ImportConfigDialog from '../ImportConfigDialog';
import styles from './index.module.less';
import notification from '../Notification';

interface IWorkspaceContentProps {
  selectedWorkspace: IWorkspace | null;
  files: IFile[];
  onNavigateToTemplate: () => void;
  onUpdateFileStatus: (fileId: string, status: CheckStatus) => void;
  onDeleteFile: (fileId: string) => void;
  onImportFiles?: (config: IImportConfig) => void;
  onUpdateImportConfig?: (config: IImportConfig) => void;
  onFileClick?: (file: IFile) => void;
  onFileListRefresh?: () => void; // 新增：文件列表刷新回调
  onReuploadFile?: (file: IFile) => void; // 新增：重新上传回调
  reuploadLoadingMap?: Record<string, boolean>; // 新增：重新上传loading状态映射
  pageSize?: number;
}

type TabType = 'all' | 'pending' | 'confirmed' | 'delayed' | 'rejected';

const TAB_CONFIGS = [
  { key: 'all' as TabType, label: '全部', statusFilter: null },
  { key: 'pending' as TabType, label: '待核对', statusFilter: '待核对' as CheckStatus },
  { key: 'confirmed' as TabType, label: '已确认', statusFilter: '已确认' as CheckStatus },
  { key: 'delayed' as TabType, label: '推迟处理', statusFilter: '推迟处理' as CheckStatus },
  { key: 'rejected' as TabType, label: '已拒绝', statusFilter: '已拒绝' as CheckStatus },
];

export default function WorkspaceContent({
  selectedWorkspace,
  files,
  onNavigateToTemplate,
  onUpdateFileStatus,
  onDeleteFile,
  onImportFiles,
  onUpdateImportConfig,
  onFileClick,
  onFileListRefresh,
  onReuploadFile,
  reuploadLoadingMap = {},
  pageSize = 10,
}: IWorkspaceContentProps) {
  const [activeTab, setActiveTab] = useState<TabType>('all');
  const [importDialogVisible, setImportDialogVisible] = useState(false);
  const [viewImportConfig, setViewImportConfig] = useState<IImportConfig | null>(null);

  // 根据Tab筛选文件
  const filteredFiles = useMemo(() => {
    const activeConfig = TAB_CONFIGS.find(config => config.key === activeTab);
    if (!activeConfig || !activeConfig.statusFilter) {
      return files;
    }
    return files.filter(file => file.checkStatus === activeConfig.statusFilter);
  }, [files, activeTab]);

  // 获取每个Tab的文件数量
  const getTabCount = (tabKey: TabType): number => {
    const config = TAB_CONFIGS.find(c => c.key === tabKey);
    if (!config || !config.statusFilter) {
      return files.length;
    }
    return files.filter(file => file.checkStatus === config.statusFilter).length;
  };

  // 处理导入文件
  const handleImportFiles = (config: IImportConfig) => {
    console.log('导入配置:', config);
    onImportFiles?.(config);
    notification.success('配置保存', '导入配置已保存，开始处理文件...');
  };

  // 查看导入配置
  const handleViewImportConfig = (file: IFile) => {
    if (file.importConfigId && selectedWorkspace) {
      const config = getImportConfigById(selectedWorkspace.id, file.importConfigId);
      if (config) {
        setViewImportConfig(config);
      } else {
        notification.warning('配置缺失', '未找到相关的导入配置');
      }
    }
  };

  // 处理导入配置更新
  const handleUpdateImportConfig = (updatedConfig: IImportConfig) => {
    // 通知父组件更新配置，父组件会处理文件信息的同步
    onUpdateImportConfig?.(updatedConfig);
    setViewImportConfig(null);
  };

  // 关闭查看导入配置对话框
  const handleCloseViewImportConfig = () => {
    setViewImportConfig(null);
  };

  // 处理重新上传文件
  const handleReuploadFile = (file: IFile) => {
    onReuploadFile?.(file);
  };

  if (!selectedWorkspace) {
    return (
      <div className={styles.emptyState}>
        <div className={styles.emptyIcon}>🏢</div>
        <div className={styles.emptyText}>工作空间管理</div>
        <div className={styles.emptyHint}>在左侧选择或创建工作空间来开始工作</div>
      </div>
    );
  }

  return (
    <div className={styles.workspaceContent}>
      {/* 头部 */}
      <div className={styles.header}>
        <div className={styles.titleSection}>
          <h1 className={styles.workspaceTitle}>{selectedWorkspace.name}</h1>
          <div className={styles.buttonGroup}>
            <button 
              className={styles.templateButton}
              onClick={onNavigateToTemplate}
              title="跳转到模板标注页面"
            >
              模板标注
            </button>
            <button 
              className={styles.importButton}
              onClick={() => setImportDialogVisible(true)}
              title="导入文件"
            >
              导入
            </button>
          </div>
        </div>
      </div>

      {/* Tab栏 */}
      <div className={styles.tabContainer}>
        <div className={styles.tabList}>
          {TAB_CONFIGS.map(config => (
            <button
              key={config.key}
              className={classNames(styles.tabButton, {
                [styles.active]: activeTab === config.key,
              })}
              onClick={() => setActiveTab(config.key)}
            >
              <span className={styles.tabLabel}>{config.label}</span>
              <span className={styles.tabCount}>({getTabCount(config.key)})</span>
            </button>
          ))}
        </div>
      </div>

      {/* 文件表格 */}
      <div className={styles.tableContainer}>
        <FileTable
          files={filteredFiles}
          onUpdateFileStatus={onUpdateFileStatus}
          onDeleteFile={onDeleteFile}
          onViewImportConfig={handleViewImportConfig}
          onFileClick={onFileClick}
          onReuploadFile={handleReuploadFile}
          reuploadLoadingMap={reuploadLoadingMap}
          pageSize={pageSize}
        />
      </div>

      {/* 导入配置弹框 */}
      <ImportConfigDialog
        visible={importDialogVisible}
        workspaceId={selectedWorkspace.id}
        onClose={() => setImportDialogVisible(false)}
        onConfirm={handleImportFiles}
        onFileListRefresh={onFileListRefresh}
      />

      {/* 查看导入配置弹框 */}
      {viewImportConfig && (
        <ImportConfigDialog
          visible={!!viewImportConfig}
          workspaceId={selectedWorkspace.id}
          onClose={handleCloseViewImportConfig}
          onConfirm={handleUpdateImportConfig}
          initialConfig={viewImportConfig}
          viewMode={true}
        />
      )}
    </div>
  );
} 