import React, { useState, useCallback, useEffect } from 'react';
import { generateUUID } from '../utils/uuid';
import { 
  saveWorkspace, 
  getAllWorkspaces, 
  checkWorkspaceNameExists, 
  deleteWorkspace as deleteWorkspaceFromStorage 
} from '../utils/workspaceStorage';
import { IWorkspace } from '../types/workspace';
import { IFile, CheckStatus } from '../types/file';
import { IImportConfig } from '../types/import';
import { 
  getWorkspaceFiles, 
  initWorkspaceFiles, 
  updateFileCheckStatus, 
  deleteFile,
  deleteWorkspaceFiles,
  addImportedFile,
  saveWorkspaceFiles
} from '../utils/fileStorage';
import { saveImportConfig, deleteWorkspaceImports } from '../utils/importStorage';
import { getAllTemplates } from '../utils/templateStorage';
import notification from '../components/Notification';
import WorkspaceList from '../components/WorkspaceList';
import WorkspaceContent from '../components/WorkspaceContent';
import CreateWorkspaceDialog from '../components/CreateWorkspaceDialog';

const styles_js = {
  container: {
    display: 'flex',
    height: '100vh',
    backgroundColor: '#f5f5f5',
  } as React.CSSProperties,
  leftPanel: {
    flex: '0 0 20%', // 2/10 = 20%
    minWidth: '250px',
    display: 'flex',
    flexDirection: 'column',
  } as React.CSSProperties,
  rightPanel: {
    flex: '0 0 80%', // 8/10 = 80%
    backgroundColor: '#fff',
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
  } as React.CSSProperties,
};

export default function WorkspaceManagement() {
  const [workspaces, setWorkspaces] = useState<IWorkspace[]>([]);
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<string | null>(null);
  const [currentFiles, setCurrentFiles] = useState<IFile[]>([]);
  const [createDialogVisible, setCreateDialogVisible] = useState(false);

  // 从缓存加载工作空间列表
  useEffect(() => {
    const loadedWorkspaces = getAllWorkspaces();
    setWorkspaces(loadedWorkspaces);
    
    // 如果有工作空间且未选中任何工作空间，默认选中第一个
    if (loadedWorkspaces.length > 0 && !selectedWorkspaceId) {
      setSelectedWorkspaceId(loadedWorkspaces[0].id);
    }
  }, [selectedWorkspaceId]);

  // 当选中的工作空间变化时，加载对应的文件数据
  useEffect(() => {
    if (selectedWorkspaceId) {
      // 初始化工作空间文件数据（如果没有的话）
      initWorkspaceFiles(selectedWorkspaceId);
      
      // 加载文件数据
      const files = getWorkspaceFiles(selectedWorkspaceId);
      setCurrentFiles(files);
    } else {
      setCurrentFiles([]);
    }
  }, [selectedWorkspaceId]);

  // 处理新增工作空间
  const handleAddWorkspace = useCallback(() => {
    setCreateDialogVisible(true);
  }, []);

  // 处理创建工作空间确认
  const handleCreateWorkspaceConfirm = useCallback((workspaceName: string) => {
    const newWorkspace: IWorkspace = {
      id: generateUUID(),
      name: workspaceName,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    try {
      saveWorkspace(newWorkspace);
      setWorkspaces(prevWorkspaces => [...prevWorkspaces, newWorkspace]);
      notification.success('创建成功', '工作空间创建成功！');
    } catch (error) {
      console.error('Failed to create workspace:', error);
      notification.error('创建失败', '创建工作空间失败，请重试');
    }
  }, []);

  // 处理选择工作空间
  const handleSelectWorkspace = useCallback((workspaceId: string) => {
    setSelectedWorkspaceId(workspaceId);
  }, []);

  // 处理删除工作空间
  const handleDeleteWorkspace = useCallback((workspaceId: string) => {
    const workspace = workspaces.find(w => w.id === workspaceId);
    if (!workspace) return;

    const confirmed = window.confirm(`确定要删除工作空间"${workspace.name}"吗？此操作不可撤销。`);
    if (!confirmed) return;

    try {
      deleteWorkspaceFromStorage(workspaceId);
      deleteWorkspaceFiles(workspaceId); // 同时删除相关文件数据
      deleteWorkspaceImports(workspaceId); // 同时删除相关导入数据
      setWorkspaces(prevWorkspaces => prevWorkspaces.filter(w => w.id !== workspaceId));
      
      // 如果删除的是当前选中的工作空间，重新选择
      if (workspaceId === selectedWorkspaceId) {
        const remainingWorkspaces = workspaces.filter(w => w.id !== workspaceId);
        setSelectedWorkspaceId(remainingWorkspaces.length > 0 ? remainingWorkspaces[0].id : null);
      }
      
      notification.success('删除成功', '工作空间删除成功！');
    } catch (error) {
      console.error('Failed to delete workspace:', error);
      notification.error('删除失败', '删除工作空间失败，请重试');
    }
  }, [workspaces, selectedWorkspaceId]);

  // 检查工作空间名称是否存在
  const handleCheckWorkspaceNameExists = useCallback((name: string): boolean => {
    return checkWorkspaceNameExists(name);
  }, []);

  // 处理跳转到模板标注
  const handleNavigateToTemplate = useCallback(() => {
    // 通过全局事件通知App组件切换到模板标注页面
    window.dispatchEvent(new CustomEvent('navigateToTemplate'));
  }, []);

  // 处理更新文件状态
  const handleUpdateFileStatus = useCallback((fileId: string, status: CheckStatus) => {
    if (!selectedWorkspaceId) return;
    
    try {
      updateFileCheckStatus(selectedWorkspaceId, fileId, status);
      // 重新加载文件列表
      const updatedFiles = getWorkspaceFiles(selectedWorkspaceId);
      setCurrentFiles(updatedFiles);
    } catch (error) {
      console.error('Failed to update file status:', error);
      notification.error('更新失败', '更新文件状态失败，请重试');
    }
  }, [selectedWorkspaceId]);

  // 处理删除文件
  const handleDeleteFile = useCallback((fileId: string) => {
    if (!selectedWorkspaceId) return;
    
    try {
      deleteFile(selectedWorkspaceId, fileId);
      // 重新加载文件列表
      const updatedFiles = getWorkspaceFiles(selectedWorkspaceId);
      setCurrentFiles(updatedFiles);
      notification.success('删除成功', '文件删除成功！');
    } catch (error) {
      console.error('Failed to delete file:', error);
      notification.error('删除失败', '删除文件失败，请重试');
    }
  }, [selectedWorkspaceId]);

  // 获取当前选中的工作空间
  const selectedWorkspace = selectedWorkspaceId 
    ? workspaces.find(w => w.id === selectedWorkspaceId) || null
    : null;

  // 处理文件导入
  const handleImportFiles = useCallback((config: IImportConfig) => {
    if (!selectedWorkspaceId) return;
    
    try {
      // 文件创建和配置保存现在在ImportConfigDialog中处理
      // 这里只需要处理非OCR模式的配置保存
      if (!config.uploadedImage?.base64) {
        saveImportConfig(config);
      }
      
      console.log('工作空间导入配置:', { workspaceId: selectedWorkspaceId, config });
      const currentWorkspace = workspaces.find(w => w.id === selectedWorkspaceId);
      notification.success('导入成功', `导入配置保存成功！工作空间: ${currentWorkspace?.name}`);
    } catch (error) {
      console.error('Failed to import files:', error);
      notification.error('导入失败', '导入配置失败，请重试');
    }
  }, [selectedWorkspaceId, workspaces]);

  // 处理导入配置更新
  const handleUpdateImportConfig = useCallback((updatedConfig: IImportConfig) => {
    if (!selectedWorkspaceId) return;
    
    try {
      // 导入配置已经在ImportConfigDialog中保存到缓存了
      // 这里需要同步更新相关的文件信息
      const currentFiles = getWorkspaceFiles(selectedWorkspaceId);
      const templates = getAllTemplates();
      
      // 查找与此导入配置相关的文件
      const updatedFiles = currentFiles.map(file => {
        if (file.importConfigId === updatedConfig.id) {
          // 更新文件的模板名称
          let templateName: string | undefined;
          if (updatedConfig.templateId) {
            const template = templates.find(t => t.id === updatedConfig.templateId);
            templateName = template?.name;
          }
          
          return {
            ...file,
            templateName,
            modifiedTime: new Date().toISOString(),
          };
        }
        return file;
      });
      
      // 保存更新后的文件信息
      saveWorkspaceFiles(selectedWorkspaceId, updatedFiles);
      
      // 重新加载文件列表
      setCurrentFiles(updatedFiles);
      
      notification.success('更新成功', '导入配置已更新！');
    } catch (error) {
      console.error('Failed to update import config:', error);
      notification.error('更新失败', '更新配置失败，请重试');
    }
  }, [selectedWorkspaceId]);

  // 处理文件点击 - 跳转到字段识别页面
  const handleFileClick = useCallback((file: IFile) => {
    // 通过全局事件通知App组件切换到字段识别页面，并传递文件信息
    const event = new CustomEvent('navigateToFieldRecognition', { 
      detail: { file } 
    });
    window.dispatchEvent(event);
  }, []);

  // 处理文件列表刷新
  const handleFileListRefresh = useCallback(() => {
    if (!selectedWorkspaceId) return;
    
    try {
      console.log('开始刷新文件列表，工作空间ID:', selectedWorkspaceId);
      // 重新加载文件列表
      const updatedFiles = getWorkspaceFiles(selectedWorkspaceId);
      console.log('刷新后的文件列表:', updatedFiles);
      setCurrentFiles(updatedFiles);
      console.log('文件列表状态已更新');
    } catch (error) {
      console.error('Failed to refresh file list:', error);
    }
  }, [selectedWorkspaceId]);

  return (
    <div style={styles_js.container}>
      {/* 左侧工作空间列表 */}
      <div style={styles_js.leftPanel}>
        <WorkspaceList
          workspaces={workspaces}
          selectedWorkspaceId={selectedWorkspaceId}
          onAddWorkspace={handleAddWorkspace}
          onDeleteWorkspace={handleDeleteWorkspace}
          onSelectWorkspace={handleSelectWorkspace}
        />
      </div>

      {/* 右侧工作空间内容 */}
      <div style={styles_js.rightPanel}>
        <WorkspaceContent
          selectedWorkspace={selectedWorkspace}
          files={currentFiles}
          onNavigateToTemplate={handleNavigateToTemplate}
          onUpdateFileStatus={handleUpdateFileStatus}
          onDeleteFile={handleDeleteFile}
          onImportFiles={handleImportFiles}
          onUpdateImportConfig={handleUpdateImportConfig}
          onFileClick={handleFileClick}
          onFileListRefresh={handleFileListRefresh}
        />
      </div>

      {/* 创建工作空间对话框 */}
      <CreateWorkspaceDialog
        visible={createDialogVisible}
        onClose={() => setCreateDialogVisible(false)}
        onConfirm={handleCreateWorkspaceConfirm}
        onCheckWorkspaceNameExists={handleCheckWorkspaceNameExists}
      />
    </div>
  );
} 