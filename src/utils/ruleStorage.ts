import { IAlertRule } from '../types/template';

const RULE_STORAGE_KEY = 'alert_rules';

export function saveAlertRule(rule: IAlertRule): void {
  try {
    const allRules = getAllAlertRules();
    const existingIndex = allRules.findIndex(r => r.id === rule.id);
    
    if (existingIndex >= 0) {
      allRules[existingIndex] = rule;
    } else {
      allRules.push(rule);
    }
    
    localStorage.setItem(RULE_STORAGE_KEY, JSON.stringify(allRules));
  } catch (error) {
    console.error('Failed to save alert rule:', error);
  }
}

export function getAllAlertRules(): IAlertRule[] {
  try {
    const rulesJson = localStorage.getItem(RULE_STORAGE_KEY);
    return rulesJson ? JSON.parse(rulesJson) : [];
  } catch (error) {
    console.error('Failed to get alert rules:', error);
    return [];
  }
}

export function getAlertRuleByTemplateId(templateId: string): IAlertRule | null {
  try {
    const allRules = getAllAlertRules();
    return allRules.find(rule => rule.templateId === templateId) || null;
  } catch (error) {
    console.error('Failed to get alert rule by template id:', error);
    return null;
  }
}

export function deleteAlertRule(ruleId: string): void {
  try {
    const allRules = getAllAlertRules();
    const filteredRules = allRules.filter(rule => rule.id !== ruleId);
    localStorage.setItem(RULE_STORAGE_KEY, JSON.stringify(filteredRules));
  } catch (error) {
    console.error('Failed to delete alert rule:', error);
  }
}

export function deleteAlertRuleByTemplateId(templateId: string): void {
  try {
    const allRules = getAllAlertRules();
    const filteredRules = allRules.filter(rule => rule.templateId !== templateId);
    localStorage.setItem(RULE_STORAGE_KEY, JSON.stringify(filteredRules));
  } catch (error) {
    console.error('Failed to delete alert rule by template id:', error);
  }
}

export function clearAllAlertRules(): void {
  try {
    localStorage.removeItem(RULE_STORAGE_KEY);
  } catch (error) {
    console.error('Failed to clear alert rules:', error);
  }
} 