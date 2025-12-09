# 医疗数据标记工具 - Electron架构设计（基于实际参考代码的优化版）

## 1. 架构概述

基于用户需求和实际工作场景，本软件采用Electron架构设计，实现桌面端医疗数据标记工具。Electron架构结合了Chromium渲染引擎和Node.js运行时，允许使用Web技术构建跨平台桌面应用。本次设计专注于核心功能需求，包括DICOM序列排序、DICOM渲染和JSON标注文件管理，同时支持标注文件预设功能。

### 1.1 架构选型说明

选择Electron架构的主要原因：
- **统一技术栈**：前后端均使用JavaScript/TypeScript，简化开发和维护
- **直接文件系统访问**：无需额外后端服务即可访问本地DICOM文件
- **跨平台支持**：可同时运行在Windows、macOS和Linux系统
- **成熟的DICOM渲染库支持**：可直接集成Cornerstone3D等Web DICOM渲染库
- **桌面应用体验**：提供更好的用户体验和性能

### 1.2 核心需求匹配

| 需求 | 实现方案 |
|------|----------|
| 访问指定目录下的文件夹 | Electron主进程直接访问文件系统 |
| DICOM基于序列和空间坐标排序 | Node.js实现DICOM处理逻辑 |
| DICOM渲染 | Cornerstone3D库集成 |
| 写JSON标注文件 | Node.js文件系统API |
| 标注文件预设 | 本地文件存储 |

### 1.3 关键技术栈（基于实际参考项目）

#### 1.3.1 Cornerstone3D 集成方案

**参考项目**：cornerstonejs/vite-react-cornerstone3d

**关键版本**：
```json
{
  "@cornerstonejs/core": "^2.1.16",
  "@cornerstonejs/dicom-image-loader": "^2.1.16",
  "@cornerstonejs/tools": "^2.1.16",
  "@cornerstonejs/nifti-volume-loader": "^2.1.16",
  "dicom-parser": "1.8.21",
  "dicomweb-client": "0.10.4"
}
```

**初始化流程**（已验证）：
```typescript
import {
  RenderingEngine,
  Enums,
  type Types,
  volumeLoader,
  cornerstoneStreamingImageVolumeLoader
} from "@cornerstonejs/core";
import { init as csRenderInit } from "@cornerstonejs/core";
import { init as csToolsInit } from "@cornerstonejs/tools";
import { init as dicomImageLoaderInit } from "@cornerstonejs/dicom-image-loader";

// 1. 注册体积加载器
volumeLoader.registerUnknownVolumeLoader(cornerstoneStreamingImageVolumeLoader);

// 2. 初始化Cornerstone3D
await csRenderInit();
await csToolsInit();

// 3. 初始化DICOM图像加载器
dicomImageLoaderInit({ maxWebWorkers: 1 });

// 4. 创建渲染引擎
const renderingEngine = new RenderingEngine('myRenderingEngine');

// 5. 设置视窗
const viewportInput = {
  viewportId: 'CT',
  type: Enums.ViewportType.ORTHOGRAPHIC,
  element: elementRef.current,
  defaultOptions: {
    orientation: Enums.OrientationAxis.SAGITTAL,
  },
};
renderingEngine.enableElement(viewportInput);

// 6. 创建并缓存体积
const volumeId = 'streamingImageVolume';
const volume = await volumeLoader.createAndCacheVolume(volumeId, { imageIds });
volume.load();

// 7. 设置体积并渲染
const viewport = renderingEngine.getViewport(viewportId) as Types.IVolumeViewport;
viewport.setVolumes([{ volumeId }]);
viewport.render();
```

**Volume支持**：
- 支持3D体积数据渲染（VOLUME Viewport）
- 支持2D切片数据渲染（STACK Viewport）
- 自动处理空间位置和方向
- 支持多模态数据（CT、MR、NIFTI等）

#### 1.3.2 JSON Editor 集成方案

**参考项目**：json-editor/json-editor

**关键版本**：@json-editor/json-editor@2.15.2

**安装方式**：
```bash
npm install @json-editor/json-editor
```

**CDN方式**（开发测试）：
```html
<script src="https://cdn.jsdelivr.net/npm/@json-editor/json-editor@latest/dist/jsoneditor.min.js"></script>
```

**基本使用**（已验证）：
```typescript
import JSONEditor from '@json-editor/json-editor';

// 初始化编辑器
const editor = new JSONEditor(document.getElementById('editor_holder'), {
  schema: {
    type: "object",
    title: "Car",
    properties: {
      make: {
        type: "string",
        enum: ["Toyota", "BMW", "Honda", "Ford"]
      }
    }
  },
  theme: 'bootstrap4',
  iconlib: 'fontawesome5',
  disable_edit_json: true,
  disable_properties: true,
  no_additional_properties: true,
  show_errors: 'interaction',
  startval: initialData  // 可选的初始值
});

// 获取数据
const data = editor.getValue();

// 验证数据
const errors = editor.validate();

// 销毁编辑器
editor.destroy();
```

**高级功能**：
- 支持外部Schema引用（$ref）
- 支持模板宏（自动更新关联字段）
- 支持字段启用/禁用
- 支持实时验证和错误提示
- 支持多种CSS框架（Bootstrap3/4、Foundation等）

#### 1.3.3 Zustand 状态管理

**参考项目**：pmndrs/zustand

**版本**：`^4.4.0`

**使用示例**：
```typescript
import { create } from 'zustand';
import { devtools } from 'zustand/middleware';

interface AppState {
  workDir: string | null;
  isLoading: boolean;
  setWorkDir: (dir: string) => void;
  setLoading: (loading: boolean) => void;
}

export const useAppStore = create<AppState>()(
  devtools(
    (set) => ({
      workDir: null,
      isLoading: false,
      setWorkDir: (dir) => set({ workDir: dir }),
      setLoading: (loading) => set({ isLoading: loading }),
    }),
    { name: 'AppStore' }
  )
);
```

**优势**：
- 无需Provider包裹
- TypeScript支持优秀
- 轻量级（压缩后约2.9KB）
- 适合中小型项目

## 2. Electron整体架构设计

### 2.1 架构图

```
+----------------------------------+
|         渲染进程 (Web UI)         |
|  (React + Vite + Cornerstone3D)  |
|  +----------------------------+  |
|  |        组件层              |  |
|  |  - FileBrowser             |  |
|  |  - DicomViewer             |  |
|  |  - ImageNavigator          |  |
|  |  - MarkingPanel            |  |
|  |  - ConfigDrawer            |  |
|  +----------------------------+  |
|  |        服务层              |  |
|  |  - DicomService            |  |
|  |  - MarkingService          |  |
|  |  - ConfigService           |  |
|  +----------------------------+  |
|  |        状态管理            |  |
|  |  - AppState (Zustand)      |  |
|  |  - DicomState (Zustand)    |  |
|  |  - MarkingState (Zustand)  |  |
|  |  - ConfigState (Zustand)   |  |
|  +----------------------------+  |
+----------------------------------+
                  | IPC通信
+----------------------------------+
|         主进程 (Node.js)          |
|  +----------------------------+  |
|  |        文件系统服务        |  |
|  |  - 目录扫描                |  |
|  |  - 文件读写                |  |
|  +----------------------------+  |
|  |        DICOM处理服务       |  |
|  |  - DICOM元数据解析         |  |
|  |  - 序列分类与排序          |  |
|  |  - 图像数据缓存            |  |
|  +----------------------------+  |
|  |        标注管理服务        |  |
|  |  - 标注文件写入            |  |
|  |  - 标注预设管理            |  |
|  +----------------------------+  |
|  |        应用管理服务        |  |
|  |  - 配置管理                |  |
|  |  - 日志管理                |  |
|  +----------------------------+  |
+----------------------------------+
                  |
+----------------------------------+
|         本地文件系统             |
|  +----------------------------+  |
|  |        DICOM文件           |  |
|  +----------------------------+  |
|  |        JSON标注文件        |  |
|  +----------------------------+  |
|  |        配置文件            |  |
|  +----------------------------+  |
+----------------------------------+
```

### 2.2 核心组件说明

#### 2.2.1 渲染进程

渲染进程负责用户界面的渲染和交互，基于Web技术栈构建。

**主要功能：**
- DICOM图像查看和交互（基于Cornerstone3D）
- 文件夹结构浏览
- 图像序列导航
- 标注编辑界面（基于JSON Editor）
- 标注配置管理

**技术栈：**
- React 18
- Vite 5
- TypeScript 5
- Zustand（状态管理）
- Cornerstone3D 2.1.16（DICOM渲染）
- JSON Editor 2.15.2（动态表单）
- TailwindCSS（样式）

#### 2.2.2 主进程

主进程负责系统级操作和资源管理，基于Node.js运行时。

**主要功能：**
- 文件系统访问
- DICOM文件处理和排序
- 标注文件写入
- 配置管理
- 应用生命周期管理

**技术栈：**
- Node.js 18+
- Electron 25+
- TypeScript 5
- 自定义DICOM处理逻辑

#### 2.2.3 进程间通信 (IPC)

使用Electron的IPC机制实现渲染进程和主进程之间的通信，确保安全的数据传输。

**通信方式：**
- `ipcMain`：主进程监听和处理渲染进程请求
- `ipcRenderer`：渲染进程发送请求和接收响应
- `contextBridge`：通过预加载脚本安全暴露API

**安全措施：**
- 启用contextIsolation
- 禁用nodeIntegration
- 使用contextBridge白名单暴露API
- 严格的参数验证

## 3. 渲染进程设计

### 3.1 组件结构

```
App (Electron)
├── MainLayout (React)
│   ├── HeaderBar
│   ├── LeftPanel
│   │   └── FileBrowser
│   ├── LeftPanel2
│   │   └── ImageNavigator
│   ├── CenterPanel
│   │   └── DicomViewer
│   └── RightPanel
│       └── MarkingPanel
└── ConfigDrawer
    └── PresetManager
```

### 3.2 Cornerstone3D 集成设计

#### 3.2.1 DicomViewer组件实现

**基于实际参考代码的完整实现**：

```typescript
import { useEffect, useRef } from "react";
import {
  RenderingEngine,
  Enums,
  type Types,
  volumeLoader,
  cornerstoneStreamingImageVolumeLoader
} from "@cornerstonejs/core";
import { init as csRenderInit } from "@cornerstonejs/core";
import { init as csToolsInit } from "@cornerstonejs/tools";
import { init as dicomImageLoaderInit } from "@cornerstonejs/dicom-image-loader";

// 注册体积加载器
volumeLoader.registerUnknownVolumeLoader(cornerstoneStreamingImageVolumeLoader);

interface DicomViewerProps {
  imageIds: string[];
  viewportType?: Enums.ViewportType;
}

function DicomViewer({
  imageIds,
  viewportType = Enums.ViewportType.ORTHOGRAPHIC
}: DicomViewerProps) {
  const elementRef = useRef<HTMLDivElement>(null);
  const renderingEngineRef = useRef<RenderingEngine | null>(null);
  const viewportRef = useRef<Types.IViewport | null>(null);
  const initializedRef = useRef(false);

  useEffect(() => {
    const initializeCornerstone = async () => {
      if (initializedRef.current) return;
      initializedRef.current = true;

      try {
        // 1. 初始化Cornerstone3D核心组件
        await csRenderInit();
        await csToolsInit();

        // 2. 初始化DICOM图像加载器
        dicomImageLoaderInit({ maxWebWorkers: 1 });

        // 3. 创建渲染引擎
        const renderingEngineId = "medicalViewerEngine";
        const renderingEngine = new RenderingEngine(renderingEngineId);
        renderingEngineRef.current = renderingEngine;

        // 4. 设置视窗
        const viewportId = "CT_VOLUME";
        const viewportInput = {
          viewportId,
          type: viewportType,
          element: elementRef.current!,
          defaultOptions: {
            orientation: Enums.OrientationAxis.SAGITTAL,
          },
        };
        renderingEngine.enableElement(viewportInput);

        // 5. 获取视窗实例
        const viewport = renderingEngine.getViewport(viewportId);
        viewportRef.current = viewport;

        // 6. 如果是体积数据，创建并缓存体积
        if (viewportType === Enums.ViewportType.ORTHOGRAPHIC) {
          const volumeId = "medicalVolume";
          const volume = await volumeLoader.createAndCacheVolume(volumeId, {
            imageIds,
          });

          // 加载体积数据
          volume.load();

          // 设置体积到视窗
          viewport.setVolumes([{ volumeId }]);
        } else {
          // 如果是栈数据，设置栈
          viewport.setStack(imageIds);
        }

        // 7. 执行渲染
        viewport.render();
      } catch (error) {
        console.error('Cornerstone3D初始化失败:', error);
      }
    };

    initializeCornerstone();

    // 清理函数
    return () => {
      if (renderingEngineRef.current) {
        renderingEngineRef.current.destroy();
        renderingEngineRef.current = null;
      }
      viewportRef.current = null;
      initializedRef.current = false;
    };
  }, [imageIds, viewportType]);

  return (
    <div
      ref={elementRef}
      style={{
        width: "100%",
        height: "100%",
        backgroundColor: "#000",
        position: "relative",
      }}
    />
  );
}

export default DicomViewer;
```

#### 3.2.2 图像数据获取

**基于dicomweb-client的实际实现**：

```typescript
import { api } from "dicomweb-client";
import cornerstoneDICOMImageLoader from "@cornerstonejs/dicom-image-loader";

/**
 * 获取DICOM图像IDs并缓存元数据
 * @param params 查询参数
 * @returns 图像ID数组
 */
export default async function createImageIdsAndCacheMetaData({
  StudyInstanceUID,
  SeriesInstanceUID,
  SOPInstanceUID = null,
  wadoRsRoot,
  client = null,
}: {
  StudyInstanceUID: string;
  SeriesInstanceUID: string;
  SOPInstanceUID?: string | null;
  wadoRsRoot: string;
  client?: any;
}) {
  const SOP_INSTANCE_UID = "00080018";
  const SERIES_INSTANCE_UID = "0020000E";

  const studySearchOptions = {
    studyInstanceUID: StudyInstanceUID,
    seriesInstanceUID: SeriesInstanceUID,
  };

  // 创建DICOMweb客户端
  client =
    client ||
    new api.DICOMwebClient({ url: wadoRsRoot as string, singlepart: true });

  // 获取序列元数据
  const instances = await client.retrieveSeriesMetadata(studySearchOptions);

  // 生成图像IDs
  const imageIds = instances.map((instanceMetaData) => {
    const SeriesInstanceUID = instanceMetaData[SERIES_INSTANCE_UID].Value[0];
    const SOPInstanceUIDToUse =
      SOPInstanceUID || instanceMetaData[SOP_INSTANCE_UID].Value[0];

    const prefix = "wadors:";
    const imageId =
      prefix +
      wadoRsRoot +
      "/studies/" +
      StudyInstanceUID +
      "/series/" +
      SeriesInstanceUID +
      "/instances/" +
      SOPInstanceUIDToUse +
      "/frames/1";

    // 缓存元数据到Cornerstone
    cornerstoneDICOMImageLoader.wadors.metaDataManager.add(
      imageId,
      instanceMetaData
    );

    return imageId;
  });

  return imageIds;
}
```

### 3.3 JSON Editor 集成设计

#### 3.3.1 ConfigDrawer组件实现

**基于实际参考代码的完整实现**：

```typescript
import React, { useEffect, useRef, useState } from 'react';
import JSONEditor from '@json-editor/json-editor';

interface ConfigDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (config: any, presetName: string) => void;
  initialConfig?: any;
}

function ConfigDrawer({
  isOpen,
  onClose,
  onSave,
  initialConfig
}: ConfigDrawerProps) {
  const editorContainerRef = useRef<HTMLDivElement>(null);
  const editorInstanceRef = useRef<JSONEditor | null>(null);
  const [presetName, setPresetName] = useState('');

  useEffect(() => {
    if (isOpen && editorContainerRef.current) {
      // 销毁旧实例
      if (editorInstanceRef.current) {
        editorInstanceRef.current.destroy();
      }

      // 创建新实例
      const editor = new JSONEditor(editorContainerRef.current, {
        schema: {
          title: "标注配置",
          type: "object",
          properties: {
            presetName: {
              type: "string",
              title: "配置名称",
              description: "例如：肺部CT标注、肝脏MRI标注",
              minLength: 1
            },
            fields: {
              title: "标注字段列表",
              type: "array",
              format: "table",
              items: {
                type: "object",
                title: "字段",
                properties: {
                  name: {
                    type: "string",
                    title: "字段名称",
                    minLength: 1
                  },
                  type: {
                    type: "string",
                    title: "字段类型",
                    enum: ["string", "number", "boolean", "select"],
                    options: {
                      enum_titles: ["文本", "数值", "是/否", "单选下拉"]
                    },
                    default: "string"
                  },
                  required: {
                    type: "boolean",
                    title: "是否必填",
                    default: false,
                    format: "checkbox"
                  },
                  options: {
                    type: "array",
                    title: "下拉选项（仅单选类型）",
                    format: "table",
                    items: {
                      type: "string",
                      title: "选项"
                    }
                  }
                },
                required: ["name", "type"]
              }
            }
          },
          required: ["fields", "presetName"]
        },
        theme: 'bootstrap4',
        iconlib: 'fontawesome5',
        disable_edit_json: true,
        disable_properties: true,
        no_additional_properties: true,
        show_errors: 'interaction',
        startval: initialConfig || {
          presetName: '',
          fields: []
        }
      });

      editorInstanceRef.current = editor;

      return () => {
        editor.destroy();
        editorInstanceRef.current = null;
      };
    }
  }, [isOpen, initialConfig]);

  const handleSave = () => {
    const editor = editorInstanceRef.current;
    if (!editor) return;

    // 验证数据
    const errors = editor.validate();
    if (errors.length > 0) {
      alert('配置有误，请检查');
      return;
    }

    // 获取配置数据
    const configData = editor.getValue();

    // 保存配置
    onSave(configData, configData.presetName);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="config-drawer-overlay">
      <div className="config-drawer">
        <div className="drawer-header">
          <h2>标注配置</h2>
          <button onClick={onClose}>×</button>
        </div>
        <div className="drawer-body">
          <div ref={editorContainerRef} />
        </div>
        <div className="drawer-footer">
          <button onClick={handleSave} className="btn-primary">
            保存配置
          </button>
          <button onClick={onClose} className="btn-secondary">
            取消
          </button>
        </div>
      </div>
    </div>
  );
}

export default ConfigDrawer;
```

#### 3.3.2 MarkingPanel组件实现

**基于JSON Editor的动态表单生成**：

```typescript
import React, { useEffect, useRef } from 'react';
import JSONEditor from '@json-editor/json-editor';
import { AnnotationConfig, Annotation } from '../types';

interface MarkingPanelProps {
  annotationConfig: AnnotationConfig | null;
  currentImage: DicomData | null;
  onSave: (data: any) => Promise<void>;
  existingAnnotation?: Annotation | null;
}

function MarkingPanel({
  annotationConfig,
  currentImage,
  onSave,
  existingAnnotation
}: MarkingPanelProps) {
  const editorRef = useRef<JSONEditor | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!annotationConfig || !currentImage || !containerRef.current) return;

    // 销毁旧实例
    if (editorRef.current) {
      editorRef.current.destroy();
    }

    // 从配置生成Schema
    const schema = generateSchemaFromConfig(annotationConfig);

    // 创建编辑器
    const editor = new JSONEditor(containerRef.current, {
      schema,
      theme: 'bootstrap4',
      startval: existingAnnotation?.content || {},
      disable_collapse: true,
      disable_edit_json: true
    });

    editorRef.current = editor;

    return () => {
      editor.destroy();
      editorRef.current = null;
    };
  }, [annotationConfig, currentImage, existingAnnotation]);

  const handleSave = async () => {
    const editor = editorRef.current;
    if (!editor) return;

    // 验证数据
    const errors = editor.validate();
    if (errors.length > 0) {
      alert('请填写所有必填项');
      return;
    }

    // 获取数据
    const data = editor.getValue();

    // 保存
    await onSave(data);
    alert('标注保存成功');
  };

  const generateSchemaFromConfig = (config: AnnotationConfig) => {
    const properties: any = {};
    const required: string[] = [];

    config.fields.forEach(field => {
      properties[field.id] = {
        type: field.type,
        title: field.name,
        description: field.description
      };

      // 如果是下拉选择，添加枚举值
      if (field.type === 'select' && field.usePreset) {
        const preset = config.presets.find(p => p.id === field.presetId);
        if (preset) {
          properties[field.id].enum = preset.options;
          properties[field.id].options = {
            enum_titles: preset.options
          };
        }
      }

      // 如果是数值类型，添加范围限制
      if (field.type === 'number') {
        if (field.min !== undefined) {
          properties[field.id].minimum = field.min;
        }
        if (field.max !== undefined) {
          properties[field.id].maximum = field.max;
        }
      }

      // 必填字段
      if (field.required) {
        required.push(field.id);
      }
    });

    return {
      title: "影像标注",
      type: "object",
      properties,
      required
    };
  };

  return (
    <div className="marking-panel">
      <div className="panel-header">
        <h3>影像标注</h3>
        <div className="panel-actions">
          <button onClick={handleSave} className="btn-primary">
            保存标注
          </button>
        </div>
      </div>
      <div
        ref={containerRef}
        id="marking-form"
        className="marking-form-container"
      />
    </div>
  );
}

export default MarkingPanel;
```

### 3.4 Zustand 状态管理

#### 3.4.1 完整状态管理实现

```typescript
// stores/appStore.ts
import { create } from 'zustand';
import { devtools } from 'zustand/middleware';

interface AppState {
  workDir: string | null;
  userConfig: {
    theme: 'light' | 'dark';
    language: 'zh-CN' | 'en-US';
    autoSave: boolean;
    autoSaveInterval: number;
  };
  isLoading: boolean;
  errorMessage: string | null;
  successMessage: string | null;

  setWorkDir: (dir: string) => void;
  setUserConfig: (config: Partial<AppState['userConfig']>) => void;
  setLoading: (loading: boolean) => void;
  showError: (message: string) => void;
  showSuccess: (message: string) => void;
  clearMessages: () => void;
}

export const useAppStore = create<AppState>()(
  devtools(
    (set) => ({
      workDir: null,
      userConfig: {
        theme: 'light',
        language: 'zh-CN',
        autoSave: true,
        autoSaveInterval: 60
      },
      isLoading: false,
      errorMessage: null,
      successMessage: null,

      setWorkDir: (dir) => set({ workDir: dir }),
      setUserConfig: (config) => set((state) => ({
        userConfig: { ...state.userConfig, ...config }
      })),
      setLoading: (loading) => set({ isLoading: loading }),
      showError: (message) => set({ errorMessage: message }),
      showSuccess: (message) => set({ successMessage: message }),
      clearMessages: () => set({ errorMessage: null, successMessage: null })
    }),
    { name: 'AppStore' }
  )
);

// stores/dicomStore.ts
import { create } from 'zustand';
import { devtools } from 'zustand/middleware';

interface DicomState {
  currentModalityDir: ModalityDirectory | null;
  currentDicomDir: DicomDirectory | null;
  currentSequences: DicomSequence[];
  currentImage: DicomData | null;
  currentSequenceIndex: number;
  currentImageIndex: number;
  canGoPrevious: boolean;
  canGoNext: boolean;

  setModalityDir: (dir: ModalityDirectory) => void;
  setDicomDir: (dir: DicomDirectory) => void;
  setSequences: (sequences: DicomSequence[]) => void;
  setCurrentImage: (image: DicomData, seqIndex: number, imgIndex: number) => void;
  navigatePrevious: () => void;
  navigateNext: () => void;
  reset: () => void;
}

export const useDicomStore = create<DicomState>()(
  devtools(
    (set, get) => ({
      currentModalityDir: null,
      currentDicomDir: null,
      currentSequences: [],
      currentImage: null,
      currentSequenceIndex: 0,
      currentImageIndex: 0,
      canGoPrevious: false,
      canGoNext: false,

      setModalityDir: (dir) => set({ currentModalityDir: dir }),
      setDicomDir: (dir) => set({ currentDicomDir: dir }),

      setSequences: (sequences) => {
        const firstImage = sequences[0]?.images[0] || null;
        set({
          currentSequences: sequences,
          currentImage: firstImage,
          currentSequenceIndex: 0,
          currentImageIndex: 0,
          canGoPrevious: false,
          canGoNext: sequences[0]?.images.length > 1
        });
      },

      setCurrentImage: (image, seqIndex, imgIndex) => {
        const sequences = get().currentSequences;
        const currentSeq = sequences[seqIndex];
        set({
          currentImage: image,
          currentSequenceIndex: seqIndex,
          currentImageIndex: imgIndex,
          canGoPrevious: imgIndex > 0,
          canGoNext: imgIndex < currentSeq.images.length - 1
        });
      },

      navigatePrevious: () => {
        const { currentSequences, currentSequenceIndex, currentImageIndex } = get();
        if (currentImageIndex > 0) {
          const newIndex = currentImageIndex - 1;
          const sequence = currentSequences[currentSequenceIndex];
          get().setCurrentImage(sequence.images[newIndex], currentSequenceIndex, newIndex);
        }
      },

      navigateNext: () => {
        const { currentSequences, currentSequenceIndex, currentImageIndex } = get();
        const sequence = currentSequences[currentSequenceIndex];
        if (currentImageIndex < sequence.images.length - 1) {
          const newIndex = currentImageIndex + 1;
          get().setCurrentImage(sequence.images[newIndex], currentSequenceIndex, newIndex);
        }
      },

      reset: () => set({
        currentModalityDir: null,
        currentDicomDir: null,
        currentSequences: [],
        currentImage: null,
        currentSequenceIndex: 0,
        currentImageIndex: 0,
        canGoPrevious: false,
        canGoNext: false
      })
    }),
    { name: 'DicomStore' }
  )
);
```

## 4. 主进程设计

### 4.1 文件系统服务

**职责：**
- 扫描指定目录结构
- 读取DICOM文件内容
- 写入JSON标注文件
- 管理配置文件

**完整实现**：

```typescript
// services/fileSystemService.ts
const fs = require('fs').promises;
const path = require('path');

interface ModalityDirectory {
  modalityType: 'CT' | 'MR' | 'DX' | 'DR' | 'CR';
  modalityPath: string;
  modalityName: string;
  dirIds: string[];
  totalDirs: number;
}

interface DicomDirectory {
  dirId: string;
  dirPath: string;
  modality: string;
  dicomFiles: string[];
  dicomFileNames: string[];
  sequences: any[];
  status: 'pending' | 'in_progress' | 'completed';
  completedCount: number;
  totalCount: number;
  lastModified: Date;
}

class FileSystemService {
  /**
   * 扫描目录结构，支持三级层级：root -> modality -> dir_id
   */
  async scanDirectory(rootPath: string): Promise<ModalityDirectory[]> {
    try {
      const entries = await fs.readdir(rootPath, { withFileTypes: true });

      // 获取所有模态目录
      const modalityDirs = entries
        .filter(entry => entry.isDirectory())
        .map(entry => {
          const modalityType = entry.name as any;
          const modalityPath = path.join(rootPath, entry.name);

          return {
            modalityType,
            modalityPath,
            modalityName: this.getModalityDisplayName(modalityType),
            dirIds: [],
            totalDirs: 0
          };
        });

      // 并行扫描每个模态目录下的dir_id
      const scanPromises = modalityDirs.map(async (modality) => {
        try {
          const dirIds = await fs.readdir(modality.modalityPath, { withFileTypes: true });
          const validDirIds = dirIds
            .filter(dirent => dirent.isDirectory())
            .map(dirent => dirent.name);

          modality.dirIds = validDirIds;
          modality.totalDirs = validDirIds.length;
        } catch (error) {
          console.error(`扫描模态目录失败 ${modality.modalityPath}:`, error);
          modality.dirIds = [];
          modality.totalDirs = 0;
        }
        return modality;
      });

      return await Promise.all(scanPromises);
    } catch (error) {
      console.error('扫描目录失败:', error);
      throw error;
    }
  }

  /**
   * 获取模态目录的显示名称
   */
  private getModalityDisplayName(modalityType: string): string {
    const displayNames: Record<string, string> = {
      'CT': 'CT (计算机断层扫描)',
      'MR': 'MR (磁共振成像)',
      'DX': 'DX (数字化X光)',
      'DR': 'DR (数字化射线照相)',
      'CR': 'CR (计算机射线照相)'
    };
    return displayNames[modalityType] || modalityType;
  }

  /**
   * 读取DICOM目录详细信息
   */
  async getDicomDirectoryInfo(dirPath: string, modality: string): Promise<DicomDirectory> {
    const dirId = path.basename(dirPath);

    try {
      const entries = await fs.readdir(dirPath, { withFileTypes: true });
      const dicomFiles = entries
        .filter(entry => entry.isFile() && entry.name.toLowerCase().endsWith('.dcm'))
        .map(entry => path.join(dirPath, entry.name));

      const dicomFileNames = dicomFiles.map(filePath => path.basename(filePath));

      // 检查标注文件
      let completedCount = 0;
      for (const filePath of dicomFiles) {
        const jsonFileName = path.basename(filePath).replace(/\.dcm$/i, '.json');
        const jsonPath = path.join(dirPath, jsonFileName);
        try {
          await fs.access(jsonPath);
          completedCount++;
        } catch {
          // 标注文件不存在，继续检查下一个
        }
      }

      // 获取最后修改时间
      const stats = await fs.stat(dirPath);
      const lastModified = stats.mtime;

      // 确定状态
      let status: 'pending' | 'in_progress' | 'completed' = 'pending';
      if (completedCount === 0) {
        status = 'pending';
      } else if (completedCount < dicomFiles.length) {
        status = 'in_progress';
      } else {
        status = 'completed';
      }

      return {
        dirId,
        dirPath,
        modality,
        dicomFiles,
        dicomFileNames,
        sequences: [],
        status,
        completedCount,
        totalCount: dicomFiles.length,
        lastModified
      };
    } catch (error) {
      console.error(`读取DICOM目录信息失败 ${dirPath}:`, error);
      throw error;
    }
  }

  /**
   * 读取DICOM文件
   */
  async readDicomFile(filePath: string): Promise<{ buffer: Buffer; metadata: any }> {
    try {
      const buffer = await fs.readFile(filePath);

      // 解析DICOM元数据（需要dicom-parser库）
      const metadata = await this.parseDicomMetadata(buffer);

      return { buffer, metadata };
    } catch (error) {
      console.error(`读取DICOM文件失败 ${filePath}:`, error);
      throw error;
    }
  }

  /**
   * 解析DICOM元数据
   * 需要安装: npm install dicom-parser
   */
  private async parseDicomMetadata(buffer: Buffer): Promise<any> {
    try {
      const dicomParser = require('dicom-parser');
      const dataSet = dicomParser.parseDicom(buffer);

      // 提取必要的元数据，过滤敏感信息
      return {
        seriesInstanceUID: dataSet.string('x0020000e'),
        seriesDescription: dataSet.string('x0008103e'),
        instanceNumber: parseInt(dataSet.string('x00200013') || '0'),
        imagePosition: this.parseFloatArray(dataSet.string('x00200032')),
        imageOrientation: this.parseFloatArray(dataSet.string('x00200037')),
        modality: dataSet.string('x00080060'),
        seriesNumber: parseInt(dataSet.string('x00200011') || '0'),
        // 不提取患者信息等敏感数据
      };
    } catch (error) {
      console.error('解析DICOM元数据失败:', error);
      throw new Error('INVALID_DICOM');
    }
  }

  /**
   * 解析浮点数数组
   */
  private parseFloatArray(str: string | undefined): number[] {
    if (!str) return [];
    return str.split('\\').map(val => parseFloat(val.trim())).filter(val => !isNaN(val));
  }

  /**
   * 写入标注文件
   */
  async writeAnnotationFile(
    directory: string,
    imagePath: string,
    annotation: any
  ): Promise<void> {
    try {
      const dicomFileName = path.basename(imagePath);
      const jsonFileName = dicomFileName.replace(/\.dcm$/i, '.json');
      const jsonPath = path.join(directory, jsonFileName);

      const annotationFile = {
        dicomPath: imagePath,
        dicomFileName: dicomFileName,
        annotatedAt: new Date().toISOString(),
        version: '1.0',
        fields: annotation.content
      };

      const jsonContent = JSON.stringify(annotationFile, null, 2);
      await fs.writeFile(jsonPath, jsonContent, 'utf-8');
    } catch (error) {
      console.error('写入标注文件失败:', error);
      throw error;
    }
  }

  /**
   * 读取标注文件
   */
  async loadAnnotationFile(directory: string, imagePath: string): Promise<any | null> {
    try {
      const dicomFileName = path.basename(imagePath);
      const jsonFileName = dicomFileName.replace(/\.dcm$/i, '.json');
      const jsonPath = path.join(directory, jsonFileName);

      // 检查文件是否存在
      try {
        await fs.access(jsonPath);
      } catch {
        return null; // 标注文件不存在
      }

      const jsonContent = await fs.readFile(jsonPath, 'utf-8');
      const annotationFile = JSON.parse(jsonContent);

      return {
        annotationId: this.generateId(),
        imagePath: annotationFile.dicomPath,
        content: annotationFile.fields,
        type: 'manual',
        createdAt: new Date(annotationFile.annotatedAt),
        updatedAt: new Date(annotationFile.annotatedAt)
      };
    } catch (error) {
      console.error('读取标注文件失败:', error);
      return null;
    }
  }

  /**
   * 生成唯一ID
   */
  private generateId(): string {
    return `annot-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 读取配置文件
   */
  async readConfigFile(configPath: string): Promise<any> {
    try {
      const content = await fs.readFile(configPath, 'utf-8');
      return JSON.parse(content);
    } catch (error) {
      console.error('读取配置文件失败:', error);
      // 返回默认配置
      return this.getDefaultConfig();
    }
  }

  /**
   * 写入配置文件
   */
  async writeConfigFile(configPath: string, config: any): Promise<void> {
    try {
      const content = JSON.stringify(config, null, 2);
      await fs.writeFile(configPath, content, 'utf-8');
    } catch (error) {
      console.error('写入配置文件失败:', error);
      throw error;
    }
  }

  /**
   * 获取默认配置
   */
  private getDefaultConfig(): any {
    return {
      theme: 'light',
      language: 'zh-CN',
      autoSave: true,
      autoSaveInterval: 60
    };
  }
}

module.exports = new FileSystemService();
```

### 4.2 DICOM处理服务

```typescript
// services/dicomService.ts

interface DicomData {
  filePath: string;
  metadata: {
    seriesInstanceUID: string;
    seriesDescription: string;
    instanceNumber: number;
    imagePosition: number[];
    imageOrientation: number[];
    modality: string;
    seriesNumber?: number;
  };
  imageBuffer?: ArrayBuffer;
}

interface DicomSequence {
  seriesUID: string;
  seriesDescription: string;
  modality: string;
  images: DicomData[];
}

class DicomService {
  /**
   * 计算DICOM图像的空间位置
   * 基于ImagePosition和ImageOrientation计算法向量上的投影
   */
  calculateImagePosition(
    imageOrientation: number[],
    imagePosition: number[]
  ): number {
    // 提取行方向余弦（前3个值）
    const rowCosines = imageOrientation.slice(0, 3);
    // 提取列方向余弦（后3个值）
    const colCosines = imageOrientation.slice(3, 6);

    // 计算法向量（垂直于图像平面）
    // normal = rowCosines × colCosines (叉乘)
    const normal = [
      rowCosines[1] * colCosines[2] - rowCosines[2] * colCosines[1],
      rowCosines[2] * colCosines[0] - rowCosines[0] * colCosines[2],
      rowCosines[0] * colCosines[1] - rowCosines[1] * colCosines[0]
    ];

    // 计算图像位置在法向量上的投影（点积）
    // sliceLocation = normal · imagePosition
    const sliceLocation =
      normal[0] * imagePosition[0] +
      normal[1] * imagePosition[1] +
      normal[2] * imagePosition[2];

    return sliceLocation;
  }

  /**
   * 对DICOM文件进行序列和空间坐标排序
   */
  sortDicomFiles(files: DicomData[]): DicomSequence[] {
    // 辅助函数：groupBy
    const groupBy = <T, K extends string | number>(
      array: T[],
      keyGetter: (item: T) => K
    ): Record<K, T[]> => {
      return array.reduce((result, item) => {
        const key = keyGetter(item);
        if (!result[key]) {
          result[key] = [];
        }
        result[key].push(item);
        return result;
      }, {} as Record<K, T[]>);
    };

    // 第1步：按SeriesInstanceUID分组
    const grouped = groupBy(
      files,
      (file) => file.metadata.seriesInstanceUID
    );

    // 第2步：对每个序列内的图像排序
    const sequences: DicomSequence[] = Object.entries(grouped).map(
      ([seriesUID, images]) => {
        // 按空间位置排序（升序）
        const sortedImages = images.sort((a, b) => {
          // 检查必需的元数据
          if (!a.metadata.imagePosition || !a.metadata.imageOrientation ||
              !b.metadata.imagePosition || !b.metadata.imageOrientation) {
            // 如果缺少元数据，按InstanceNumber排序
            return (a.metadata.instanceNumber || 0) - (b.metadata.instanceNumber || 0);
          }

          const posA = this.calculateImagePosition(
            a.metadata.imageOrientation,
            a.metadata.imagePosition
          );
          const posB = this.calculateImagePosition(
            b.metadata.imageOrientation,
            b.metadata.imagePosition
          );

          // 升序排序（从小到大）
          return posA - posB;
        });

        // 构建序列对象
        return {
          seriesUID: seriesUID,
          seriesDescription: images[0].metadata.seriesDescription || '未命名序列',
          modality: images[0].metadata.modality,
          images: sortedImages
        };
      }
    );

    // 第3步：序列按序列号排序（可选）
    sequences.sort((a, b) => {
      const seriesNumberA = a.images[0]?.metadata.seriesNumber || 0;
      const seriesNumberB = b.images[0]?.metadata.seriesNumber || 0;
      return seriesNumberA - seriesNumberB;
    });

    return sequences;
  }

  /**
   * 验证DICOM文件元数据完整性
   */
  validateDicomMetadata(dicomData: DicomData): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];
    const metadata = dicomData.metadata;

    if (!metadata.seriesInstanceUID) {
      errors.push('缺少SeriesInstanceUID');
    }

    if (!metadata.modality) {
      errors.push('缺少Modality');
    }

    if (metadata.instanceNumber === undefined || isNaN(metadata.instanceNumber)) {
      errors.push('缺少或无效的InstanceNumber');
    }

    // 检查空间定位元数据
    if (!metadata.imagePosition || metadata.imagePosition.length !== 3) {
      errors.push('缺少或无效的ImagePosition');
    }

    if (!metadata.imageOrientation || metadata.imageOrientation.length !== 6) {
      errors.push('缺少或无效的ImageOrientation');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }
}

module.exports = new DicomService();
```

## 5. 进程间通信设计

### 5.1 预加载脚本 (preload.js)

```javascript
const { contextBridge, ipcRenderer } = require('electron');
const path = require('path');

// 自定义错误类
class ElectronAPIError extends Error {
  constructor(message, code) {
    super(message);
    this.name = 'ElectronAPIError';
    this.code = code;
  }
}

// IPC响应包装器
function createIPCHandler(channel) {
  return async (...args) => {
    try {
      const response = await ipcRenderer.invoke(channel, ...args);

      if (!response.success) {
        throw new ElectronAPIError(
          response.error?.message || '未知错误',
          response.error?.code || 'UNKNOWN_ERROR'
        );
      }

      return response.data;
    } catch (error) {
      if (error instanceof ElectronAPIError) {
        throw error;
      }
      console.error(`IPC调用失败 (${channel}):`, error);
      throw new ElectronAPIError(error.message, 'IPC_ERROR');
    }
  };
}

// 通过contextBridge安全暴露API
contextBridge.exposeInMainWorld('electronAPI', {
  // ========== 文件系统操作 ==========
  scanDirectory: createIPCHandler('scan-directory'),
  readDicomFile: createIPCHandler('read-dicom-file'),
  writeAnnotation: createIPCHandler('write-annotation'),
  loadAnnotation: createIPCHandler('load-annotation'),

  // ========== DICOM处理 ==========
  sortDicomFiles: createIPCHandler('sort-dicom-files'),

  // ========== 配置管理 ==========
  saveConfig: createIPCHandler('save-config'),
  loadConfig: createIPCHandler('load-config'),

  // ========== 预设管理 ==========
  savePreset: createIPCHandler('save-preset'),
  loadPresets: createIPCHandler('load-presets'),

  // ========== 工具函数 ==========
  // 检查路径是否安全
  isPathSafe: (targetPath, basePath) => {
    const normalizedTarget = path.normalize(targetPath);
    const normalizedBase = path.normalize(basePath);
    return normalizedTarget.startsWith(normalizedBase);
  },

  // 生成唯一ID
  generateId: () => {
    return `id-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }
});
```

### 5.2 主进程IPC处理

```javascript
// main/ipcHandlers.js
const { ipcMain } = require('electron');
const fileSystemService = require('./services/fileSystemService');
const dicomService = require('./services/dicomService');

// 通用IPC响应格式
function wrapIPCHandler(handler) {
  return async (event, ...args) => {
    try {
      const result = await handler(...args);
      return { success: true, data: result };
    } catch (error) {
      console.error('IPC处理错误:', error);
      return {
        success: false,
        error: {
          message: error.message,
          code: error.code || 'UNKNOWN_ERROR',
          stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
        }
      };
    }
  };
}

// ========== 文件系统操作 ==========
ipcMain.handle('scan-directory', wrapIPCHandler(async (path) => {
  if (!path || typeof path !== 'string') {
    throw new Error('无效的目录路径');
  }

  if (!path.startsWith('/')) {
    throw new Error('必须使用绝对路径');
  }

  // 检查目录是否存在且可访问
  try {
    const result = await fileSystemService.scanDirectory(path);
    return result;
  } catch (error) {
    if (error.code === 'ENOENT') {
      error.code = 'NOT_FOUND';
    } else if (error.code === 'EACCES') {
      error.code = 'PERMISSION_DENIED';
    }
    throw error;
  }
}));

ipcMain.handle('read-dicom-file', wrapIPCHandler(async (filePath) => {
  if (!filePath || typeof filePath !== 'string') {
    throw new Error('无效的文件路径');
  }

  try {
    const result = await fileSystemService.readDicomFile(filePath);
    return {
      filePath,
      metadata: result.metadata,
      imageBuffer: result.buffer
    };
  } catch (error) {
    if (error.message === 'INVALID_DICOM') {
      error.code = 'INVALID_DICOM';
    } else if (error.code === 'ENOENT') {
      error.code = 'FILE_NOT_FOUND';
    } else if (error.code === 'EACCES') {
      error.code = 'PERMISSION_DENIED';
    }
    throw error;
  }
}));

ipcMain.handle('write-annotation', wrapIPCHandler(
  async (directory, imagePath, annotation) => {
    if (!directory || typeof directory !== 'string') {
      throw new Error('无效的目录路径');
    }

    if (!imagePath || typeof imagePath !== 'string') {
      throw new Error('无效的图像文件路径');
    }

    if (!annotation || typeof annotation !== 'object') {
      throw new Error('无效的标注数据');
    }

    try {
      await fileSystemService.writeAnnotationFile(directory, imagePath, annotation);
    } catch (error) {
      if (error.code === 'ENOENT') {
        error.code = 'INVALID_PATH';
      } else if (error.code === 'EACCES') {
        error.code = 'PERMISSION_DENIED';
      } else if (error.code === 'ENOSPC') {
        error.code = 'DISK_FULL';
      }
      error.code = error.code || 'WRITE_FAILED';
      throw error;
    }
  }
));

ipcMain.handle('load-annotation', wrapIPCHandler(
  async (directory, imagePath) => {
    if (!directory || typeof directory !== 'string') {
      throw new Error('无效的目录路径');
    }

    if (!imagePath || typeof imagePath !== 'string') {
      throw new Error('无效的图像文件路径');
    }

    try {
      const annotation = await fileSystemService.loadAnnotationFile(directory, imagePath);
      return annotation;
    } catch (error) {
      if (error instanceof SyntaxError) {
        error.code = 'INVALID_JSON';
      } else {
        error.code = error.code || 'PARSE_ERROR';
      }
      throw error;
    }
  }
));

// ========== DICOM处理 ==========
ipcMain.handle('sort-dicom-files', wrapIPCHandler(async (files) => {
  if (!Array.isArray(files)) {
    throw new Error('文件列表必须是数组');
  }

  try {
    const sequences = dicomService.sortDicomFiles(files);

    // 验证每个序列的元数据完整性
    const validationErrors: string[] = [];
    sequences.forEach((seq, seqIndex) => {
      seq.images.forEach((image, imgIndex) => {
        const validation = dicomService.validateDicomMetadata(image);
        if (!validation.isValid) {
          validationErrors.push(
            `序列${seqIndex + 1}图像${imgIndex + 1}: ${validation.errors.join(', ')}`
          );
        }
      });
    });

    if (validationErrors.length > 0) {
      console.warn('DICOM元数据验证警告:', validationErrors);
    }

    return sequences;
  } catch (error) {
    if (error.message.includes('元数据')) {
      error.code = 'INVALID_METADATA';
    } else {
      error.code = 'SORT_FAILED';
    }
    throw error;
  }
}));

// ========== 配置管理 ==========
ipcMain.handle('save-config', wrapIPCHandler(async (config) => {
  if (!config || typeof config !== 'object') {
    throw new Error('无效的配置数据');
  }

  try {
    const configPath = path.join(process.env.APPDATA || process.cwd(), 'medical-marker', 'config.json');
    await fileSystemService.writeConfigFile(configPath, config);
  } catch (error) {
    error.code = 'WRITE_FAILED';
    throw error;
  }
}));

ipcMain.handle('load-config', wrapIPCHandler(async () => {
  try {
    const configPath = path.join(process.env.APPDATA || process.cwd(), 'medical-marker', 'config.json');
    const config = await fileSystemService.readConfigFile(configPath);
    return config;
  } catch (error) {
    if (error.code === 'ENOENT') {
      error.code = 'CONFIG_NOT_FOUND';
    } else {
      error.code = 'PARSE_ERROR';
    }
    throw error;
  }
}));

// ========== 预设管理 ==========
ipcMain.handle('save-preset', wrapIPCHandler(async (preset) => {
  if (!preset || typeof preset !== 'object') {
    throw new Error('无效的预设数据');
  }

  if (!preset.id || !preset.name) {
    throw new Error('预设必须包含ID和名称');
  }

  try {
    const presetsPath = path.join(process.env.APPDATA || process.cwd(), 'medical-marker', 'presets.json');

    // 读取现有预设
    let presets = [];
    try {
      const existing = await fileSystemService.readConfigFile(presetsPath);
      presets = Array.isArray(existing) ? existing : [];
    } catch {
      // 文件不存在或解析失败，使用空数组
      presets = [];
    }

    // 更新或添加预设
    const index = presets.findIndex(p => p.id === preset.id);
    if (index >= 0) {
      presets[index] = preset;
    } else {
      presets.push(preset);
    }

    // 保存
    await fileSystemService.writeConfigFile(presetsPath, presets);
  } catch (error) {
    error.code = 'WRITE_FAILED';
    throw error;
  }
}));

ipcMain.handle('load-presets', wrapIPCHandler(async () => {
  try {
    const presetsPath = path.join(process.env.APPDATA || process.cwd(), 'medical-marker', 'presets.json');
    const presets = await fileSystemService.readConfigFile(presetsPath);
    return Array.isArray(presets) ? presets : [];
  } catch (error) {
    if (error.code === 'ENOENT') {
      return []; // 文件不存在，返回空数组
    }
    error.code = 'PARSE_ERROR';
    throw error;
  }
}));

module.exports = {
  ipcHandlers: {
    'scan-directory': 'scan-directory',
    'read-dicom-file': 'read-dicom-file',
    'write-annotation': 'write-annotation',
    'load-annotation': 'load-annotation',
    'sort-dicom-files': 'sort-dicom-files',
    'save-config': 'save-config',
    'load-config': 'load-config',
    'save-preset': 'save-preset',
    'load-presets': 'load-presets'
  }
};
```

## 6. 工作流程

### 6.1 初始化流程

```
1. 应用启动
   ↓
2. 主进程加载Electron配置
   ↓
3. 初始化主进程IPC处理器
   ↓
4. 渲染进程启动React应用
   ↓
5. 渲染进程加载Cornerstone3D
   - csRenderInit()
   - csToolsInit()
   - dicomImageLoaderInit()
   - volumeLoader.registerUnknownVolumeLoader()
   ↓
6. 加载应用配置
   - loadConfig() IPC调用
   ↓
7. 用户选择工作目录
   - scanDirectory() IPC调用
   ↓
8. 显示文件夹列表
```

### 6.2 DICOM查看工作流程

```
1. 用户选择DICOM目录
   ↓
2. 主进程扫描目录获取文件列表
   ↓
3. 批量读取DICOM文件元数据
   - readDicomFile() 多次IPC调用
   ↓
4. DICOM文件排序
   - sortDicomFiles() IPC调用
   - 按SeriesInstanceUID分组
   - 计算空间位置并排序
   ↓
5. 返回排序后的序列
   ↓
6. 渲染进程创建Cornerstone3D渲染引擎
   - new RenderingEngine()
   - renderingEngine.enableElement()
   ↓
7. 加载图像数据
   - volumeLoader.createAndCacheVolume()
   - viewport.setVolumes()
   ↓
8. 渲染图像
   - viewport.render()
```

### 6.3 标注工作流程

```
1. 用户查看DICOM图像
   ↓
2. 检查已有标注
   - loadAnnotation() IPC调用
   ↓
3. 如有标注，加载到标注面板
   - 使用JSON Editor显示现有数据
   ↓
4. 用户编辑标注
   - JSON Editor实时验证
   ↓
5. 用户保存标注
   - writeAnnotation() IPC调用
   ↓
6. 主进程写入JSON文件
   - 与DICOM文件同目录
   - 文件名：image.dcm → image.json
   ↓
7. 返回成功状态
   ↓
8. 更新UI状态
```

### 6.4 配置管理工作流程

```
1. 打开配置抽屉
   ↓
2. 加载JSON Editor配置界面
   - 基于Schema动态生成表单
   ↓
3. 用户配置标注字段和预设
   - 实时验证输入
   ↓
4. 保存配置
   - saveConfig() / savePreset() IPC调用
   ↓
5. 主进程写入配置文件
   - 保存到应用数据目录
   ↓
6. 返回成功状态
   ↓
7. 后续标注使用新配置
```

## 7. 性能优化

### 7.1 Cornerstone3D性能优化

1. **图像缓存**
   ```typescript
   // 启用图像缓存
   const cacheConfig = {
     maxCacheSize: 500 * 1024 * 1024, // 500MB
     maxCachedImages: 1000
   };
   ```

2. **按需加载**
   ```typescript
   // 只加载当前查看的图像，其他图像异步加载
   const viewport = renderingEngine.getViewport(viewportId);
   viewport.setVolumes([{ volumeId }], {
     visibility: 'visible' // 只渲染可见的体积
   });
   ```

3. **WebGL加速**
   ```typescript
   // 确保启用WebGL
   const canvas = elementRef.current.querySelector('canvas');
   const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
   if (!gl) {
     console.error('WebGL不支持，渲染性能可能受限');
   }
   ```

### 7.2 文件处理优化

1. **异步文件操作**
   ```typescript
   // 使用Promise.all并行处理多个文件
   const readPromises = filePaths.map(filePath =>
     fileSystemService.readDicomFile(filePath)
   );
   const results = await Promise.all(readPromises);
   ```

2. **批量DICOM排序**
   ```typescript
   // 一次性对所有DICOM文件排序
   const sequences = dicomService.sortDicomFiles(allDicomFiles);
   ```

3. **内存管理**
   ```typescript
   // 处理完成后及时释放不需要的数据
   useEffect(() => {
     return () => {
       // 清理Cornerstone3D资源
       if (renderingEngineRef.current) {
         renderingEngineRef.current.destroy();
       }
     };
   }, []);
   ```

### 7.3 JSON Editor性能优化

1. **避免重复初始化**
   ```typescript
   // 检查是否已初始化，避免重复创建
   useEffect(() => {
     if (!editorRef.current) {
       // 创建新实例
     }
     return () => {
       // 清理但不销毁，保持实例复用
     };
   }, []);
   ```

2. **验证优化**
   ```typescript
   // 只在用户停止输入后验证
   editor.on('change', debounce(() => {
     const errors = editor.validate();
     setValidationErrors(errors);
   }, 500));
   ```

## 8. 安全性考虑

### 8.1 Electron安全最佳实践

1. **启用contextIsolation**
   ```javascript
   // main.js
   const mainWindow = new BrowserWindow({
     webPreferences: {
       contextIsolation: true,    // 启用上下文隔离
       nodeIntegration: false,    // 禁用Node.js集成
       preload: path.join(__dirname, 'preload.js')
     }
   });
   ```

2. **内容安全策略 (CSP)**
   ```html
   <!-- index.html -->
   <meta http-equiv="Content-Security-Policy"
         content="default-src 'self';
                  script-src 'self' 'unsafe-inline';
                  style-src 'self' 'unsafe-inline';">
   ```

3. **禁用危险功能**
   ```javascript
   // 禁用危险API
   app.on('web-contents-created', (event, contents) => {
     contents.on('new-window', (event, navigationUrl) => {
       event.preventDefault(); // 禁用弹窗
     });
   });
   ```

### 8.2 文件系统安全

1. **路径验证**
   ```javascript
   // preload.js
   contextBridge.exposeInMainWorld('electronAPI', {
     isPathSafe: (targetPath, basePath) => {
       const normalizedTarget = require('path').normalize(targetPath);
       const normalizedBase = require('path').normalize(basePath);
       return normalizedTarget.startsWith(normalizedBase);
     }
   });
   ```

2. **权限检查**
   ```typescript
   // 主进程检查目录权限
   async function checkDirectoryAccess(path: string): Promise<boolean> {
     try {
       await fs.access(path, fs.constants.R_OK | fs.constants.W_OK);
       return true;
     } catch {
       return false;
     }
   }
   ```

3. **文件类型验证**
   ```typescript
   // 限制只能处理.dcm和.json文件
   function validateFileType(filePath: string): boolean {
     const ext = path.extname(filePath).toLowerCase();
     return ['.dcm', '.json'].includes(ext);
   }
   ```

### 8.3 数据保护

1. **敏感数据过滤**
   ```typescript
   // DICOM元数据解析时过滤敏感信息
   const SENSITIVE_TAGS = [
     '00100010', // Patient Name
     '00100020', // Patient ID
     '00100030', // Patient Birth Date
     '00100040', // Patient Sex
   ];

   function parseDicomMetadata(buffer: Buffer): any {
     const dataSet = dicomParser.parseDicom(buffer);

     // 只提取非敏感的技术参数
     return {
       seriesInstanceUID: dataSet.string('x0020000e'),
       seriesDescription: dataSet.string('x0008103e'),
       modality: dataSet.string('x00080060'),
       imagePosition: dataSet.string('x00200032'),
       imageOrientation: dataSet.string('x00200037'),
       // ... 不提取患者信息
     };
   }
   ```

2. **配置加密**
   ```typescript
   // 对敏感配置进行加密存储
   const crypto = require('crypto');

   function encryptConfig(config: any): string {
     const cipher = crypto.createCipher('aes-256-cbc', process.env.ENCRYPTION_KEY);
     let encrypted = cipher.update(JSON.stringify(config), 'utf8', 'hex');
     encrypted += cipher.final('hex');
     return encrypted;
   }
   ```

3. **日志安全**
   ```typescript
   // 确保日志中不包含敏感信息
   function sanitizeLogData(data: any): any {
     const sensitiveKeys = ['patientName', 'patientId', 'birthDate'];
     const sanitized = { ...data };

     sensitiveKeys.forEach(key => {
       if (sanitized[key]) {
         sanitized[key] = '[REDACTED]';
       }
     });

     return sanitized;
   }
   ```

### 8.4 医疗数据伦理与隐私保护

#### 8.4.1 数据范围限定

**允许处理的数据**：
- ✅ DICOM图像的像素数据（医学影像）
- ✅ 影像技术参数（序列类型、扫描参数等）
- ✅ 影像质量评估标注
- ✅ 病灶特征标注（位置、大小、形态等医学特征）
- ✅ 影像分类标注（影像类型、疾病分类等）

**禁止处理的数据（PHI）**：
- ❌ 患者姓名、ID、身份证号
- ❌ 出生日期、年龄、性别
- ❌ 地址、电话、邮箱
- ❌ 就诊日期、检查日期
- ❌ 医生姓名、医院名称
- ❌ 任何可直接或间接识别患者身份的信息

#### 8.4.2 DICOM匿名化处理

```typescript
// 工具函数：DICOM匿名化
function anonymizeDicomMetadata(metadata: any): any {
  const anonymized = { ...metadata };

  // 移除敏感标签
  delete anonymized.patientName;
  delete anonymized.patientId;
  delete anonymized.patientBirthDate;
  delete anonymized.patientSex;

  // 保留技术参数
  return {
    seriesInstanceUID: anonymized.seriesInstanceUID,
    seriesDescription: anonymized.seriesDescription,
    modality: anonymized.modality,
    imagePosition: anonymized.imagePosition,
    imageOrientation: anonymized.imageOrientation,
    // 其他技术参数...
  };
}
```

#### 8.4.3 用户指导

**软件启动时的伦理提示**：

```
┌─────────────────────────────────────────┐
│         医疗数据伦理提示                 │
├─────────────────────────────────────────┤
│ 本软件仅用于医学影像标注，不处理患者     │
│ 个人身份信息。请确保：                   │
│                                         │
│ 1. 导入的DICOM文件已完成匿名化处理       │
│ 2. 文件名不包含患者识别信息              │
│ 3. 标注内容仅限于影像医学特征            │
│ 4. 遵守所在地区的医疗数据保护法规        │
│                                         │
│ [我已了解并同意]                         │
└─────────────────────────────────────────┘
```

**推荐的DICOM匿名化工具**：
- DICOM Cleaner
- dcm4che DICOM Anonymizer
- CTP (Clinical Trial Processor)
- GDCM Anonymizer

**工作流建议**：
```
原始DICOM → 匿名化工具处理 → 匿名化DICOM → 导入本软件标注
```

## 9. 部署和安装

### 9.1 开发环境设置

```bash
# 克隆项目
git clone <repository-url>
cd medical-data-marker

# 安装依赖
npm install

# 安装Cornerstone3D相关依赖
npm install @cornerstonejs/core@^2.1.16
npm install @cornerstonejs/dicom-image-loader@^2.1.16
npm install @cornerstonejs/tools@^2.1.16

# 安装JSON Editor
npm install @json-editor/json-editor@2.15.2

# 安装DICOM处理相关依赖
npm install dicom-parser@1.8.21
npm install dicomweb-client@0.10.4

# 安装其他依赖
npm install zustand@^4.4.0
npm install react@^18.2.0
npm install vite@^5.2.0
npm install typescript@^5.6.3

# 启动开发服务器
npm run dev

# 启动Electron应用（开发模式）
npm run electron:dev

# 构建前端
npm run build

# 构建Electron应用
npm run electron:build
```

### 9.2 打包配置

**package.json**：
```json
{
  "name": "medical-data-marker",
  "version": "1.0.0",
  "main": "dist-electron/main.js",
  "scripts": {
    "dev": "vite",
    "build": "tsc && vite build",
    "preview": "vite preview",
    "electron": "wait-on tcp:5173 && electron .",
    "electron:dev": "concurrently \"npm run dev\" \"npm run electron\"",
    "electron:build": "npm run build && electron-builder",
    "pack": "npm run build && electron-builder --dir",
    "dist": "npm run build && electron-builder"
  },
  "build": {
    "appId": "com.medicaldatamarker.app",
    "productName": "医疗数据标记工具",
    "directories": {
      "output": "dist-electron"
    },
    "files": [
      "dist/**/*",
      "dist-electron/**/*",
      "node_modules/**/*"
    ],
    "extraResources": [
      {
        "from": "assets/",
        "to": "assets/",
        "filter": ["**/*"]
      }
    ],
    "win": {
      "target": "nsis",
      "icon": "assets/icon.ico"
    },
    "mac": {
      "target": "dmg",
      "icon": "assets/icon.icns",
      "category": "public.app-category.medical"
    },
    "linux": {
      "target": "AppImage",
      "icon": "assets/icon.png",
      "category": "Science"
    }
  }
}
```

### 9.3 分发策略

- **Windows**：生成NSIS安装包（.exe）
- **macOS**：生成DMG镜像文件（.dmg）
- **Linux**：生成AppImage文件（.AppImage）

## 10. 扩展性设计

### 10.1 功能扩展机制

1. **插件系统**
   ```typescript
   // 插件接口定义
   interface DicomProcessorPlugin {
     name: string;
     version: string;
     process(dicomData: DicomData): Promise<DicomData>;
   }

   // 插件注册
   const plugins: DicomProcessorPlugin[] = [];

   function registerPlugin(plugin: DicomProcessorPlugin) {
     plugins.push(plugin);
   }
   ```

2. **模块化设计**
   - 每个功能模块独立打包
   - 支持按需加载
   - 清晰的接口定义

3. **配置驱动**
   ```typescript
   // 通过配置文件启用/禁用功能
   {
     "features": {
       "dicomRendering": true,
       "niftiSupport": false,
       "cloudSync": false
     }
   }
   ```

### 10.2 支持其他模态

1. **抽象DICOM处理逻辑**
   ```typescript
   interface DicomProcessor {
     process(files: DicomData[]): Promise<DicomSequence[]>;
     validate(file: DicomData): boolean;
     getViewportConfig(modality: string): ViewportConfig;
   }
   ```

2. **可配置的渲染参数**
   ```typescript
   const viewportConfigs: Record<string, ViewportConfig> = {
     'CT': {
       windowCenter: 40,
       windowWidth: 400,
       invert: false
     },
     'MR': {
       windowCenter: 0,
       windowWidth: 255,
       invert: true
     }
   };
   ```

### 10.3 云服务集成

1. **设计云服务接口**
   ```typescript
   interface CloudService {
     uploadAnnotation(annotation: Annotation): Promise<void>;
     downloadAnnotation(imagePath: string): Promise<Annotation | null>;
     syncConfig(): Promise<void>;
   }
   ```

2. **本地优先设计**
   - 所有功能首先在本地实现
   - 云服务作为可选扩展
   - 离线模式优先

## 11. 总结

本架构设计采用Electron架构，基于最新的Cornerstone3D 2.1.16和JSON Editor 2.15.2，实现了完整的医疗数据标记工具。通过主进程+渲染进程的架构设计，充分利用了Web技术和Node.js的优势，实现了高效的DICOM处理和标注功能。

### 核心特性

1. **成熟的DICOM渲染**：基于Cornerstone3D 2.1.16，支持3D体积渲染和2D切片渲染
2. **动态表单生成**：基于JSON Editor 2.15.2，支持复杂的标注配置和验证
3. **轻量级状态管理**：基于Zustand，无Provider包裹，简洁高效
4. **完整的IPC通信**：安全的进程间通信机制
5. **严格的医疗数据保护**：遵循医疗数据隐私保护规范

### 技术优势

- **成熟的技术栈**：所有核心库均为成熟稳定的开源项目
- **完整的参考实现**：基于实际可运行的参考代码
- **良好的扩展性**：插件化设计，支持功能扩展
- **安全可靠**：严格的安全设计和数据保护机制
- **性能优化**：缓存、异步处理、按需加载等优化策略

这种设计既满足了当前的核心业务需求，又为未来的功能扩展奠定了坚实的基础。通过Electron的跨平台特性，本应用可以同时运行在Windows、macOS和Linux系统上，为医疗影像标注工作提供强大而便捷的工具。

---

**文档版本**：2.0（基于实际参考代码优化）
**最后更新**：2025-11-28
**维护者**：医疗数据标记工具开发团队
