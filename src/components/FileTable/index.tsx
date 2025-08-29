import React, { useState, useMemo } from 'react';
import classNames from 'classnames';
import { IFile, CheckStatus } from '../../types/file';
import Pagination from '../Pagination';
import styles from './index.module.less';

interface IFileTableProps {
  files: IFile[];
  onUpdateFileStatus: (fileId: string, status: CheckStatus) => void;
  onDeleteFile: (fileId: string) => void;
  onViewImportConfig?: (file: IFile) => void;
  onFileClick?: (file: IFile) => void;
  pageSize?: number;
}

export default function FileTable({
  files,
  onUpdateFileStatus,
  onDeleteFile,
  onViewImportConfig,
  onFileClick,
  pageSize = 10,
}: IFileTableProps) {
  // 翻页状态
  const [currentPage, setCurrentPage] = useState(1);
  const [currentPageSize, setCurrentPageSize] = useState(pageSize);

  // 计算当前页显示的数据
  const paginatedFiles = useMemo(() => {
    const startIndex = (currentPage - 1) * currentPageSize;
    const endIndex = startIndex + currentPageSize;
    return files.slice(startIndex, endIndex);
  }, [files, currentPage, currentPageSize]);

  // 处理翻页变化
  const handlePaginationChange = (page: number, size: number) => {
    setCurrentPage(page);
    setCurrentPageSize(size);
  };

  // 当文件数据变化时，重置到第一页
  React.useEffect(() => {
    setCurrentPage(1);
  }, [files]);
  
  // 格式化文件大小
  const formatFileSize = (size?: number): string => {
    if (!size) return '-';
    if (size < 1024) return `${size}B`;
    if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)}KB`;
    return `${(size / (1024 * 1024)).toFixed(1)}MB`;
  };

  // 格式化日期
  const formatDate = (dateString: string): string => {
    const date = new Date(dateString);
    return date.toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  // 获取状态标签样式
  const getStatusClass = (status: CheckStatus | string): string => {
    switch (status) {
      case '待核对': return styles.statusPending;
      case '已确认': return styles.statusConfirmed;
      case '推迟处理': return styles.statusDelayed;
      case '已拒绝': return styles.statusRejected;
      case '识别中': return styles.recognitionPending;
      case '识别成功': return styles.recognitionCompleted;
      case '识别失败': return styles.recognitionFailed;
      default: return '';
    }
  };

  // 处理状态更新
  const handleStatusChange = (fileId: string, newStatus: CheckStatus) => {
    onUpdateFileStatus(fileId, newStatus);
  };

  // 处理删除文件
  const handleDeleteFile = (fileId: string, fileName: string) => {
    const confirmed = window.confirm(`确定要删除文件"${fileName}"吗？此操作不可撤销。`);
    if (confirmed) {
      onDeleteFile(fileId);
    }
  };

  if (files.length === 0) {
    return (
      <div className={styles.emptyTable}>
        <div className={styles.emptyIcon}>📄</div>
        <div className={styles.emptyText}>暂无文件数据</div>
        <div className={styles.emptyHint}>当前筛选条件下没有找到任何文件</div>
      </div>
    );
  }

  return (
    <div className={styles.tableContainer}>
      <div className={styles.tableWrapper}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th className={styles.th}>文件名称</th>
              <th className={styles.th}>核对状态</th>
              <th className={styles.th}>识别状态</th>
              <th className={styles.th}>模板类别</th>
              <th className={styles.th}>文件大小</th>
              <th className={styles.th}>上传日期</th>
              <th className={styles.th}>操作</th>
            </tr>
          </thead>
          <tbody>
            {paginatedFiles.map((file) => (
              <tr key={file.id} className={styles.tr}>
                <td className={styles.td}>
                  <div 
                    className={classNames(styles.fileName, onFileClick && styles.clickableFileName)}
                    onClick={() => onFileClick?.(file)}
                    title={onFileClick ? `点击查看 ${file.fileName}` : file.fileName}
                  >
                    <span className={styles.fileIcon}>
                      {file.fileCategory === 'PDF' && '📄'}
                      {file.fileCategory === '图片' && '🖼️'}
                      {file.fileCategory === 'Word' && '📝'}
                      {file.fileCategory === 'Excel' && '📊'}
                      {file.fileCategory === '其他' && '📁'}
                    </span>
                    <span className={styles.fileNameText}>
                      {file.fileName}
                    </span>
                  </div>
                </td>
                <td className={styles.td}>
                  <select
                    className={classNames(styles.statusSelect, getStatusClass(file.checkStatus))}
                    value={file.checkStatus}
                    onChange={(e) => handleStatusChange(file.id, e.target.value as CheckStatus)}
                  >
                    <option value="待核对">待核对</option>
                    <option value="已确认">已确认</option>
                    <option value="推迟处理">推迟处理</option>
                    <option value="已拒绝">已拒绝</option>
                  </select>
                </td>
                <td className={styles.td}>
                  <span className={classNames(styles.statusBadge, getStatusClass(file.recognitionStatus))}>
                    {file.recognitionStatus}
                  </span>
                </td>
                <td className={styles.td}>
                  <span className={styles.templateCategory}>
                    {file.templateName || '未指定模板'}
                  </span>
                </td>
                <td className={styles.td}>
                  <span className={styles.fileSize}>{formatFileSize(file.fileSize)}</span>
                </td>
                <td className={styles.td}>
                  <span className={styles.date}>{formatDate(file.uploadDate)}</span>
                </td>
                <td className={styles.td}>
                  <div className={styles.actions}>
                    {file.importConfigId && (
                      <button
                        className={styles.actionButton}
                        onClick={() => onViewImportConfig?.(file)}
                        title="查看导入配置"
                      >
                        📋
                      </button>
                    )}
                    <button
                      className={styles.actionButton}
                      onClick={() => console.log('查看文件:', file.fileName)}
                      title="查看文件"
                    >
                      👁️
                    </button>
                    <button
                      className={styles.actionButton}
                      onClick={() => console.log('编辑文件:', file.fileName)}
                      title="编辑文件"
                    >
                      ✏️
                    </button>
                    <button
                      className={classNames(styles.actionButton, styles.deleteButton)}
                      onClick={() => handleDeleteFile(file.id, file.fileName)}
                      title="删除文件"
                    >
                      🗑️
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* 翻页组件 */}
      <Pagination
        current={currentPage}
        total={files.length}
        pageSize={currentPageSize}
        pageSizeOptions={[10, 20, 50, 100]}
        showSizeChanger={true}
        showQuickJumper={true}
        showTotal={(total, range) => `显示 ${range[0]}-${range[1]} 条，共 ${total} 条数据`}
        onChange={handlePaginationChange}
        onShowSizeChange={handlePaginationChange}
      />
    </div>
  );
} 