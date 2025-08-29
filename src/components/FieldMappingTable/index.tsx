import React from 'react';
import classNames from 'classnames';
import { IFieldMapping } from '../../types/template';
import styles from './index.module.less';

interface IFieldMappingTableProps {
  className?: string;
  style?: React.CSSProperties;
  mappings: IFieldMapping[];
  onFieldClick: (fieldName: string) => void;
  onValueClick: (fieldName: string) => void;
  onDeleteField: (fieldName: string) => void; // 删除字段（包含映射值）
  onDeleteValue: (fieldName: string) => void; // 仅删除映射值
}

export default function FieldMappingTable({
  className,
  style,
  mappings,
  onFieldClick,
  onValueClick,
  onDeleteField,
  onDeleteValue,
}: IFieldMappingTableProps) {
  const handleFieldDelete = (e: React.MouseEvent, fieldName: string) => {
    e.stopPropagation();
    if (window.confirm('此操作将删除标识字段标识框和其映射值的标识框，是否确认删除？')) {
      onDeleteField(fieldName);
    }
  };

  const handleValueDelete = (e: React.MouseEvent, fieldName: string) => {
    e.stopPropagation();
    if (window.confirm('此操作将删除映射值的标识框，是否确认删除？')) {
      onDeleteValue(fieldName);
    }
  };

  return (
    <div className={classNames(styles.fieldMappingTable, className)} style={style}>
      <div className={styles.tableContainer}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th className={styles.th}>标识字段</th>
              <th className={styles.th}>映射值</th>
            </tr>
          </thead>
          <tbody>
            {mappings.length === 0 ? (
              <tr>
                <td colSpan={2} className={styles.emptyCell}>
                  暂无标注数据
                </td>
              </tr>
            ) : (
              mappings.map((mapping) => (
                <tr key={mapping.fieldName} className={styles.row}>
                  <td 
                    className={classNames(styles.td, styles.fieldCell)}
                    onClick={() => onFieldClick(mapping.fieldName)}
                  >
                    <div className={styles.cellContent}>
                      <span className={styles.fieldName}>{mapping.fieldName}</span>
                      <button
                        className={classNames(styles.deleteButton, styles.fieldDeleteButton)}
                        onClick={(e) => handleFieldDelete(e, mapping.fieldName)}
                        title="删除此字段及其映射值"
                      >
                        <span className={styles.deleteIcon}>🗑️</span>
                      </button>
                    </div>
                  </td>
                  <td 
                    className={classNames(styles.td, styles.valueCell)}
                    onClick={() => onValueClick(mapping.fieldName)}
                  >
                    <div className={styles.cellContent}>
                      {mapping.valueName ? (
                        <>
                          <span className={styles.valueName}>{mapping.valueName}</span>
                          <button
                            className={classNames(styles.deleteButton, styles.valueDeleteButton)}
                            onClick={(e) => handleValueDelete(e, mapping.fieldName)}
                            title="删除此映射值"
                          >
                            <span className={styles.deleteIcon}>🗑️</span>
                          </button>
                        </>
                      ) : (
                        <span className={styles.emptyValue}>未设置</span>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
} 