# 高相关代码参考 - DICOM 解析链路

> **用途**: 为下一轮调研工作提供代码定位参考
> **更新日期**: 2026-02-11

---

## 1. DICOM 数据流全链路

```
用户选择目录
  │
  ▼
FileBrowser.tsx → dicomWorkflow.loadDicomDirectory()
  │
  ├─[IPC] filesystem:getDicomFiles → fileSystemService.getDicomFiles()
  │       返回: string[] (文件路径列表)
  │
  ├─[IPC] dicom:readAndSort → DicomService.readAndSortDicomFiles()
  │       ├─ detectDicomFormat()     检测 P10/RAW 格式
  │       ├─ dicomParser.parseDicom()  ← ★ 崩溃点
  │       └─ sortDicomFiles()        按序列分组排序
  │       返回: DicomSequence[]
  │
  ├─[IPC] dicom:read-local-file → DicomFileService.readDicomFile()
  │       返回: { success, data: ArrayBuffer }
  │       用途: 注册到 Cornerstone fileManager，生成 imageId
  │
  ├─ dicomStore.setSequences(sequences)   更新状态
  │
  └─ DicomViewer.tsx → Cornerstone3D 渲染
       └─ cornerstoneInit.ts 初始化解码器 + 渲染引擎
```

---

## 2. 关键文件清单（按改造优先级排序）

### ★★★ 核心改造点

| 文件 | 行数 | 角色 | 改造方向 |
|------|------|------|---------|
| `src/main/services/dicomService.ts` | 607 | 主进程 DICOM 解析 | **新增转码前置步骤** |
| `src/renderer/utils/dicomWorkflow.ts` | 211 | 渲染进程加载工作流 | **新增转码检测分支** |
| `src/main/ipc/dicomHandlers.ts` | 62 | DICOM IPC 处理器 | **新增转码 channel** |
| `src/preload/index.ts` | 225+ | IPC 桥 | **暴露转码 API** |

### ★★ 需要理解但可能不改

| 文件 | 行数 | 角色 | 说明 |
|------|------|------|------|
| `src/renderer/utils/cornerstoneInit.ts` | 556 | CS3D 初始化 | 理解解码器配置 |
| `src/renderer/stores/dicomStore.ts` | 200+ | DICOM 状态管理 | 理解序列/图像状态流 |
| `src/main/services/dicomFileService.ts` | 114 | 文件读取服务 | 理解 ArrayBuffer 读取 |
| `src/renderer/components/DicomViewer.tsx` | - | 渲染组件 | 不需要改 |

### ★ Vite Patch 相关（可能需要清理）

| 文件 | 行数 | 说明 |
|------|------|------|
| `src/renderer/utils/viteDicomParserPatch.ts` | 240 | dataSetCacheManager patch 保留，dicomParser patch 清理 |
| `vite.config.ts` | 70 | 插件注册，可能需要调整 optimizeDeps |

---

## 3. 关键代码片段

### 3.1 主进程：DicomService 核心解析逻辑

**文件**: `src/main/services/dicomService.ts`

```
第 183 行: readDicomFile(filePath)
  → 读取文件为 Buffer
  → detectDicomFormat() 检测格式
  → dicomParser.parseDicom(byteArray, options)  ← 崩溃点
  → 提取元数据 (metadata)
  → 返回 DicomData 对象

第 373 行: extractMetadataFromPartialDataSet(dataSet, buffer)
  → 从部分解析结果提取可用元数据（容错降级）

第 415 行: createMinimalDicomData(filePath, formatType)
  → 完全无法解析时的最小降级数据

第 547 行: readAndSortDicomFiles(filePaths)
  → 批量读取（BATCH_SIZE=5）
  → 按 SeriesInstanceUID 分组
  → 按图像位置排序
```

**关键**: `readDicomFile` 是主进程解析的入口，新方案需要在此之前插入转码步骤。

### 3.2 渲染进程：加载工作流

**文件**: `src/renderer/utils/dicomWorkflow.ts`

```
第 13 行: loadDicomDirectory(workDir, modalityType, dirId)
  → startLoading()
  → getDicomFiles()              [IPC: 扫描目录]
  → readAndSort(filePaths)       [IPC: 解析+排序]  ← 可在此前插入转码
  → registerFilesAndGenerateImageIds()  [注册到 fileManager]
  → setSequences()               [更新状态]
  → finishLoading()

第 112 行: registerFilesAndGenerateImageIds(sequences, dirPath)
  → 遍历序列中的每个图像
  → readLocalDicomFile(filePath)  [IPC: 读取 ArrayBuffer]
  → fileManager.register(filePath, arrayBuffer)
  → 生成 imageId: "wadouri:..." 或 "dicomfile:..."
```

**关键**: 如果转码发生在主进程，`readAndSort` 之前需要一个新步骤。如果转码输出的是标准 DICOM，后续流程完全不变。

### 3.3 IPC 接口定义

**文件**: `src/preload/index.ts`

当前已有的 DICOM 相关接口：
```typescript
// 文件系统
getDicomFiles: (dirPath: string) => Promise<string[]>
readDicomFile: (filePath: string) => Promise<any>

// DICOM 解析
sortDicomFiles: (files: any[]) => Promise<any[]>
calculateImagePosition: (...) => Promise<number>
readAndSort: (filePaths: string[]) => Promise<any[]>

// 本地文件（Cornerstone 用）
readLocalDicomFile: (filePath: string) => Promise<ArrayBuffer>
readLocalDicomFiles: (filePaths: string[]) => Promise<ArrayBuffer[]>
```

需要新增的接口（建议）：
```typescript
// 转码
transcodeDicomFile: (filePath: string) => Promise<{ transcodedPath: string, needed: boolean }>
transcodeDicomFiles: (filePaths: string[]) => Promise<{ transcodedPaths: string[], stats: TranscodeStats }>
checkTranscodeNeeded: (filePath: string) => Promise<boolean>
```

### 3.4 Cornerstone3D 初始化配置

**文件**: `src/renderer/utils/cornerstoneInit.ts`

```
第 142 行: cornerstoneDICOMImageLoader.init({
  strict: false,
  errorInterceptor: (error) => {
    // 使用部分解析的 dataSet 继续
  }
})

第 191 行: 解码器初始化
  → JPEG Baseline 8-bit
  → JPEG Lossless
  → JPEG 2000
  → JPEG-LS
  → RLE
  → Little Endian / Big Endian

第 275 行: csRenderInit() — 渲染引擎初始化
第 303 行: csToolsInit() — 工具初始化
```

**关键**: 如果转码后的文件是标准 Transfer Syntax（如 Explicit VR Little Endian），现有的解码器配置完全足够。

---

## 4. 类型定义参考

### 4.1 核心数据类型

**文件**: `src/main/services/dicomService.ts`

```typescript
interface DicomMetadata {
  seriesInstanceUID: string;
  seriesDescription: string;
  instanceNumber: number;
  imagePosition: number[];       // [x, y, z]
  imageOrientation: number[];    // [6 个方向余弦]
  modality: string;              // CT, MR, US...
  seriesNumber: number;
  imageType: string[];
  windowCenter: number[];
  windowWidth: number[];
  rescaleIntercept: number;
  rescaleSlope: number;
}

interface DicomData {
  filePath: string;
  metadata: DicomMetadata;
  formatType: DicomFormatType;   // p10 | raw | invalid
}

interface DicomSequence {
  seriesUID: string;
  seriesDescription: string;
  modality: string;
  images: DicomData[];           // 排序后的图像列表
}
```

### 4.2 文件读取类型

**文件**: `src/main/services/dicomFileService.ts`

```typescript
interface ReadDicomFileResult {
  success: boolean;
  data?: ArrayBuffer;
  fileName?: string;
  fileSize?: number;
  error?: string;
}
```

### 4.3 dicomParser 核心类型

**文件**: `node_modules/dicom-parser/index.d.ts`

```typescript
interface ParseDicomOptions {
  TransferSyntaxUID?: string;
  untilTag?: string;
  vrCallback?: (tag: string) => string;
  inflater?: (data: Uint8Array, uncompressedLength: number) => void;
}

interface DataSet {
  byteArray: Uint8Array;
  elements: { [tag: string]: Element };
  warnings: string[];
}

interface Element {
  tag: string;
  vr?: string;
  length: number;
  dataOffset: number;
  items?: any[];
  hadUndefinedLength?: boolean;
  encapsulatedPixelData?: boolean;
}
```

---

## 5. DICOM 标签速查

| 标签 | 关键词 | 说明 |
|------|--------|------|
| `x00020010` | TransferSyntaxUID | 传输语法 |
| `x00080060` | Modality | 模态(CT/MR/US) |
| `x0020000e` | SeriesInstanceUID | 序列唯一标识 |
| `x00200013` | InstanceNumber | 图像序号 |
| `x00200032` | ImagePositionPatient | 图像空间位置 |
| `x00200037` | ImageOrientationPatient | 图像方向 |
| `x00280010` | Rows | 行数 |
| `x00280011` | Columns | 列数 |
| `x00280100` | BitsAllocated | 分配位数 |
| `x00280101` | BitsStored | 存储位数 |
| `x00280103` | PixelRepresentation | 像素表示(0=无符号) |
| `x7fe00010` | PixelData | 像素数据 ← 核心目标 |
| `x2001105f` | (Philips 私有) | 崩溃标签 |

---

## 6. 测试数据

| 项目 | 值 |
|------|-----|
| 路径 | `ExampleDatas/MR/1.2.826.0.1.3680043.2.461.10039838.2899504379` |
| 文件数 | 48 |
| 单文件大小 | ~156KB |
| Transfer Syntax | `1.2.840.10008.1.2.4.70` (JPEG Lossless SV1) |
| Modality | MR |
| 厂商 | Philips |
| 崩溃标签 | `(2001,105f)` VR=UN Length=UNDEFINED |
| 崩溃 offset | 24375（文件 15%） |
| 像素数据 | JPEG Lossless 压缩 |

---

*准备人: 浮浮酱*
*日期: 2026-02-11*
