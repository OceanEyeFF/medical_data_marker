# annotation.json 字段规范说明

## 📋 概述

本文档详细说明了医疗数据标记工具中 `annotation.json` 文件的完整字段结构、数据类型、验证规则和实际输出格式。文档基于代码实际分析，确保与系统实现完全一致。

**文件位置**: `{病例路径}/annotation.json`
**版本**: v1.0.2
**最后更新**: 2025-12-17

---

## 🗂️ 完整字段清单

| 字段名 | 数据类型 | 必填 | 默认值 | 说明 | 代码位置 |
|--------|----------|------|--------|------|----------|
| **id** | `string` | ✅ | 从路径提取 | 病例唯一标识（第三级文件夹名） | `textAnnotation.d.ts:19`<br>`CaseAnnotationForm.ts |
| **pathx:148`** | `string` | ✅ | 必填 | 病例文件夹的绝对路径 | `textAnnotation.d.ts:22`<br>`CaseAnnotationForm.tsx:149` |
| **findings** | `string` | ✅ | `""` | 征象描述（自然语言文本） | `textAnnotation.d.ts:25`<br>`CaseAnnotationForm.tsx:150`<br>`validateForm.ts:98` |
| **diagnosis** | `string` | ✅ | `""` | 诊断结论（自然语言文本） | `textAnnotation.d.ts:28`<br>`CaseAnnotationForm.tsx:151`<br>`validateForm.ts:102` |
| **extra_info** | `string[]` | ❌ | `[]` | 额外信息标签数组 | `textAnnotation.d.ts:31`<br>`CaseAnnotationForm.tsx:152` |
| **high_value_images** | `string[]` | ❌ | `[]` | 高价值图像文件名数组 | `textAnnotation.d.ts:34`<br>`CaseAnnotationForm.tsx:153` |
| **content** | `Record<string, any>` | ❌ | `{}` | JSON Schema扩展数据（动态字段） | `textAnnotation.d.ts:37`<br>`CaseAnnotationForm.tsx:154`<br>`ContentExtension.tsx:28` |
| **createdAt** | `Date` | ✅ | `new Date()` | 标注创建时间（ISO字符串） | `textAnnotation.d.ts:40`<br>`CaseAnnotationForm.tsx:155`<br>`caseAnnotationService.ts:53` |
| **updatedAt** | `Date` | ✅ | `new Date()` | 标注更新时间（ISO字符串） | `textAnnotation.d.ts:43`<br>`CaseAnnotationForm.tsx:156`<br>`caseAnnotationService.ts:54` |
| **annotatedBy** | `string` | ✅ | `"current_user"` | 标注医生/用户标识 | `textAnnotation.d.ts:46`<br>`CaseAnnotationForm.tsx:157`<br>`caseAnnotationService.ts:55` |

---

## 📝 字段详细说明

### 1. id - 病例标识

```typescript
// 生成方式：从病例路径提取文件夹名
const caseId = path.basename(casePath);
// 或从路径分割
const caseId = casePath.split('/').pop() || '';
```

- **规则**: 自动从文件夹路径提取，不能包含路径分隔符
- **示例**: `"1.124.12321.2313"`
- **类型**: `string`
- **必填**: ✅

### 2. path - 病例路径

```typescript
// 存储绝对路径
path: casePath  // 例如："/home/oceaneye/gitee/medical_data_marker/ExampleDatas/CR/1.124.12321.2313"
```

- **规则**: 完整的文件系统绝对路径
- **用途**: 用于读取和保存 annotation.json 文件
- **类型**: `string`
- **必填**: ✅

### 3. findings - 征象描述

```typescript
// 验证规则：不能为空，最少10个字符
if (!findings.trim()) {
  errors.push({ path: 'findings', property: 'findings', message: '征象描述不能为空' });
}
if (annotation.findings.length < 10) {
  throw new Error('征象描述至少10个字符');
}
```

- **规则**: 必填，≥10字符，自然语言描述
- **示例**: `"左肺上叶可见结节影，边界清楚，大小约1.2cm×1.0cm"`
- **类型**: `string`
- **必填**: ✅
- **验证**: 非空，最小长度10字符

### 4. diagnosis - 诊断结论

```typescript
// 验证规则：不能为空，最少10个字符
if (!diagnosis.trim()) {
  errors.push({ path: 'diagnosis', property: 'diagnosis', message: '诊断结论不能为空' });
}
if (annotation.diagnosis.length < 10) {
  throw new Error('诊断结论至少10个字符');
}
```

- **规则**: 必填，≥10字符，自然语言诊断
- **示例**: `"左肺上叶良性结节，建议定期复查"`
- **类型**: `string`
- **必填**: ✅
- **验证**: 非空，最小长度10字符

### 5. extra_info - 额外信息标签

```typescript
// 数据类型：字符串数组
extra_info: string[]  // 例如：["标签1", "标签2", "标签3"]
```

- **规则**: 可选，标签数组，用于分类和检索
- **示例**: `["肺部", "结节", "随访"]`
- **类型**: `string[]`
- **必填**: ❌
- **默认**: `[]`

### 6. high_value_images - 高价值图像

```typescript
// 数据类型：文件名数组（不是完整路径）
high_value_images: string[]  // 例如：["image1.dcm", "image2.dcm"]
```

- **规则**: 可选，文件名数组（非路径），来自当前病例的 DICOM 文件
- **示例**: `["000001.dcm", "000015.dcm", "000030.dcm"]`
- **类型**: `string[]`
- **必填**: ❌
- **默认**: `[]`

### 7. content - JSON 扩展数据

```typescript
// 动态结构：由 JSON Schema 定义
content: Record<string, any>  // 例如：{ "field1": "value1", "field2": { "nested": "value" } }
```

- **规则**: 可选，动态结构，基于 `currentConfig.schema` 生成
- **隐藏状态**: 当前 `hideJsonExtension = true`，此字段通常为空对象 `{}`
- **触发条件**: 仅在选择了配置且配置包含 schema 时使用
- **组件**: `ContentExtension` → `JsonEditorWrapper`（基于 `@json-editor/json-editor`）
- **类型**: `Record<string, any>`
- **必填**: ❌
- **默认**: `{}`

### 8. createdAt - 创建时间

```typescript
// 自动生成时间戳
createdAt: new Date()  // 存储为 ISO 字符串，如 "2025-12-17T07:55:40.062Z"
```

- **规则**: 自动生成，创建时记录，更新时保持不变
- **格式**: ISO 8601 字符串
- **示例**: `"2025-12-17T07:55:40.062Z"`
- **类型**: `Date`
- **必填**: ✅

### 9. updatedAt - 更新时间

```typescript
// 每次保存时更新
updatedAt: new Date()  // 存储为 ISO 字符串
```

- **规则**: 每次保存标注时更新为当前时间
- **格式**: ISO 8601 字符串
- **示例**: `"2025-12-17T07:55:40.062Z"`
- **类型**: `Date`
- **必填**: ✅

### 10. annotatedBy - 标注者

```typescript
// 当前硬编码为固定值
annotatedBy: 'current_user'  // TODO: 从用户会话获取
```

- **规则**: 必填，当前硬编码，未来应从用户会话获取
- **示例**: `"current_user"`
- **类型**: `string`
- **必填**: ✅

---

## 💾 实际 JSON 示例

### 空标注（新病例）

```json
{
  "id": "1.124.12321.2313",
  "path": "/home/oceaneye/gitee/medical_data_marker/ExampleDatas/CR/1.124.12321.2313",
  "findings": "",
  "diagnosis": "",
  "extra_info": [],
  "high_value_images": [],
  "content": {},
  "createdAt": "2025-12-17T07:55:40.062Z",
  "updatedAt": "2025-12-17T07:55:40.062Z",
  "annotatedBy": "current_user"
}
```

### 完整标注（已填写）

```json
{
  "id": "1.124.12321.2313",
  "path": "/home/oceaneye/gitee/medical_data_marker/ExampleDatas/CR/1.124.12321.2313",
  "findings": "左肺上叶可见结节影，边界清楚，大小约1.2cm×1.0cm",
  "diagnosis": "左肺上叶良性结节，建议定期复查",
  "extra_info": ["肺部", "结节", "随访"],
  "high_value_images": ["000001.dcm", "000015.dcm", "000030.dcm"],
  "content": {},
  "createdAt": "2025-12-17T07:55:40.062Z",
  "updatedAt": "2025-12-17T08:30:15.123Z",
  "annotatedBy": "current_user"
}
```

### 带 JSON 扩展字段的标注（未来）

```json
{
  "id": "1.124.12321.2313",
  "path": "/home/oceaneye/gitee/medical_data_marker/ExampleDatas/CR/1.124.12321.2313",
  "findings": "左肺上叶可见结节影，边界清楚，大小约1.2cm×1.0cm",
  "diagnosis": "左肺上叶良性结节，建议定期复查",
  "extra_info": ["肺部", "结节", "随访"],
  "high_value_images": ["000001.dcm", "000015.dcm", "000030.dcm"],
  "content": {
    "severity": "mild",
    "location": "left_upper_lobe",
    "size": {
      "width": 1.2,
      "height": 1.0,
      "unit": "cm"
    },
    "characteristics": ["well_circumscribed", "homogeneous"],
    "follow_up_required": true
  },
  "createdAt": "2025-12-17T07:55:40.062Z",
  "updatedAt": "2025-12-17T08:30:15.123Z",
  "annotatedBy": "current_user"
}
```

---

## 🔧 JSON 模块相关说明

### 组件层级

```
CaseAnnotationForm
  └── ContentExtension (已隐藏)
      └── JsonEditorWrapper (基于 @json-editor/json-editor)
          └── JSONEditor (核心编辑器)
```

### 功能状态

- **当前状态**: `hideJsonExtension = true` (已隐藏)
- **隐藏原因**: 简化界面，聚焦核心功能（Findings/Diagnosis/ExtraInfo/HighValuePictures）
- **恢复方法**: 将 `CaseAnnotationForm.tsx:58` 中的 `hideJsonExtension` 设为 `false`

### 触发条件

- **显示条件**: `currentConfig?.schema` 存在
- **数据绑定**: `content` 字段与 JSON 编辑器双向绑定
- **验证集成**: 支持 JSON Schema 验证和错误提示

### JSON Editor 配置

```typescript
// JsonEditorWrapper.tsx:88-111
const defaultOptions: JSONEditorOptions = {
  theme: 'tailwind',              // 使用 Tailwind CSS 主题
  iconlib: 'fontawesome5',        // 使用 FontAwesome5 图标
  show_errors: 'interaction',     // 交互时显示错误
  disable_edit_json: true,        // 禁用 JSON 编辑
  disable_properties: false,      // 允许属性编辑
  disable_collapse: false,        // 允许折叠
  prompt_before_delete: true,     // 删除前提示
  use_default_values: true,       // 使用默认值
  required_by_default: false,     // 默认不设为必填
  compact: false,                 // 非紧凑模式
  display_required_only: false,   // 显示所有字段
  language: 'zh',                 // 中文界面
};
```

### ContentExtension 组件结构

```typescript
// ContentExtension.tsx:18-34
const ContentExtension: React.FC<ContentExtensionProps> = ({
  schema,
  value,
  onChange,
  onValidationError,
  readonly = false,
  collapsed = true
}) => {
  // 判断是否有扩展字段配置
  const hasExtendedFields = schema && schema.properties && Object.keys(schema.properties).length > 0;

  if (!hasExtendedFields) {
    return null; // 无扩展字段时不显示
  }

  return (
    <div className="content-extension-section mb-4">
      <details open={!collapsed}>
        <summary className="text-sm font-medium text-gray-700 cursor-pointer mb-2">
          扩展字段 (可选)
          <span className="ml-2 text-xs text-gray-500">
            点击展开/折叠
          </span>
        </summary>

        <div className="mt-2 p-3 border border-gray-200 rounded-md bg-gray-50">
          <JsonEditorWrapper
            schema={schema}
            value={value}
            options={/* 默认配置 */}
            onChange={onChange}
            onValidationError={onValidationError}
            disabled={readonly}
          />
        </div>
      </details>
    </div>
  );
};
```

---

## 🔄 保存流程

### 1. 验证阶段

**文件**: `CaseAnnotationForm.tsx:95-109`

```typescript
const validateForm = useCallback(() => {
  const errors: FormValidationError[] = [];

  if (!findings.trim()) {
    errors.push({ path: 'findings', property: 'findings', message: '征象描述不能为空' });
  }

  if (!diagnosis.trim()) {
    errors.push({ path: 'diagnosis', property: 'diagnosis', message: '诊断结论不能为空' });
  }

  setValidationErrors(errors);
  setIsValid(errors.length === 0);
  return errors.length === 0;
}, [findings, diagnosis]);
```

**验证规则**:
- `findings` 和 `diagnosis` 不能为空
- 长度 ≥ 10 字符
- 验证失败时阻止保存

### 2. 构建对象

**文件**: `CaseAnnotationForm.tsx:147-158`

```typescript
const annotationData: PatientCaseAnnotation = {
  id: casePath.split('/').pop() || '',
  path: casePath,
  findings,
  diagnosis,
  extra_info: extraInfo,
  high_value_images: highValueImages,
  content,
  createdAt: currentCaseAnnotation?.createdAt || new Date(),
  updatedAt: new Date(),
  annotatedBy: 'current_user',
};
```

**关键点**:
- `id`: 从路径自动提取
- `createdAt`: 首次创建时生成，后续保持不变
- `updatedAt`: 每次保存更新为当前时间
- `annotatedBy`: 当前硬编码，未来应从用户会话获取

### 3. 保存操作

**文件**: `caseAnnotationService.ts:413-434`

```typescript
private async saveAnnotationToFile(
  casePath: string,
  annotation: PatientCaseAnnotation
): Promise<void> {
  try {
    const annotationFilePath = path.join(casePath, 'annotation.json');
    const tempFilePath = annotationFilePath + '.tmp';

    // 写入临时文件
    await fs.writeFile(
      tempFilePath,
      JSON.stringify(annotation, null, 2),
      'utf-8'
    );

    // 原子性重命名
    await fs.rename(tempFilePath, annotationFilePath);
  } catch (error) {
    console.error('保存标注文件失败:', error);
    throw error;
  }
}
```

**特点**:
- **原子操作**: 先写临时文件，再重命名，避免数据损坏
- **格式化**: JSON 使用 2 空格缩进
- **编码**: UTF-8
- **错误处理**: 保存失败时抛出异常

### 4. 完整流程图

```
用户点击保存
     ↓
验证表单 (validateForm)
     ↓
验证通过？
     ↓ 否
显示错误信息
     ↓ 是
构建标注对象 (PatientCaseAnnotation)
     ↓
调用 saveCaseAnnotation
     ↓
CaseAnnotationService.saveCaseAnnotation
     ↓
保存到临时文件 (.tmp)
     ↓
原子性重命名 (rename)
     ↓
更新缓存
     ↓
触发 onSave 回调
     ↓
更新 UI 状态 (isDirty = false)
```

---

## ✅ 验证规则总结

| 字段 | 必填 | 最小长度 | 类型约束 | 自定义验证 |
|------|------|----------|----------|-----------|
| id | ✅ | - | string | 自动生成 |
| path | ✅ | - | string | 绝对路径 |
| findings | ✅ | 10 | string | 不能为空 |
| diagnosis | ✅ | 10 | string | 不能为空 |
| extra_info | ❌ | - | string[] | 可选 |
| high_value_images | ❌ | - | string[] | 可选 |
| content | ❌ | - | object | 可选 |
| createdAt | ✅ | - | Date | 自动生成 |
| updatedAt | ✅ | - | Date | 每次保存更新 |
| annotatedBy | ✅ | - | string | 硬编码 |

---

## 📊 相关文件索引

### 类型定义
- `src/types/textAnnotation.d.ts` - 完整类型定义

### 前端组件
- `src/renderer/components/CaseAnnotationForm.tsx` - 主表单组件
- `src/renderer/components/ContentExtension.tsx` - JSON 扩展字段组件
- `src/renderer/components/JsonEditorWrapper.tsx` - JSON 编辑器包装组件

### 后端服务
- `src/main/services/caseAnnotationService.ts` - 病例标注服务

### 状态管理
- `src/renderer/stores/caseStore.ts` - 病例状态管理

---

## 🔍 代码定位索引

### 核心字段定义
- **接口定义**: `src/types/textAnnotation.d.ts:17-47`
- **创建逻辑**: `src/renderer/components/CaseAnnotationForm.tsx:147-158`
- **保存逻辑**: `src/main/services/caseAnnotationService.ts:45-56`

### 验证逻辑
- **前端验证**: `src/renderer/components/CaseAnnotationForm.tsx:95-109`
- **后端验证**: `src/main/services/caseAnnotationService.ts:757-797`

### JSON 模块
- **隐藏开关**: `src/renderer/components/CaseAnnotationForm.tsx:58`
- **显示条件**: `src/renderer/components/CaseAnnotationForm.tsx:393-402`
- **编辑器配置**: `src/renderer/components/JsonEditorWrapper.tsx:88-111`

---

## 📌 重要注意事项

### 1. JSON 扩展字段状态

- **当前状态**: 隐藏 (`hideJsonExtension = true`)
- **影响**: `content` 字段始终为空对象 `{}`
- **恢复方法**: 将 `CaseAnnotationForm.tsx:58` 中的 `hideJsonExtension` 设为 `false`

### 2. 时间字段格式

- **存储格式**: ISO 8601 字符串
- **示例**: `"2025-12-17T07:55:40.062Z"`
- **解析**: `new Date(annotation.createdAt)` 转换为 Date 对象

### 3. 路径处理

- **id 生成**: 使用 `path.basename()` 或 `split('/').pop()`
- **path 存储**: 完整绝对路径
- **文件位置**: `{path}/annotation.json`

### 4. 标注者字段

- **当前实现**: 硬编码为 `"current_user"`
- **未来改进**: 应从用户会话获取实际用户信息
- **TODO 位置**: `CaseAnnotationForm.tsx:157`

---

## 📚 相关文档

- [JSON Schema 规范](https://json-schema.org/)
- [@json-editor/json-editor 文档](https://github.com/jdorn/json-editor)
- [ISO 8601 日期格式](https://en.wikipedia.org/wiki/ISO_8601)

---

**文档版本**: v1.0.2
**维护者**: 医疗数据标记工具开发团队
**最后更新**: 2025-12-17
