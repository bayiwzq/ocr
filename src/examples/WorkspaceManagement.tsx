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
  saveWorkspaceFiles,
  updateFileRecognitionStatusByImportConfig
} from '../utils/fileStorage';
import { saveImportConfig, deleteWorkspaceImports, getImportConfigById } from '../utils/importStorage';
import { getAllTemplates } from '../utils/templateStorage';
import { recognizeImage } from '../services/ocrService';
import { saveOcrResult, type IOcrRecognitionResult } from '../utils/ocrResultStorage';
import { resetFieldConfirmationStatus } from '../utils/fieldRecognitionStorage';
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
    height: '100%',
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
  const [reuploadLoadingMap, setReuploadLoadingMap] = useState<Record<string, boolean>>({});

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
      
      // 加载文件数据并按上传日期倒序排列
      const files = getWorkspaceFiles(selectedWorkspaceId);
      const sortedFiles = files.sort((a, b) => 
        new Date(b.uploadDate).getTime() - new Date(a.uploadDate).getTime()
      );
      setCurrentFiles(sortedFiles);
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
      // 重新加载文件列表并按上传日期倒序排列
      const updatedFiles = getWorkspaceFiles(selectedWorkspaceId);
      const sortedFiles = updatedFiles.sort((a, b) => 
        new Date(b.uploadDate).getTime() - new Date(a.uploadDate).getTime()
      );
      console.log('刷新后的文件列表:', sortedFiles);
      setCurrentFiles(sortedFiles);
      console.log('文件列表状态已更新');
    } catch (error) {
      console.error('Failed to refresh file list:', error);
    }
  }, [selectedWorkspaceId]);

  // 处理重新上传文件
  const handleReuploadFile = useCallback(async (file: IFile) => {
    if (!selectedWorkspaceId || !file.importConfigId) {
      notification.error('重新上传失败', '文件没有关联的导入配置');
      return;
    }

    // 设置loading状态
    setReuploadLoadingMap(prev => ({ ...prev, [file.id]: true }));

    try {
      // 获取文件的导入配置
      const importConfig = getImportConfigById(selectedWorkspaceId, file.importConfigId);
      if (!importConfig || !importConfig.uploadedImage?.base64) {
        notification.error('重新上传失败', '未找到文件的导入配置或图片数据');
        return;
      }

      // 重置文件的核对状态为"待核对"
      updateFileCheckStatus(selectedWorkspaceId, file.id, '待核对');
      
      // 重置字段的核对状态
      resetFieldConfirmationStatus(file.id);
      
      // 更新文件状态为识别中
      updateFileRecognitionStatusByImportConfig(selectedWorkspaceId, file.importConfigId, '识别中');
      
      // 重新加载文件列表以显示状态变化
      const updatedFiles = getWorkspaceFiles(selectedWorkspaceId);
      setCurrentFiles(updatedFiles);

      notification.info('开始识别', '正在重新识别文件，请稍候...');

      // 将base64转换为File对象
      const dataURLtoFile = (dataurl: string, filename: string): File => {
        const arr = dataurl.split(',');
        const mime = arr[0].match(/:(.*?);/)?.[1] || 'image/jpeg';
        const bstr = atob(arr[1]);
        let n = bstr.length;
        const u8arr = new Uint8Array(n);
        while (n--) {
          u8arr[n] = bstr.charCodeAt(n);
        }
        return new File([u8arr], filename, { type: mime });
      };

      const imageFile = dataURLtoFile(importConfig.uploadedImage.base64, importConfig.uploadedImage.name);

      // 构建OCR识别参数
      const recognizeParams = {
        id: importConfig.id, // 使用配置ID
        imgData: imageFile,
        imgName: importConfig.uploadedImage.name,
        template: importConfig.templateId || undefined,
        queryParams: {
          // 基础参数
          dpi: importConfig.fileResolution,
          page_start: importConfig.parseStartPage,
          page_count: importConfig.parsePageCount,
          
          // 识别相关参数
          parse_mode: importConfig.parseMode,
          apply_document_tree: importConfig.recognizeTitle ? 1 : 0,
          markdown_details: importConfig.getJsonResult ? 1 : 0,
          table_flavor: importConfig.tableSyntax,
          get_image: importConfig.pageImages,
          image_output_type: importConfig.imageType,
          paratext_mode: importConfig.nonTextMode,
          formula_level: importConfig.formulaLevel,
          apply_merge: importConfig.mergeParaAndTable ? 1 : 0,
          apply_image_analysis: importConfig.applyImageAnalysis ? 1 : 0,
          page_details: importConfig.getPageElements ? 1 : 0,
          raw_ocr: importConfig.getTextLineDetails ? 1 : 0,
          char_details: importConfig.getDirectory ? 1 : 0,
          catalog_details: importConfig.getDirectory ? 1 : 0,
          get_excel: importConfig.getExcelFile ? 1 : 0,
          crop_dewarp: importConfig.edgeCorrection ? 1 : 0,
          remove_watermark: importConfig.removeWatermark ? 1 : 0,
          apply_chart: importConfig.edgeEnhancement ? 1 : 0,
          
          // PDF密码
          pdf_pwd: importConfig.pdfPassword || undefined,
        }
      };

      // 调用OCR识别接口
      const apiResponse = await recognizeImage(recognizeParams);
      console.log('重新上传OCR识别成功:', apiResponse);

      // 检查API响应是否成功
      if (apiResponse.code !== 200 || !apiResponse.result) {
        // 标记识别失败
        updateFileRecognitionStatusByImportConfig(selectedWorkspaceId, importConfig.id, '识别失败');
        notification.error('识别失败', 'OCR识别失败，请检查网络连接和参数设置');
        // 刷新文件列表
        const refreshedFiles = getWorkspaceFiles(selectedWorkspaceId);
        setCurrentFiles(refreshedFiles);
        return;
      }

      // 将识别结果保存到缓存（覆盖原有结果）
      const recognitionResult: IOcrRecognitionResult = {
        id: recognizeParams.id,
        config: importConfig,
        result: apiResponse.result,
        timestamp: new Date().toISOString(),
      };

      // 使用专用的存储工具保存结果（会自动覆盖）
      saveOcrResult(recognitionResult);

      // 标记识别完成
      updateFileRecognitionStatusByImportConfig(selectedWorkspaceId, importConfig.id, '识别成功');
      
      console.log('重新上传识别结果已保存到缓存:', recognitionResult);
      notification.success('重新识别完成', '文件重新识别完成，结果已保存到缓存！字段核对状态已重置，可在字段识别页面重新核对。');
      
      // 刷新文件列表以显示更新后的状态
      const refreshedFiles = getWorkspaceFiles(selectedWorkspaceId);
      setCurrentFiles(refreshedFiles);

    } catch (error) {
      console.error('重新上传OCR识别失败:', error);
      // 标记识别失败
      if (file.importConfigId) {
        updateFileRecognitionStatusByImportConfig(selectedWorkspaceId, file.importConfigId, '识别失败');
      }
      notification.error('识别失败', 'OCR识别失败，请检查网络连接和参数设置');
      
      // 刷新文件列表
      const refreshedFiles = getWorkspaceFiles(selectedWorkspaceId);
      setCurrentFiles(refreshedFiles);
    } finally {
      // 清除loading状态
      setReuploadLoadingMap(prev => ({ ...prev, [file.id]: false }));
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
          onReuploadFile={handleReuploadFile}
          reuploadLoadingMap={reuploadLoadingMap}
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