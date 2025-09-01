import React, { useState, useMemo } from 'react';
import classNames from 'classnames';
import { IWorkspace } from '../../types/workspace';
import styles from './index.module.less';

interface IWorkspaceListProps {
  workspaces: IWorkspace[];
  selectedWorkspaceId: string | null;
  onAddWorkspace: () => void;
  onDeleteWorkspace: (workspaceId: string) => void;
  onSelectWorkspace: (workspaceId: string) => void;
}

export default function WorkspaceList({
  workspaces,
  selectedWorkspaceId,
  onAddWorkspace,
  onDeleteWorkspace,
  onSelectWorkspace,
}: IWorkspaceListProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [hoveredWorkspaceId, setHoveredWorkspaceId] = useState<string | null>(null);

  // 根据搜索条件过滤工作空间
  const filteredWorkspaces = useMemo(() => {
    if (!searchTerm.trim()) {
      return workspaces;
    }
    return workspaces.filter(workspace =>
      workspace.name.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [workspaces, searchTerm]);

  // 处理删除工作空间
  const handleDeleteWorkspace = (e: React.MouseEvent, workspaceId: string) => {
    e.stopPropagation();
    onDeleteWorkspace(workspaceId);
  };

  // 格式化创建时间
  const formatDate = (dateString: string): string => {
    const date = new Date(dateString);
    return date.toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
  };

  return (
    <div className={styles.workspaceList}>
      {/* 头部 */}
      <div className={styles.header}>
        <h2 className={styles.title}>工作空间</h2>
        <button className={styles.addButton} onClick={onAddWorkspace} title="新增工作空间">
          新增
        </button>
      </div>

      {/* 搜索框 */}
      <div className={styles.searchContainer}>
        <input
          type="text"
          className={styles.searchInput}
          placeholder="搜索工作空间名称..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
        <div className={styles.searchIcon}>🔍</div>
      </div>

      {/* 工作空间列表 */}
      <div className={styles.listContainer}>
        {filteredWorkspaces.length === 0 ? (
          <div className={styles.emptyState}>
            {searchTerm ? (
              <>
                <div className={styles.emptyIcon}>🔍</div>
                <div className={styles.emptyText}>没有找到匹配的工作空间</div>
                <div className={styles.emptyHint}>请尝试其他搜索词</div>
              </>
            ) : (
              <>
                <div className={styles.emptyIcon}>📁</div>
                <div className={styles.emptyText}>暂无工作空间</div>
                <div className={styles.emptyHint}>点击右上角"新增"按钮创建第一个工作空间</div>
              </>
            )}
          </div>
        ) : (
          <div className={styles.workspaceItems}>
            {filteredWorkspaces.map((workspace) => (
              <div
                key={workspace.id}
                className={classNames(styles.workspaceItem, {
                  [styles.selected]: selectedWorkspaceId === workspace.id,
                })}
                onMouseEnter={() => setHoveredWorkspaceId(workspace.id)}
                onMouseLeave={() => setHoveredWorkspaceId(null)}
                onClick={() => onSelectWorkspace(workspace.id)}
              >
                <div className={styles.workspaceInfo}>
                  <div className={styles.workspaceName}>{workspace.name}</div>
                  <div className={styles.workspaceDate}>
                    创建于 {formatDate(workspace.createdAt)}
                  </div>
                </div>
                
                {hoveredWorkspaceId === workspace.id && (
                  <button
                    className={styles.deleteButton}
                    onClick={(e) => handleDeleteWorkspace(e, workspace.id)}
                    title="删除工作空间"
                  >
                    删除
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
} 