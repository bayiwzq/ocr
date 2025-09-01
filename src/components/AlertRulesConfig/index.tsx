import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { IAnnotationRect, IAlertRule, IRuleGroup } from '../../types/template';
import { saveAlertRule, getAlertRuleByTemplateId } from '../../utils/ruleStorage';
import { generateUUID } from '../../utils/uuid';
import RuleGroup, { type IRuleGroupProps } from './RuleGroup';
import styles from './index.module.less';

export interface IAlertRulesConfigProps {
  activeTemplateId: string | null;
  annotations: IAnnotationRect[];
}

export default function AlertRulesConfig({
  activeTemplateId,
  annotations,
}: IAlertRulesConfigProps) {
  const [alertRule, setAlertRule] = useState<IAlertRule | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  // 获取所有标识为值的字段名称
  const valueFields = useMemo(() => {
    return annotations
      .filter(ann => ann.markType === 'value' && ann.relatedField)
      .map(ann => ann.relatedField!)
      .filter((field, index, arr) => arr.indexOf(field) === index); // 去重
  }, [annotations]);

  // 根据搜索条件过滤字段
  const filteredValueFields = useMemo(() => {
    if (!searchTerm.trim()) {
      return valueFields;
    }
    return valueFields.filter(field => 
      field.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [valueFields, searchTerm]);

  // 从缓存加载预警规则
  useEffect(() => {
    if (activeTemplateId) {
      const rule = getAlertRuleByTemplateId(activeTemplateId);
      setAlertRule(rule);
    } else {
      setAlertRule(null);
    }
  }, [activeTemplateId]);

  // 保存预警规则到缓存
  const saveRule = useCallback((updatedRule: IAlertRule) => {
    saveAlertRule(updatedRule);
    setAlertRule(updatedRule);
  }, []);

  // 添加新的规则组
  const handleAddRuleGroup = useCallback((fieldName: string) => {
    if (!activeTemplateId) return;

    // 创建一个默认条件
    const defaultCondition = {
      id: generateUUID(),
      operator: '包含' as const,
      value: '',
    };

    const newRuleGroup: IRuleGroup = {
      id: generateUUID(),
      fieldName,
      conditions: [defaultCondition],
    };

    const updatedRule: IAlertRule = alertRule
      ? {
          ...alertRule,
          ruleGroups: [...alertRule.ruleGroups, newRuleGroup],
        }
      : {
          id: generateUUID(),
          templateId: activeTemplateId,
          ruleGroups: [newRuleGroup],
        };

    saveRule(updatedRule);
  }, [activeTemplateId, alertRule, saveRule]);

  // 删除规则组
  const handleDeleteRuleGroup = useCallback((ruleGroupId: string) => {
    if (!alertRule) return;

    const updatedRule = {
      ...alertRule,
      ruleGroups: alertRule.ruleGroups.filter(group => group.id !== ruleGroupId),
    };

    saveRule(updatedRule);
  }, [alertRule, saveRule]);

  // 更新规则组
  const handleUpdateRuleGroup = useCallback((updatedRuleGroup: IRuleGroup) => {
    if (!alertRule) return;

    const updatedRule = {
      ...alertRule,
      ruleGroups: alertRule.ruleGroups.map(group =>
        group.id === updatedRuleGroup.id ? updatedRuleGroup : group
      ),
    };

    saveRule(updatedRule);
  }, [alertRule, saveRule]);

  if (!activeTemplateId) {
    return (
      <div className={styles.alertRulesConfig}>
        <div className={styles.emptyState}>
          <div className={styles.emptyIcon}>⚙️</div>
          <div className={styles.emptyText}>请先选择模板</div>
        </div>
      </div>
    );
  }

  if (valueFields.length === 0) {
    return (
      <div className={styles.alertRulesConfig}>
        <div className={styles.emptyState}>
          <div className={styles.emptyIcon}>📝</div>
          <div className={styles.emptyText}>暂无标识为值的数据</div>
          <div className={styles.emptyHint}>请先在图片上标注一些数据</div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.alertRulesConfig}>
      <div className={styles.header}>
        <div className={styles.searchContainer}>
          <input
            type="text"
            className={styles.searchInput}
            placeholder="搜索字段名称..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          <div className={styles.searchIcon}>🔍</div>
        </div>
      </div>

      <div className={styles.content}>
        {filteredValueFields.map(fieldName => {
          const fieldRuleGroups = alertRule?.ruleGroups.filter(
            group => group.fieldName === fieldName
          ) || [];
          const hasRuleGroup = fieldRuleGroups.length > 0;

          return (
            <div key={fieldName} className={styles.fieldSection}>
              <div className={styles.fieldHeader}>
                <span className={styles.fieldName}>{fieldName}</span>
                {!hasRuleGroup && (
                  <button
                    className={styles.addRuleButton}
                    onClick={() => handleAddRuleGroup(fieldName)}
                  >
                    添加规则
                  </button>
                )}
                {hasRuleGroup && (
                  <button
                    className={styles.addOrButton}
                    onClick={() => handleAddRuleGroup(fieldName)}
                  >
                    + 或(or)
                  </button>
                )}
              </div>

              {/* 渲染该字段的所有规则组 */}
              {alertRule?.ruleGroups
                .filter(group => group.fieldName === fieldName)
                .map((ruleGroup, index, filteredGroups) => (
                  <React.Fragment key={ruleGroup.id}>
                    <div className={styles.ruleGroupContainer}>
                      <RuleGroup
                        ruleGroup={ruleGroup}
                        onUpdate={handleUpdateRuleGroup}
                        onDelete={handleDeleteRuleGroup}
                        availableFields={valueFields}
                      />
                    </div>
                    {index < filteredGroups.length - 1 && (
                      <div className={styles.orSeparator}></div>
                    )}
                  </React.Fragment>
                ))}
            </div>
          );
        })}
      </div>
    </div>
  );
} 
