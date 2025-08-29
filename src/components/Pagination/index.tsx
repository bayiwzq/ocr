import React from 'react';
import classNames from 'classnames';
import styles from './index.module.less';

export interface IPaginationProps {
  current: number;
  total: number;
  pageSize: number;
  pageSizeOptions?: number[];
  showSizeChanger?: boolean;
  showQuickJumper?: boolean;
  showTotal?: (total: number, range: [number, number]) => React.ReactNode;
  onChange?: (page: number, pageSize: number) => void;
  onShowSizeChange?: (current: number, size: number) => void;
  disabled?: boolean;
}

export default function Pagination({
  current = 1,
  total = 0,
  pageSize = 10,
  pageSizeOptions = [10, 20, 50, 100],
  showSizeChanger = true,
  showQuickJumper = true,
  showTotal,
  onChange,
  onShowSizeChange,
  disabled = false,
}: IPaginationProps) {
  // 计算总页数
  const totalPages = Math.ceil(total / pageSize);
  
  // 计算当前显示的数据范围
  const startIndex = (current - 1) * pageSize + 1;
  const endIndex = Math.min(current * pageSize, total);
  
  // 处理页码变化
  const handlePageChange = (page: number) => {
    if (disabled || page < 1 || page > totalPages || page === current) {
      return;
    }
    onChange?.(page, pageSize);
  };

  // 处理每页条数变化
  const handlePageSizeChange = (newPageSize: number) => {
    if (disabled || newPageSize === pageSize) {
      return;
    }
    const newPage = Math.min(current, Math.ceil(total / newPageSize));
    onShowSizeChange?.(newPage, newPageSize);
    onChange?.(newPage, newPageSize);
  };

  // 处理快速跳转
  const handleQuickJump = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      const target = e.target as HTMLInputElement;
      const page = parseInt(target.value);
      if (!isNaN(page) && page >= 1 && page <= totalPages) {
        handlePageChange(page);
        target.value = '';
      }
    }
  };

  // 生成页码按钮
  const generatePageItems = (): React.ReactNode[] => {
    const items: React.ReactNode[] = [];
    const maxVisible = 7; // 最多显示7个页码按钮
    
    if (totalPages <= maxVisible) {
      // 如果总页数较少，显示所有页码
      for (let i = 1; i <= totalPages; i++) {
        items.push(
          <button
            key={i}
            className={classNames(styles.pageItem, {
              [styles.active]: i === current,
            })}
            onClick={() => handlePageChange(i)}
            disabled={disabled}
          >
            {i}
          </button>
        );
      }
    } else {
      // 复杂的页码显示逻辑
      items.push(
        <button
          key={1}
          className={classNames(styles.pageItem, {
            [styles.active]: 1 === current,
          })}
          onClick={() => handlePageChange(1)}
          disabled={disabled}
        >
          1
        </button>
      );

      if (current > 4) {
        items.push(
          <span key="ellipsis1" className={styles.ellipsis}>
            ...
          </span>
        );
      }

      const start = Math.max(2, current - 1);
      const end = Math.min(totalPages - 1, current + 1);

      for (let i = start; i <= end; i++) {
        items.push(
          <button
            key={i}
            className={classNames(styles.pageItem, {
              [styles.active]: i === current,
            })}
            onClick={() => handlePageChange(i)}
            disabled={disabled}
          >
            {i}
          </button>
        );
      }

      if (current < totalPages - 3) {
        items.push(
          <span key="ellipsis2" className={styles.ellipsis}>
            ...
          </span>
        );
      }

      if (totalPages > 1) {
        items.push(
          <button
            key={totalPages}
            className={classNames(styles.pageItem, {
              [styles.active]: totalPages === current,
            })}
            onClick={() => handlePageChange(totalPages)}
            disabled={disabled}
          >
            {totalPages}
          </button>
        );
      }
    }

    return items;
  };

  if (total === 0) {
    return null;
  }

  return (
    <div className={classNames(styles.pagination, { [styles.disabled]: disabled })}>
      {/* 总数显示 */}
      {showTotal && (
        <div className={styles.total}>
          {showTotal(total, [startIndex, endIndex])}
        </div>
      )}

      {/* 每页条数选择器 */}
      {showSizeChanger && (
        <div className={styles.sizeChanger}>
          <span className={styles.label}>每页</span>
          <select
            className={styles.sizeSelect}
            value={pageSize}
            onChange={(e) => handlePageSizeChange(Number(e.target.value))}
            disabled={disabled}
          >
            {pageSizeOptions.map(size => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
          <span className={styles.label}>条</span>
        </div>
      )}

      {/* 页码控制 */}
      <div className={styles.pageControls}>
        {/* 上一页 */}
        <button
          className={classNames(styles.pageItem, styles.prevNext)}
          onClick={() => handlePageChange(current - 1)}
          disabled={disabled || current <= 1}
          title="上一页"
        >
          ‹
        </button>

        {/* 页码列表 */}
        {generatePageItems()}

        {/* 下一页 */}
        <button
          className={classNames(styles.pageItem, styles.prevNext)}
          onClick={() => handlePageChange(current + 1)}
          disabled={disabled || current >= totalPages}
          title="下一页"
        >
          ›
        </button>
      </div>

      {/* 快速跳转 */}
      {showQuickJumper && totalPages > 1 && (
        <div className={styles.quickJumper}>
          <span className={styles.label}>跳至</span>
          <input
            type="number"
            className={styles.jumpInput}
            placeholder="页码"
            min={1}
            max={totalPages}
            onKeyDown={handleQuickJump}
            disabled={disabled}
          />
          <span className={styles.label}>页</span>
        </div>
      )}
    </div>
  );
} 