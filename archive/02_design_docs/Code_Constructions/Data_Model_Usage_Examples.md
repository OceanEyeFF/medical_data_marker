# 数据模型使用示例

## 概述

本文档提供了医疗数据标记工具中数据模型的实际使用示例，展示了如何在Python后端和TypeScript前端中使用这些模型进行数据操作。

## Python后端使用示例

### 1. 创建DICOM数据模型实例

```python
from datetime import datetime
from models import DicomData, Marker, DirectoryInfo, DicomSequence, ConfigData

# 创建DICOM数据实例
dicom = DicomData(
    metadata={
        "PatientName": "Test^Patient",
        "PatientID": "123456",
        "StudyDate": "20231121",
        "Modality": "CT",
        "SeriesDescription": "Chest CT"
    },
    series_uid="1.2.840.113619.2.55.3.604688127.123",
    instance_number=1,
    acquisition_datetime=datetime.now(),
    patient_id="123456",
    modality="CT"
)

# 转换为JSON
json_data = dicom.json()
print(json_data)
```

### 2. 创建标注数据模型实例

```python
from models import Marker, MarkerType, MarkerStatus

# 创建文本类型标注
text_marker = Marker(
    marker_id="marker_20231121_001",
    patient_uid="1.2.840.113619.2.55.3.604688127.456",
    image_path="/data/CT/1.2.840.113619.2.55.3.604688127.456/image_001.dcm",
    series_uid="1.2.840.113619.2.55.3.604688127.123",
    instance_number=1,
    content=MarkerContent(text_value="左肺上叶可见结节影"),
    type=MarkerType.TEXT,
    status=MarkerStatus.COMPLETED,
    author="Dr. Smith"
)

# 创建选择类型标注
select_marker = Marker(
    marker_id="marker_20231121_002",
    patient_uid="1.2.840.113619.2.55.3.604688127.456",
    image_path="/data/CT/1.2.840.113619.2.55.3.604688127.456/image_001.dcm",
    series_uid="1.2.840.113619.2.55.3.604688127.123",
    instance_number=1,
    content=MarkerContent(selected_options=["炎症", "结节"]),
    type=MarkerType.SELECT,
    status=MarkerStatus.COMPLETED
)
```

### 3. 创建目录信息模型实例

```python
from models import DirectoryInfo, DirectoryStatus, DirectoryType

# 创建目录信息实例
directory = DirectoryInfo(
    directory_path="/data/CT/1.2.840.113619.2.55.3.604688127.456",
    directory_name="1.2.840.113619.2.55.3.604688127.456",
    status=DirectoryStatus.IN_PROGRESS,
    type=DirectoryType.PATIENT,
    file_count=150,
    completed_count=120,
    patient_uid="1.2.840.113619.2.55.3.604688127.456",
    modality="CT",
    study_date="20231121"
)

# 获取计算属性
print(f"进度百分比: {directory.progress_percentage}%")
print(f"是否完成: {directory.is_completed}")
print(f"剩余数量: {directory.remaining_count}")

# 更新完成数量
directory.completed_count = 150
print(f"更新后进度: {directory.progress_percentage}%")
```

### 4. 创建序列模型实例

```python
from models import DicomSequence, DicomData

# 创建序列实例
sequence = DicomSequence(
    series_uid="1.2.840.113619.2.55.3.604688127.123",
    series_description="Chest CT Scan",
    modality="CT",
    study_uid="1.2.840.113619.2.55.3.604688127.789",
    patient_uid="1.2.840.113619.2.55.3.604688127.456",
    series_number=1,
    number_of_instances=150
)

# 添加图像到序列
for i in range(1, 151):
    image = DicomData(
        metadata={"InstanceNumber": i},
        series_uid=sequence.series_uid,
        instance_number=i,
        modality="CT"
    )
    sequence.images.append(image)

print(f"序列包含 {len(sequence.images)} 张图像")
```

### 5. 创建配置数据模型实例

```python
from models import ConfigData, InterfaceSettings, MarkingTemplate

# 创建界面设置
interface_settings = InterfaceSettings(
    theme_mode=ThemeMode.LIGHT,
    language=Language.ZH_CN,
    auto_save=True,
    save_interval=30
)

# 创建标注模板
marking_templates = [
    MarkingTemplate(
        field_name="findings",
        field_type=MarkingType.TEXT,
        label="影像表现",
        description="描述影像发现",
        required=True,
        validation_rules={
            "min_length": 5,
            "max_length": 500
        }
    ),
    MarkingTemplate(
        field_name="impression",
        field_type=MarkingType.SELECT,
        label="印象诊断",
        description="选择印象诊断",
        required=True,
        options=["正常", "炎症", "结节", "肿块"]
    )
]

# 创建配置实例
config = ConfigData(
    root_directory="/data/medical",
    modality_directory="CT",
    marking_templates=marking_templates,
    marking_count_per_image=2,
    interface_settings=interface_settings,
    dicom_settings={
        "window_width": 400,
        "window_center": 40,
        "invert": False
    }
)
```

### 6. 数据验证示例

```python
from pydantic import ValidationError

# 尝试创建无效的DICOM数据
try:
    invalid_dicom = DicomData(
        metadata={},
        series_uid="",  # 空字符串，违反最小长度要求
        instance_number=0  # 小于1，违反最小值要求
    )
except ValidationError as e:
    print("验证失败:")
    print(e.json())

# 尝试创建无效的目录信息
try:
    invalid_directory = DirectoryInfo(
        directory_path="/data/invalid",
        directory_name="test",
        file_count=100,
        completed_count=150  # 大于file_count
    )
except ValidationError as e:
    print("验证失败:")
    print(e.json())
```

## TypeScript前端使用示例

### 1. 导入类型定义

```typescript
// 从类型定义文件导入
import type {
  DicomData,
  Marker,
  DirectoryInfo,
  DicomSequence,
  ConfigData,
  MarkerType,
  DirectoryStatus
} from '../types/models';

// 创建DICOM数据实例
const dicom: DicomData = {
  metadata: {
    PatientName: "Test^Patient",
    PatientID: "123456",
    StudyDate: "20231121",
    Modality: "CT"
  },
  series_uid: "1.2.840.113619.2.55.3.604688127.123",
  instance_number: 1,
  modality: "CT"
};
```

### 2. 创建标注数据

```typescript
// 创建文本类型标注
const textMarker: Marker = {
  marker_id: "marker_20231121_001",
  patient_uid: "1.2.840.113619.2.55.3.604688127.456",
  image_path: "/data/CT/image_001.dcm",
  series_uid: "1.2.840.113619.2.55.3.604688127.123",
  instance_number: 1,
  content: {
    text_value: "左肺上叶可见结节影"
  },
  type: MarkerType.TEXT,
  status: MarkerStatus.COMPLETED,
  author: "Dr. Smith",
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString()
};

// 创建选择类型标注
const selectMarker: Marker = {
  marker_id: "marker_20231121_002",
  patient_uid: "1.2.840.113619.2.55.3.604688127.456",
  image_path: "/data/CT/image_001.dcm",
  series_uid: "1.2.840.113619.2.55.3.604688127.123",
  instance_number: 1,
  content: {
    selected_options: ["炎症", "结节"]
  },
  type: MarkerType.SELECT,
  status: MarkerStatus.COMPLETED,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString()
};
```

### 3. 使用目录信息

```typescript
// 创建目录信息实例
const directory: DirectoryInfo = {
  directory_path: "/data/CT/1.2.840.113619.2.55.3.604688127.456",
  directory_name: "1.2.840.113619.2.55.3.604688127.456",
  status: DirectoryStatus.IN_PROGRESS,
  type: DirectoryType.PATIENT,
  file_count: 150,
  completed_count: 120,
  modality: "CT",
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString()
};

// 计算进度百分比
const progressPercentage = (directory.completed_count / directory.file_count) * 100;

// 检查是否完成
const isCompleted = directory.completed_count >= directory.file_count;

// 获取剩余数量
const remainingCount = directory.file_count - directory.completed_count;
```

### 4. 使用API响应类型

```typescript
import type { ApiResponse, PaginatedResponse } from '../types/models';

// API响应示例
const response: ApiResponse<DirectoryInfo[]> = {
  code: 200,
  message: "Success",
  data: [directory],
  timestamp: new Date().toISOString()
};

// 分页响应示例
const paginatedResponse: PaginatedResponse<Marker> = {
  page: 1,
  page_size: 20,
  total: 100,
  total_pages: 5,
  items: [textMarker, selectMarker]
};
```

## 常见操作示例

### 1. 序列化与反序列化

#### Python
```python
import json
from models import DicomData

# 序列化（模型转JSON）
dicom = DicomData(...)
json_str = dicom.json()
json_dict = dicom.dict()

# 反序列化（JSON转模型）
json_str = '{"series_uid": "123", "instance_number": 1}'
dicom = DicomData.parse_raw(json_str)

json_dict = {"series_uid": "123", "instance_number": 1}
dicom = DicomData.parse_obj(json_dict)

# 保存到文件
with open("dicom.json", "w") as f:
    f.write(dicom.json(indent=2))

# 从文件读取
with open("dicom.json", "r") as f:
    dicom = DicomData.parse_raw(f.read())
```

#### TypeScript
```typescript
import type { DicomData } from '../types/models';

// 序列化（对象转JSON字符串）
const dicom: DicomData = { ... };
const jsonStr = JSON.stringify(dicom);

// 反序列化（JSON字符串转对象）
const jsonStr = '{"series_uid": "123", "instance_number": 1}';
const dicom = JSON.parse(jsonStr) as DicomData;

// 深度复制
const copy = JSON.parse(JSON.stringify(dicom));

// 保存到localStorage
localStorage.setItem('dicom', JSON.stringify(dicom));

// 从localStorage读取
const saved = localStorage.getItem('dicom');
if (saved) {
  const dicom = JSON.parse(saved) as DicomData;
}
```

### 2. 数据过滤和排序

#### Python
```python
from models import DirectoryInfo, DirectoryStatus
from typing import List

# 过滤目录
def get_completed_directories(directories: List[DirectoryInfo]) -> List[DirectoryInfo]:
    return [d for d in directories if d.status == DirectoryStatus.COMPLETED]

# 排序目录（按进度百分比）
def sort_directories_by_progress(directories: List[DirectoryInfo]) -> List[DirectoryInfo]:
    return sorted(directories, key=lambda d: d.progress_percentage, reverse=True)

# 使用示例
directories = [...]
completed = get_completed_directories(directories)
sorted_dirs = sort_directories_by_progress(directories)
```

#### TypeScript
```typescript
import type { DirectoryInfo } from '../types/models';

// 过滤目录
const getCompletedDirectories = (directories: DirectoryInfo[]): DirectoryInfo[] => {
  return directories.filter(d => d.status === DirectoryStatus.COMPLETED);
};

// 排序目录（按进度百分比）
const sortDirectoriesByProgress = (directories: DirectoryInfo[]): DirectoryInfo[] => {
  return [...directories].sort((a, b) => {
    const aProgress = (a.completed_count / a.file_count) * 100;
    const bProgress = (b.completed_count / b.file_count) * 100;
    return bProgress - aProgress;
  });
};

// 使用示例
const directories: DirectoryInfo[] = [...];
const completed = getCompletedDirectories(directories);
const sorted = sortDirectoriesByProgress(directories);
```

### 3. 数据转换

#### Python
```python
from models import Marker, MarkerType

def marker_to_summary(marker: Marker) -> dict:
    """将标注转换为摘要格式"""
    if marker.type == MarkerType.TEXT:
        return {
            "type": "文本",
            "content": marker.content.text_value,
            "status": marker.status
        }
    else:
        return {
            "type": "选择",
            "content": ", ".join(marker.content.selected_options or []),
            "status": marker.status
        }

# 使用示例
marker = Marker(...)
summary = marker_to_summary(marker)
```

#### TypeScript
```typescript
import type { Marker } from '../types/models';

const markerToSummary = (marker: Marker): any => {
  if (marker.type === MarkerType.TEXT) {
    return {
      type: "文本",
      content: marker.content.text_value,
      status: marker.status
    };
  } else {
    return {
      type: "选择",
      content: marker.content.selected_options?.join(", "),
      status: marker.status
    };
  }
};

// 使用示例
const marker: Marker = { ... };
const summary = markerToSummary(marker);
```

### 4. 数据验证

#### Python
```python
from models import DirectoryInfo
from pydantic import ValidationError

def validate_directory(directory_data: dict) -> DirectoryInfo:
    """验证并创建目录信息"""
    try:
        return DirectoryInfo(**directory_data)
    except ValidationError as e:
        # 记录验证错误
        print("验证失败:")
        for error in e.errors():
            print(f"  字段: {error['loc']}")
            print(f"  错误: {error['msg']}")
        raise

# 使用示例
directory_data = {
    "directory_path": "/data/test",
    "directory_name": "test",
    "file_count": 100,
    "completed_count": 150  # 错误：大于file_count
}
try:
    directory = validate_directory(directory_data)
except ValidationError:
    print("创建目录失败")
```

#### TypeScript
```typescript
import type { DirectoryInfo } from '../types/models';

const validateDirectory = (data: any): DirectoryInfo => {
  // 基础验证
  if (!data.directory_path) {
    throw new Error("目录路径不能为空");
  }

  if (data.completed_count > data.file_count) {
    throw new Error("完成数量不能超过文件总数");
  }

  // 类型检查
  if (typeof data.file_count !== 'number' || data.file_count < 0) {
    throw new Error("文件数量必须为非负整数");
  }

  return data as DirectoryInfo;
};

// 使用示例
try {
  const directory = validateDirectory({
    directory_path: "/data/test",
    directory_name: "test",
    file_count: 100,
    completed_count: 150  // 错误：大于file_count
  });
} catch (error) {
  console.error("创建目录失败:", error.message);
}
```

## 最佳实践

### 1. 模型实例化

**推荐做法**：
- 使用命名参数创建模型实例，提高可读性
- 提供默认值，避免重复指定

**不推荐做法**：
- 使用位置参数，容易出错
- 硬编码字符串值

### 2. 数据验证

**推荐做法**：
- 利用Pydantic/TypeScript的类型检查
- 在数据入口点进行验证
- 提供清晰的错误信息

**不推荐做法**：
- 忽略验证错误
- 在多处重复验证逻辑

### 3. 序列化

**推荐做法**：
- 使用标准JSON格式
- 保持序列化格式的一致性
- 处理日期时间的格式统一

**不推荐做法**：
- 使用自定义序列化格式
- 混合使用不同的日期格式

### 4. 性能优化

**推荐做法**：
- 避免不必要的对象创建
- 使用分页加载大型数据集
- 实现数据缓存机制

**不推荐做法**：
- 在循环中创建大量模型实例
- 加载不必要的数据字段

## 参考资料

- [Pydantic模型文档](https://docs.pydantic.dev/usage/models/)
- [TypeScript类型系统](https://www.typescriptlang.org/docs/handbook/2/everyday-types.html)
- [数据模型关系说明](./Data_Model_Relations.md)
