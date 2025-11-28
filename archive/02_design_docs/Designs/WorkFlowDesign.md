# WorkFLowDesign

## 需求描述

### 工作目录结构

我们的工作目录通常可以用如下的形式描述：

```
work_dir/
├── CT/
│   ├── DIR1/
│   │   │── image_randomid1.dcm
│   │   │── image_randomid2.dcm
│   │   │── image_randomid3.dcm
│   │   │── image_randomid4.dcm
│   │   └── ...
│   └── DIR2/
│       │── image_randomid1.dcm
│       │── image_randomid2.dcm
│       │── image_randomid3.dcm
│       │── image_randomid4.dcm
│       └── ...
├── MR/...
├── DX/...
├── DR/...
├── CR/...
```

### 工作目录结构注解

下述是针对工作目录结构的注解：
- **work_dir**：工作目录，包含所有模态的子目录
- **CT/MR/DX/DR/CR**：不同模态的子目录
- **DIR1/DIR2/...**：存放dicom的子目录，每个目录包含该目录的所有dicom文件
- **image_randomid1.dcm**：dicom文件，每个文件包含患者的图像数据和元数据

下述是我们用于描述工作目录结构的变量定义：

- {work_dir}：工作目录
- {modality_dir}：模态目录，如CT、MR等
- {dir_id}：目录ID，如DIR1、DIR2等
- {dicom_file_names}：dicom文件的名称集合，如 { image_randomid1.dcm,image_randomid2.dcm,image_randomid3.dcm,... }
- {dicom_files}：dicom文件的集合，包含路径，如 { {work_dir}/{modality_dir}/{dir_id}/image_randomid1.dcm,{work_dir}/{modality_dir}/{dir_id}/image_randomid2.dcm,... }

### 需求描述

程序的工作目录为{work_dir}，{work_dir}下包含{modality_dir}子目录，每个{modality_dir}子目录下包含{dir_id}子目录，每个{dir_id}子目录下包含{dicom_file_names}。


1. **左侧栏目一**能够渲染目录，每次仅渲染一层，比如当前驻留在{work_dir}展示{modality_dir}，点击{modality_dir}后展示{dir_id}

2. **左侧栏目二**能够渲染{dir_id}下的{dicom_file_names}，并且在渲染的同时可以基于序列对dicom文件进行分类，在序列内基于空间坐标对dicom进行排序。

3. **中央渲染去**能够渲染dicom文件。
  - 能够使用前后页面按钮操作，切换到相同序列的dicom文件的前驱或者后继（前后页面按钮仅在可以找到前驱后继时可以点击）

4. **右侧栏目**能够展示json的标注输入，渲染形式类似问卷星的页面。
  - 每一对json的KeyValue一个<div></div>区块。

5. **Floating Pannel** 能够编辑一个标准的json标注文件，包括这个json有多少行，每一行的key和value的类型。要求这个地方是非程序员友好的。
  - 能够使用文本输入框输入json的key和value。
  - 能够使用下拉菜单选择json的标注类型，包括文本输入框、数值、单选框（当前不实现过于复杂的内容）。

## 技术支持

对于json的渲染，json的数据标示存储，我们可以参考的项目：
https://github.com/json-editor/json-editor