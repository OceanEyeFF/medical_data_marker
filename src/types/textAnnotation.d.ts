/**
 * 医疗数据标记工具 - 文本标注类型定义
 * 基于JSON Schema的动态表单标注系统
 * 支持病例级和图像级标注
 */

export {}

// =============================================================================
// JSON修复相关类型 (阶段5新增)
// =============================================================================

/**
 * 修复方法类型
 */
export type RepairMethod = 'jsonrepair' | 'backup' | 'regex' | 'reset' | 'none';

/**
 * 单次修复尝试的记录
 */
export interface RepairAttempt {
  /** 使用的修复方法 */
  method: RepairMethod;
  /** 是否成功 */
  success: boolean;
  /** 错误信息（如果失败） */
  error?: string;
  /** 尝试时间 */
  timestamp: Date;
  /** 修复的详细信息 */
  details?: string;
}

/**
 * 修复信息接口 - 用于前端显示JSON语法修复状态
 */
export interface RepairMeta {
  /** 是否进行了修复 */
  wasRepaired: boolean;

  /** 使用的修复方法 */
  method: RepairMethod;

  /** 所有修复尝试记录 */
  attempts: RepairAttempt[];

  /** 损坏文件保存路径（如果无法修复） */
  corruptedFilePath?: string;

  /** 用户可读的修复消息 */
  message: string;

  /** 修复时间戳 */
  timestamp: Date;
}

/**
 * 转换信息接口 - 用于前端显示格式转换状态
 */
export interface ConversionMeta {
  /** 是否进行了转换 */
  wasConverted: boolean;

  /** 原始格式类型 */
  originalFormat: 'standard' | 'minimal' | 'invalid';

  /** 缺失的字段列表 */
  missingFields: string[];

  /** 转换后填充的字段 */
  convertedFields: Array<{
    fieldName: string;
    isDefault: boolean;
    originalValue?: any;
    convertedValue: any;
  }>;

  /** 警告信息 */
  warnings: string[];

  /** 备份文件路径 */
  backupPath?: string;

  /** 转换时间戳 */
  timestamp: Date;

  /** 检测置信度 */
  confidence: number;
}

/**
 * 病例标注响应（包含元数据）
 */
export interface CaseAnnotationResponse {
  /** 标注数据 */
  annotation: PatientCaseAnnotation | null;

  /** 转换元数据（格式兼容性转换） */
  conversionMeta?: ConversionMeta;

  /** 修复元数据（JSON语法修复） */
  repairMeta?: RepairMeta;
}

// =============================================================================
// 病例级标注接口 (阶段3新增)
// =============================================================================

/**
 * 病例标注接口
 * 代表一个完整病例的标注信息
 */
export interface PatientCaseAnnotation {
  /** 病例唯一标识（第三级文件夹名） */
  id: string;

  /** 病例路径（相对于根目录） */
  path: string;

  /** 征象描述（自然语言） */
  findings: string;

  /** 诊断结论（自然语言） */
  diagnosis: string;

  /** 额外信息（标签数组） */
  extra_info: string[];

  /** 高价值图像（文件名数组） */
  high_value_images: string[];

  /** JSON Schema扩展数据 */
  content: Record<string, any>;

  /** 创建时间 */
  createdAt: Date;

  /** 更新时间 */
  updatedAt: Date;

  /** 标注医生 */
  annotatedBy: string;
}

/**
 * 病例信息接口
 * 用于病例导航和列表显示
 */
export interface CaseInfo {
  id: string;
  path: string;
  modality: string;
  imageCount: number;
  hasAnnotation: boolean;
  lastModified: Date;
  images: string[];
}

/**
 * 病例扫描选项
 */
export interface CaseScanOptions {
  /** 过滤条件 */
  filters?: {
    modality?: string;
    hasAnnotation?: boolean;
    dateFrom?: Date;
    dateTo?: Date;
  };
  /** 排序字段 */
  sortBy?: 'id' | 'modality' | 'imageCount' | 'lastModified';
  /** 排序方向 */
  sortOrder?: 'asc' | 'desc';
  /** 搜索关键词 */
  searchQuery?: string;
  /** 分页设置 */
  pagination?: {
    page: number;
    pageSize: number;
  };
  /** 是否启用缓存 */
  useCache?: boolean;
  /** 是否启用增量扫描 */
  incremental?: boolean;
  /** 进度回调 */
  onProgress?: (progress: number) => void;
}

/**
 * 病例扫描结果
 */
export interface CaseScanResult {
  cases: CaseInfo[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
  scanTime: number;
}

/**
 * 病例导航状态
 */
export interface CaseNavigationState {
  /** 病例列表 */
  cases: CaseInfo[];
  /** 当前选中病例 */
  selectedCaseId: string | null;
  /** 过滤条件 */
  filters: {
    modality: string | null;
    hasAnnotation: boolean | null;
    dateFrom: Date | null;
    dateTo: Date | null;
  };
  /** 排序设置 */
  sort: {
    field: 'id' | 'modality' | 'imageCount' | 'lastModified';
    order: 'asc' | 'desc';
  };
  /** 搜索关键词 */
  searchQuery: string;
  /** 分页设置 */
  pagination: {
    currentPage: number;
    pageSize: number;
    total: number;
  };
  /** 扫描状态 */
  scanning: boolean;
  /** 扫描进度 */
  scanProgress: number;
  /** 最后扫描时间 */
  lastScanTime: Date | null;
}

/**
 * 创建病例标注请求
 */
export interface CreateCaseAnnotationRequest {
  path: string;
  findings: string;
  diagnosis: string;
  extra_info?: string[];
  high_value_images?: string[];
  content?: Record<string, any>;
  annotatedBy?: string;
}

/**
 * 更新病例标注请求
 */
export interface UpdateCaseAnnotationRequest {
  findings?: string;
  diagnosis?: string;
  extra_info?: string[];
  high_value_images?: string[];
  content?: Record<string, any>;
}

/**
 * 病例标注查询参数
 */
export interface CaseAnnotationQueryParams {
  modality?: string;
  hasAnnotation?: boolean;
  dateRange?: { start: Date; end: Date };
  searchText?: string;
  limit?: number;
  offset?: number;
}

/**
 * 病例状态接口
 */
export interface CaseState {
  cases: CaseInfo[];
  selectedCasePath: string | null;
  currentCaseAnnotation: PatientCaseAnnotation | null;
  isLoading: boolean;
  error: string | null;
}

/**
 * 病例标注状态接口
 */
export interface CaseAnnotationState {
  annotations: PatientCaseAnnotation[];
  selectedAnnotationId: string | null;
  currentConfigId: string | null;
  isLoading: boolean;
  error: string | null;
}

// =============================================================================
// 核心标注接口 (图像级 - 保留)
// =============================================================================

/**
 * 文本标注基础接口
 * 代表一个基于JSON Schema的文本标注
 */
export interface TextAnnotation {
  /** 标注唯一标识符 */
  id: string;

  /** 关联的DICOM图像路径 */
  imagePath: string;

  /** 图像文件名 */
  imageFileName: string;

  /** 标注标题（简短描述） */
  title: string;

  /** 标注内容（JSON Schema生成的数据） */
  content: Record<string, any>;

  /** 使用的配置ID */
  configId: string;

  /** 标签分类 */
  tags: string[];

  /** 是否可见 */
  visible: boolean;

  /** 是否锁定（防误删） */
  locked: boolean;

  /** 创建时间 */
  createdAt: Date;

  /** 更新时间 */
  updatedAt: Date;

  /** 创建者 */
  createdBy: string;

  /** 标注状态 */
  status: 'active' | 'archived' | 'deleted';
}

/**
 * 标注配置接口
 * 定义标注表单的JSON Schema结构
 */
export interface AnnotationConfig {
  /** 配置唯一标识符 */
  id: string;

  /** 配置名称 */
  name: string;

  /** 配置描述 */
  description: string;

  /** JSON Schema定义 */
  schema: Record<string, any>;

  /** 配置版本 */
  version: string;

  /** 是否为默认配置 */
  isDefault: boolean;

  /** 是否启用 */
  enabled: boolean;

  /** 创建时间 */
  createdAt: Date;

  /** 更新时间 */
  updatedAt: Date;

  /** 创建者 */
  createdBy: string;

  /** 标签 */
  tags: string[];
}

/**
 * 标注预设接口
 * 预定义的标注模板
 */
export interface AnnotationPreset {
  /** 预设唯一标识符 */
  id: string;

  /** 预设名称 */
  name: string;

  /** 预设描述 */
  description: string;

  /** 关联的配置ID */
  configId: string;

  /** 预设数据（模板数据） */
  templateData: Record<string, any>;

  /** 是否为系统预设 */
  isSystem: boolean;

  /** 使用次数统计 */
  usageCount: number;

  /** 创建时间 */
  createdAt: Date;

  /** 最后使用时间 */
  lastUsedAt?: Date;

  /** 创建者 */
  createdBy: string;
}

// =============================================================================
// 数据传输对象（DTO）
// =============================================================================

/**
 * 创建标注请求
 */
export interface CreateAnnotationRequest {
  imagePath: string;
  title: string;
  content: Record<string, any>;
  configId: string;
  tags?: string[];
}

/**
 * 更新标注请求
 */
export interface UpdateAnnotationRequest {
  id: string;
  title?: string;
  content?: Record<string, any>;
  tags?: string[];
  visible?: boolean;
  locked?: boolean;
}

/**
 * 标注查询参数
 */
export interface AnnotationQueryParams {
  imagePath?: string;
  configId?: string;
  tags?: string[];
  status?: 'active' | 'archived' | 'deleted';
  searchText?: string;
  createdAfter?: Date;
  createdBefore?: Date;
  limit?: number;
  offset?: number;
}

/**
 * 标注查询结果
 */
export interface AnnotationQueryResult {
  annotations: TextAnnotation[];
  total: number;
  hasMore: boolean;
}

// =============================================================================
// 配置管理接口
// =============================================================================

/**
 * 创建配置请求
 */
export interface CreateConfigRequest {
  name: string;
  description: string;
  schema: Record<string, any>;
  isDefault?: boolean;
  tags?: string[];
}

/**
 * 更新配置请求
 */
export interface UpdateConfigRequest {
  id: string;
  name?: string;
  description?: string;
  schema?: Record<string, any>;
  enabled?: boolean;
  tags?: string[];
}

/**
 * 配置查询参数
 */
export interface ConfigQueryParams {
  enabled?: boolean;
  isDefault?: boolean;
  tags?: string[];
  searchText?: string;
  limit?: number;
  offset?: number;
}

// =============================================================================
// 预设管理接口
// =============================================================================

/**
 * 创建预设请求
 */
export interface CreatePresetRequest {
  name: string;
  description: string;
  configId: string;
  templateData: Record<string, any>;
}

/**
 * 更新预设请求
 */
export interface UpdatePresetRequest {
  id: string;
  name?: string;
  description?: string;
  templateData?: Record<string, any>;
}

/**
 * 应用预设请求
 */
export interface ApplyPresetRequest {
  presetId: string;
  imagePath: string;
  title: string;
  overrides?: Record<string, any>;
}

// =============================================================================
// 状态管理接口
// =============================================================================

/**
 * 标注状态
 */
export interface AnnotationState {
  annotations: TextAnnotation[];
  selectedAnnotationId: string | null;
  currentConfigId: string | null;
  isLoading: boolean;
  error: string | null;
}

/**
 * 配置状态
 */
export interface ConfigState {
  configs: AnnotationConfig[];
  selectedConfigId: string | null;
  currentConfig: AnnotationConfig | null;
  isLoading: boolean;
  error: string | null;
}

/**
 * 预设状态
 */
export interface PresetState {
  presets: AnnotationPreset[];
  selectedPresetId: string | null;
  isLoading: boolean;
  error: string | null;
}

// =============================================================================
// 事件和回调接口
// =============================================================================

/**
 * 标注事件类型
 */
export type AnnotationEventType =
  | 'created'
  | 'updated'
  | 'deleted'
  | 'selected'
  | 'visibility_changed'
  | 'locked_changed';

/**
 * 标注事件数据
 */
export interface AnnotationEvent {
  type: AnnotationEventType;
  annotation: TextAnnotation;
  timestamp: Date;
}

/**
 * 表单验证错误
 */
export interface FormValidationError {
  path: string;
  property: string;
  message: string;
  keyword?: string;
  params?: Record<string, any>;
}

/**
 * JSON Editor配置选项
 */
export interface JsonEditorOptions {
  /** 表单主题 */
  theme?: 'html' | 'bootstrap3' | 'bootstrap4' | 'bootstrap5' | 'tailwind' | 'spectre' | 'barebones';

  /** 图标库 */
  iconlib?: 'jqueryui' | 'fontawesome3' | 'fontawesome4' | 'fontawesome5' | 'openiconic' | 'spectre' | 'bootstrap';

  /** 显示错误时机 */
  show_errors?: 'interaction' | 'change' | 'always' | 'never';

  /** 禁用编辑JSON */
  disable_edit_json?: boolean;

  /** 禁用属性编辑 */
  disable_properties?: boolean;

  /** 禁用折叠 */
  disable_collapse?: boolean;

  /** 提示删除 */
  prompt_before_delete?: boolean;

  /** 使用默认值 */
  use_default_values?: boolean;

  /** 必填字段默认处理 */
  required_by_default?: boolean;

  /** 紧凑模式 */
  compact?: boolean;

  /** 隐藏标签 */
  display_required_only?: boolean;
}

// =============================================================================
// 工具类型
// =============================================================================

/**
 * 标注字段类型
 */
export type AnnotationFieldType =
  | 'string'
  | 'number'
  | 'integer'
  | 'boolean'
  | 'array'
  | 'object'
  | 'select'
  | 'multiselect'
  | 'date'
  | 'datetime'
  | 'time'
  | 'color'
  | 'url'
  | 'email'
  | 'textarea'
  | 'password';

/**
 * 标注工具配置
 */
export interface AnnotationToolConfig {
  /** 工具名称 */
  name: string;

  /** 工具类型 */
  type: AnnotationFieldType;

  /** 工具配置 */
  options?: Record<string, any>;

  /** 验证规则 */
  validation?: Record<string, any>;

  /** 默认值 */
  defaultValue?: any;

  /** 是否必填 */
  required?: boolean;

  /** 显示条件 */
  showIf?: Record<string, any>;
}

/**
 * 常用JSON Schema模板
 */
export interface SchemaTemplates {
  /** 基础文本字段 */
  basicText: Record<string, any>;

  /** 多行文本字段 */
  textarea: Record<string, any>;

  /** 数值字段 */
  number: Record<string, any>;

  /** 布尔选择 */
  boolean: Record<string, any>;

  /** 下拉选择 */
  select: Record<string, any>;

  /** 日期选择 */
  date: Record<string, any>;

  /** 对象容器 */
  object: Record<string, any>;

  /** 数组容器 */
  array: Record<string, any>;
}
