import React, { useState } from 'react';
import classNames from 'classnames';
import FieldMappingTable from '../FieldMappingTable';
import AlertRulesConfig from '../AlertRulesConfig';
import styles from './index.module.less';
import { IFieldMapping, IAnnotationRect } from '../../types/template';

export interface IRightPanelProps {
  mappings: IFieldMapping[];
  onFieldClick: (fieldName: string) => void;
  onValueClick: (fieldName: string) => void;
  onDeleteField: (fieldName: string) => void;
  onDeleteValue: (fieldName: string) => void;
  activeTemplateId: string | null;
  annotations: IAnnotationRect[];
}

export default function RightPanel({
  mappings,
  onFieldClick,
  onValueClick,
  onDeleteField,
  onDeleteValue,
  activeTemplateId,
  annotations,
}: IRightPanelProps) {
  const [activeTab, setActiveTab] = useState<'mapping' | 'rules'>('mapping');

  return (
    <div className={styles.rightPanel}>
      <div className={styles.tabHeader}>
        <button
          className={classNames(styles.tabButton, {
            [styles.active]: activeTab === 'mapping',
          })}
          onClick={() => setActiveTab('mapping')}
        >
          字段映射
        </button>
        <button
          className={classNames(styles.tabButton, {
            [styles.active]: activeTab === 'rules',
          })}
          onClick={() => setActiveTab('rules')}
        >
          预警规则配置
        </button>
      </div>

      <div className={styles.tabContent}>
        {activeTab === 'mapping' && (
          <FieldMappingTable
            mappings={mappings}
            onFieldClick={onFieldClick}
            onValueClick={onValueClick}
            onDeleteField={onDeleteField}
            onDeleteValue={onDeleteValue}
          />
        )}
        {activeTab === 'rules' && (
          <AlertRulesConfig
            activeTemplateId={activeTemplateId}
            annotations={annotations}
          />
        )}
      </div>
    </div>
  );
} 