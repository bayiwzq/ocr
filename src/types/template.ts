export interface ITemplate {
  id: string;
  name: string;
  imageUrl: string;
}

export interface IAnnotationPoint {
  x: number;
  y: number;
}

export interface IAnnotationRect {
  id: string;
  // 矩形标注的四个角点坐标
  topLeft?: IAnnotationPoint;
  topRight?: IAnnotationPoint;
  bottomRight?: IAnnotationPoint;
  bottomLeft?: IAnnotationPoint;
  // 多边形标注的所有点坐标
  points?: IAnnotationPoint[];
  // 标注形状类型：rectangle(矩形) 或 polygon(多边形)
  shapeType: 'rectangle' | 'polygon';
  fieldName?: string;
  relatedField?: string;
  relatedFieldId?: string; // 新增：关联字段ID，用于关联字段条件
  markType: 'field' | 'value';
}

export interface IAnnotationData {
  templateId: string;
  annotations: IAnnotationRect[];
}

export interface IFieldMapping {
  fieldName: string;
  valueName?: string;
  fieldRect?: IAnnotationRect;
  valueRect?: IAnnotationRect;
}

// 预警规则相关类型
export type ConditionOperator = '包含' | '不包含' | '等于' | '不等于' | '为空' | '不为空' | '固定值' | '只可为数字' | '只可为英文' | '长度';

export interface ICondition {
  id: string;
  operator: ConditionOperator;
  value: string;
  values?: string[]; // 新增：支持多个固定值
  relatedFieldId?: string; // 新增：关联字段ID，用于关联字段条件
}

export interface IRuleGroup {
  id: string;
  fieldName: string;
  conditions: ICondition[];
}

export interface IAlertRule {
  id: string;
  templateId: string;
  ruleGroups: IRuleGroup[];
} 