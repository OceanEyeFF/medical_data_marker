# 数据模型关系说明文档

## 概述

本文档描述了医疗数据标记工具系统中各个数据模型之间的关系，包括数据流向、关联方式和约束规则。这些模型使用Pydantic（Python）和TypeScript定义，确保前后端数据交换的一致性。

## 模型关系图

```mermaid
erDiagram
    %% 核心实体
    DirectoryInfo ||--o{ DicomSequence : "contains"
    DicomSequence ||--o{ DicomData : "contains"
    DicomData ||--o{ Marker : "has"
    DicomSequence }o--|| DirectoryInfo : "belongs_to"
    DicomData }o--|| DicomSequence : "belongs_to"

    %% 配置实体
    ConfigData ||--o{ MarkingTemplate : "contains"
    MarkingTemplate }o--|| ConfigData : "belongs_to"

    %% 主要属性
    DirectoryInfo {
        string directory_path PK
        string directory_name
        DirectoryStatus status
        int file_count
        int completed_count
        string modality
    }

    DicomSequence {
        string series_uid PK
        string series_description
        string modality
        int number_of_instances
        string study_uid FK
        string patient_uid FK
    }

    DicomData {
        string series_uid FK
        int instance_number
        dict metadata
        string patient_id
        string study_uid FK
    }

    Marker {
        string marker_id PK
        string patient_uid
        string image_path
        string series_uid FK
        int instance_number
        MarkerContent content
        MarkerType type
        MarkerStatus status
    }

    ConfigData {
        string root_directory
        string modality_directory
        list marking_templates
    }
```

## 数据流向

### 1. 目录扫描流程

```
DirectoryInfo (未开始)
    ↓
扫描目录结构
    ↓
DirectoryInfo (进行中)
    ↓
分析DICOM序列
    ↓
生成DicomSequence列表
    ↓
DirectoryInfo (已完成)
```

### 2. 图像查看流程

```
DirectoryInfo
    ↓
获取DicomSequence列表
    ↓
按series_uid分组
    ↓
在每个序列内按instance_number排序
    ↓
显示DicomData列表
```

### 3. 标注流程

```
DicomData (当前图像)
    ↓
检查已存在标注
    ↓
显示标注界面（基于MarkingTemplate）
    ↓
用户输入标注内容
    ↓
保存Marker
    ↓
更新DirectoryInfo.completed_count
```

## 模型详细说明

### 1. DirectoryInfo（目录信息模型）

**作用**：表示CT/UID目录结构中的每个子目录

**关联关系**：
- 一对多关联到DicomSequence（一个目录包含多个序列）

**关键字段**：
- `directory_path`: 目录的完整路径
- `status`: 处理状态（未开始/进行中/已完成）
- `progress_percentage`: 计算属性，表示完成百分比

**数据验证**：
- 文件数量不能为负数
- 完成数量不能超过文件数量

### 2. DicomSequence（DICOM序列模型）

**作用**：表示同一序列的所有DICOM图像

**关联关系**：
- 多对一关联到DirectoryInfo（一个目录包含多个序列）
- 一对多关联到DicomData（一个序列包含多个图像实例）
- 多对一关联到Marker（多个标注可以关联到同一序列）

**关键字段**：
- `series_uid`: 序列唯一标识符
- `number_of_instances`: 图像总数
- `images`: 按instance_number排序的图像列表

**数据验证**：
- 图像列表不能为空（创建时）
- images数组长度应等于number_of_instances

### 3. DicomData（DICOM数据模型）

**作用**：表示单个DICOM文件

**关联关系**：
- 多对一关联到DicomSequence（一个序列包含多个图像）
- 一对一关联到Marker（每个图像可以有多个标注）

**关键字段**：
- `series_uid`: 关联的序列UID
- `instance_number`: 图像在序列中的顺序
- `metadata`: DICOM元数据字典
- `image_data`: 像素数据（可选，用于前端渲染）

**数据验证**：
- instance_number必须为正数
- series_uid不能为空

### 4. Marker（标注模型）

**作用**：表示图像上的标注信息

**关联关系**：
- 多对一关联到DicomData（多个标注可以关联到同一图像）
- 多对一关联到ConfigData（通过marking_templates配置）

**关键字段**：
- `marker_id`: 标注唯一标识符
- `image_path`: 关联的图像路径
- `content`: 标注内容（支持文本和选择两种类型）
- `type`: 标注类型

**数据验证**：
- text_value不能为空（当type为TEXT时）
- selected_options不能为空（当type为SELECT时）

### 5. ConfigData（配置模型）

**作用**：存储系统全局配置

**关联关系**：
- 一对多关联到MarkingTemplate（一个配置包含多个标注模板）

**关键字段**：
- `root_directory`: 系统根目录
- `marking_templates`: 标注模板列表
- `interface_settings`: 界面设置

**数据验证**：
- root_directory必须为绝对路径
- save_interval在5-300秒之间

## 数据序列化格式

### JSON序列化示例

#### DirectoryInfo
```json
{
  "directory_path": "/data/CT/1.2.840.113619.2.55.3.604688127.456",
  "directory_name": "1.2.840.113619.2.55.3.604688127.456",
  "status": "in_progress",
  "type": "patient",
  "file_count": 150,
  "completed_count": 120,
  "modality": "CT",
  "progress_percentage": 80.0,
  "is_completed": false,
  "remaining_count": 30
}
```

#### DicomSequence
```json
{
  "series_uid": "1.2.840.113619.2.55.3.604688127.123",
  "series_description": "Chest CT Scan",
  "modality": "CT",
  "number_of_instances": 150,
  "images": [
    {
      "series_uid": "1.2.840.113619.2.55.3.604688127.123",
      "instance_number": 1,
      "metadata": { "PatientName": "Test^Patient" }
    }
  ]
}
```

#### Marker
```json
{
  "marker_id": "marker_20231121_001",
  "patient_uid": "1.2.840.113619.2.55.3.604688127.456",
  "image_path": "/data/CT/1.2.840.113619.2.55.3.604688127.456/image_001.dcm",
  "series_uid": "1.2.840.113619.2.55.3.604688127.123",
  "instance_number": 1,
  "content": {
    "text_value": "左肺上叶可见结节影"
  },
  "type": "text",
  "status": "completed"
}
```

## 数据验证规则

### 1. 路径验证
- 所有路径必须为绝对路径
- 路径中不能包含特殊字符：`< > : " | ? *`

### 2. 数值验证
- `file_count` >= 0
- `completed_count` >= 0 且 <= `file_count`
- `instance_number` >= 1
- `save_interval` 在 5-300 秒之间

### 3. 字符串验证
- UID格式：数字、点、短横线的组合
- 文件路径：符合操作系统规范
- 用户输入：最大长度限制

### 4. 时间戳验证
- ISO 8601格式
- `created_at` <= `updated_at`

## 性能优化建议

### 1. 数据加载优化
- 图像数据按需加载（设置`image_data`为可选）
- 使用分页加载大型序列
- 实现图像缓存机制

### 2. 数据存储优化
- 标注数据存储在JSON文件中
- 使用索引加速UID查询
- 定期清理过期数据

### 3. 网络传输优化
- 压缩大型元数据字典
- 使用增量更新减少传输量
- 实现数据缓存策略

## 扩展性考虑

### 1. 新增标注类型
- 在MarkerType枚举中添加新类型
- 扩展MarkerContent接口
- 更新前端UI组件

### 2. 支持新模态
- 在modality字段中添加新值
- 更新DICOM处理逻辑
- 调整UI显示规则

### 3. 数据迁移
- 版本化配置文件
- 数据迁移脚本
- 向下兼容性保证

## 常见问题

### Q1: 如何处理大型DICOM文件？
A: 设置`image_data`为可选，仅在需要渲染时加载。大型文件可以拆分或使用流式读取。

### Q2: 如何保证数据一致性？
A: 使用事务性操作，确保DirectoryInfo.count与实际标注数量同步。实现定期数据校验。

### Q3: 如何处理并发标注？
A: 实现乐观锁机制，使用`updated_at`字段检测冲突。为每个图像添加锁标识。

### Q4: 如何备份和恢复数据？
A: 标注数据以JSON格式存储，可直接复制目录。配置数据使用独立的配置文件。

## 参考资料

- [DICOM标准](https://www.dicomstandard.org/)
- [Pydantic文档](https://docs.pydantic.dev/)
- [TypeScript文档](https://www.typescriptlang.org/docs/)
- [软件架构设计文档](../Designs/SoftwareArchitectureDesign.md)
