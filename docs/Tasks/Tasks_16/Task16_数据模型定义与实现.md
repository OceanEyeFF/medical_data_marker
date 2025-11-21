# T16 - 数据模型定义与实现

## 任务标题
数据模型定义与实现

## 任务层级
跨层任务

## 任务描述
定义并实现系统中所有核心数据模型，包括DicomData、Marker、DirectoryInfo、DicomSequence和ConfigData。这些数据模型将作为前后端数据交换和系统内部数据处理的基础，确保数据结构的一致性和完整性。

### 具体实现内容：

1. **DicomData模型**
   - metadata：存储DICOM文件的完整元数据字典
   - image_data：存储图像像素数据数组
   - series_uid：存储序列唯一标识符
   - instance_number：存储实例编号
   - acquisition_datetime：存储图像获取的日期和时间

2. **Marker模型**
   - marker_id：标记数据的唯一标识符
   - patient_uid：关联的患者/会话UID
   - image_path：对应DCM图像的文件路径
   - content：标注的具体内容
   - type：标注类型（文本/选择）
   - created_at：标注创建时间

3. **DirectoryInfo模型**
   - directory_path：目录的完整路径
   - directory_name：目录名称（对应UID）
   - status：处理状态（未开始、进行中、已完成）
   - file_count：目录中的DCM文件数量
   - completed_count：已完成标注的文件数量

4. **DicomSequence模型**
   - series_uid：序列唯一标识符
   - series_description：序列描述信息
   - modality：模态信息（如CT）
   - images：按实例号排序的图像列表

5. **ConfigData模型**
   - root_directory：系统根目录路径
   - modality_directory：模态目录（如CT）
   - marking_templates：标注模板配置
   - interface_settings：界面设置参数

### 交付物：
- 各数据模型的定义文件
- 数据模型之间的关系说明
- 数据序列化/反序列化机制
- 数据验证规则

## 任务预期时长
1天

## 质量要求
- 数据模型设计必须严格遵循软件架构文档中的定义
- 确保模型具有良好的可扩展性
- 提供适当的注释说明
- 考虑数据验证和错误处理机制