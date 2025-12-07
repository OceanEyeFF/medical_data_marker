# 医疗数据标记工具 - 阶段3标注功能实施计划

## 📋 项目概览

**项目名称**: 医疗数据标记工具
**阶段**: 3 - 标注功能开发
**技术栈**: Electron 39 + React 18 + TypeScript 5 + Cornerstone3D 4.12.6
**预计工期**: 6-8周
**开发团队**: 3-4人

## 🎯 阶段目标

### 主要目标
1. 实现完整的医学影像标注功能
2. 支持多种标注工具（测量、ROI、分割等）
3. 提供标注数据持久化存储
4. 支持标注导入导出（DICOM SR、JSON格式）
5. 实现标注管理和协作功能

### 成功标准
- [ ] 支持至少8种常用标注工具
- [ ] 标注数据可保存和加载
- [ ] 支持DICOM Structured Report导出
- [ ] 标注操作流畅，响应时间 < 100ms
- [ ] 支持多序列标注同步
- [ ] 通过至少10个DICOM测试用例验证

## 🏗️ 整体架构设计

### 新增模块结构

```
src/
├── main/
│   ├── services/
│   │   ├── annotationService.ts      # 标注数据服务
│   │   └── dicomSRService.ts         # DICOM SR处理服务
│   └── ipc/
│       └── annotationHandlers.ts     # 标注IPC处理
│
├── renderer/
│   ├── components/
│   │   ├── AnnotationPanel.tsx       # 标注工具面板
│   │   ├── AnnotationList.tsx        # 标注列表
│   │   ├── ToolSelector.tsx          # 工具选择器
│   │   └── AnnotationProperties.tsx  # 标注属性编辑
│   ├── stores/
│   │   ├── annotationStore.ts        # 标注状态管理
│   │   └── toolStore.ts             # 工具状态管理
│   ├── utils/
│   │   ├── annotationHelpers.ts      # 标注辅助函数
│   │   ├── annotationSerialization.ts # 标注序列化
│   │   └── dicomSRGenerator.ts       # DICOM SR生成器
│   └── hooks/
│       ├── useAnnotationTools.ts     # 标注工具Hook
│       └── useAnnotationPersistence.ts # 标注持久化Hook
│
└── types/
    ├── annotation.d.ts               # 标注类型定义
    ├── tool.d.ts                    # 工具类型定义
    └── dicomSR.d.ts                 # DICOM SR类型定义
```

### 技术架构图

```mermaid
graph TB
    subgraph "UI层"
        UI[AnnotationPanel]
        TS[ToolSelector]
        AL[AnnotationList]
        AP[AnnotationProperties]
    end

    subgraph "状态层"
        AS[annotationStore]
        TS[tileStore]
        DS[dicomStore]
    end

    subgraph "Cornerstone3D工具层"
        CT[Cornerstone Tools]
        AT[Annotation Tools]
        RM[Rendering Manager]
    end

    subgraph "数据层"
        ASER[annotationService]
        SR[DICOM SR Service]
        IPC[IPC Handlers]
    end

    UI --> AS
    TS --> TS
    AL --> AS
    AP --> AS

    AS --> CT
    TS --> CT
    CT --> AT
    AT --> RM

    AS --> ASER
    ASER --> SR
    SR --> IPC

    DS --> AS
```

## 📊 详细任务分解

### 阶段 3.1: 基础标注框架搭建 (1.5周)

#### 任务 3.1.1: 类型定义和接口设计
**目标**: 建立完整的TypeScript类型系统

**涉及文件**:
- `src/types/annotation.d.ts`
- `src/types/tool.d.ts`
- `src/types/dicomSR.d.ts`

**具体任务**:
1. 定义Annotation基础接口
```typescript
interface Annotation {
  id: string;
  toolName: string;
  label: string;
  visible: boolean;
  locked: boolean;
  color: string;
  textBox?: {
    hasMoved: boolean;
    worldPosition: Types.Point3;
  };
  data: any; // 具体工具数据
  metadata: {
    seriesInstanceUID: string;
    imageId: string;
    createdAt: Date;
    createdBy: string;
    modifiedAt: Date;
  };
}
```

2. 定义Tool接口
```typescript
interface Tool {
  id: string;
  name: string;
  icon: string;
  shortcut?: string;
  category: 'measurement' | 'roi' | 'label' | 'segmentation';
  configuration: Record<string, any>;
}
```

3. 定义DICOM SR结构
```typescript
interface DICOMSRContent {
  conceptNameCode: string;
  conceptIdCode: string;
  measuredValueSequence: any[];
  trackingIdentifier: string;
}
```

**预估工作量**: 2天
**验收标准**: 类型定义完整，通过TypeScript编译检查

#### 任务 3.1.2: 状态管理实现
**目标**: 实现Zustand状态管理

**涉及文件**:
- `src/renderer/stores/annotationStore.ts`
- `src/renderer/stores/toolStore.ts`

**具体任务**:
1. annotationStore设计
```typescript
interface AnnotationState {
  // 状态
  annotations: Map<string, Annotation>;
  selectedAnnotationId: string | null;
  visibleAnnotations: string[];
  toolGroups: Map<string, string[]>; // toolGroup -> annotationIds

  // 操作
  addAnnotation: (annotation: Annotation) => void;
  updateAnnotation: (id: string, updates: Partial<Annotation>) => void;
  deleteAnnotation: (id: string) => void;
  selectAnnotation: (id: string | null) => void;
  toggleAnnotationVisibility: (id: string) => void;
  setAnnotations: (annotations: Annotation[]) => void;
}
```

2. toolStore设计
```typescript
interface ToolState {
  activeToolId: string | null;
  tools: Tool[];
  setActiveTool: (toolId: string) => void;
  registerTool: (tool: Tool) => void;
  unregisterTool: (toolId: string) => void;
}
```

**预估工作量**: 3天
**验收标准**: 状态管理正常工作，支持所有CRUD操作

#### 任务 3.1.3: Cornerstone3D工具初始化
**目标**: 集成Cornerstone3D工具系统

**涉及文件**:
- `src/renderer/utils/cornerstoneToolsInit.ts` (新增)
- `src/renderer/hooks/useAnnotationTools.ts` (新增)

**具体任务**:
1. 工具初始化配置
```typescript
// 注册标注工具
import {
  LengthTool,
  RectangleROITool,
  CircleROITool,
  ProbeTool,
  AngleTool,
  BidirectionalTool,
  ArrowAnnotateTool,
  WindowLevelTool
} from '@cornerstonejs/tools';

// 初始化工具组
const toolGroupId = 'medicalViewerToolGroup';
addTool(LengthTool);
addTool(RectangleROITool);
addTool(CircleROITool);
// ... 注册其他工具

// 设置工具组
setToolActive(LengthTool.toolName, {
  bindings: [{ mouseButton: MouseBindings.Primary }]
});
```

2. 实现useAnnotationTools Hook
- 工具切换逻辑
- 标注创建/更新/删除
- 标注渲染管理

**预估工作量**: 3天
**验收标准**: 工具初始化成功，能够切换工具

### 阶段 3.2: 标注工具UI开发 (2周)

#### 任务 3.2.1: 标注工具面板
**目标**: 实现工具选择和配置UI

**涉及文件**:
- `src/renderer/components/AnnotationPanel.tsx`
- `src/renderer/components/ToolSelector.tsx`

**功能需求**:
1. 工具分类展示（测量、ROI、标签、分割）
2. 工具图标和快捷键显示
3. 当前活动工具高亮
4. 工具配置面板
5. 响应式设计，支持移动端

**UI设计**:
```typescript
// 工具面板布局
<div className="annotation-panel">
  <div className="tool-categories">
    <Category title="测量工具">
      <ToolButton tool="LengthTool" />
      <ToolButton tool="AngleTool" />
      <ToolButton tool="BidirectionalTool" />
    </Category>
    <Category title="ROI工具">
      <ToolButton tool="RectangleROITool" />
      <ToolButton tool="CircleROITool" />
      <ToolButton tool="EllipticalROITool" />
    </Category>
  </div>
</div>
```

**预估工作量**: 4天
**验收标准**: UI美观，工具切换流畅

#### 任务 3.2.2: 标注列表管理
**目标**: 实现标注列表和属性编辑

**涉及文件**:
- `src/renderer/components/AnnotationList.tsx`
- `src/renderer/components/AnnotationProperties.tsx`

**功能需求**:
1. 标注列表展示
   - 标注类型图标
   - 标注标签
   - 测量值
   - 创建时间
   - 可见性切换
   - 锁定状态

2. 属性编辑面板
   - 编辑标注标签
   - 修改颜色
   - 显示/隐藏切换
   - 锁定/解锁

3. 批量操作
   - 批量删除
   - 批量显示/隐藏
   - 批量导出

**UI设计**:
```typescript
<div className="annotation-list">
  {annotations.map(annotation => (
    <AnnotationItem
      key={annotation.id}
      annotation={annotation}
      onSelect={() => selectAnnotation(annotation.id)}
      onToggleVisibility={() => toggleVisibility(annotation.id)}
      onDelete={() => deleteAnnotation(annotation.id)}
    />
  ))}
</div>
```

**预估工作量**: 5天
**验收标准**: 列表展示完整，编辑功能正常

#### 任务 3.2.3: 右键菜单和快捷键
**目标**: 实现交互优化

**涉及文件**:
- `src/renderer/components/AnnotationContextMenu.tsx` (新增)
- `src/renderer/hooks/useAnnotationShortcuts.ts` (新增)

**功能需求**:
1. 右键菜单
   - 删除标注
   - 编辑属性
   - 复制标注
   - 导出单个标注

2. 快捷键支持
   - 1-9: 快速切换工具
   - Delete: 删除选中标注
   - Ctrl+Z: 撤销
   - Ctrl+Y: 重做
   - V: 显示/隐藏所有标注

**预估工作量**: 2天
**验收标准**: 快捷键响应正确，菜单功能完整

### 阶段 3.3: 标注数据管理 (1.5周)

#### 任务 3.3.1: 标注持久化存储
**目标**: 实现本地存储和同步

**涉及文件**:
- `src/main/services/annotationService.ts`
- `src/main/ipc/annotationHandlers.ts`
- `src/renderer/utils/annotationSerialization.ts`

**功能需求**:
1. 本地SQLite数据库存储
   - 标注数据表设计
   - 索引优化
   - 事务支持

2. 数据结构设计
```sql
CREATE TABLE annotations (
  id TEXT PRIMARY KEY,
  series_instance_uid TEXT,
  tool_name TEXT,
  label TEXT,
  data TEXT, -- JSON字符串
  color TEXT,
  visible INTEGER,
  locked INTEGER,
  created_at TEXT,
  created_by TEXT,
  modified_at TEXT
);
```

3. 数据同步机制
   - 自动保存（防丢失）
   - 版本控制
   - 冲突解决

**预估工作量**: 4天
**验收标准**: 数据可靠保存，支持多序列

#### 任务 3.3.2: 标注导入导出
**目标**: 支持标准格式

**涉及文件**:
- `src/renderer/utils/annotationSerialization.ts`
- `src/main/services/dicomSRService.ts`
- `src/main/utils/dicomSRGenerator.ts`

**功能需求**:
1. JSON格式导出/导入
   - 完整标注数据
   - 仅选中标注
   - 兼容性考虑

2. DICOM SR导出
   - 标准DICOM Structured Report
   - 支持测量结果编码
   - 包含图像引用

3. CSV导出（兼容Excel）
   - 测量值汇总
   - 统计数据

**预估工作量**: 4天
**验收标准**: 导出文件符合标准，可被其他系统读取

### 阶段 3.4: 高级功能开发 (2周)

#### 任务 3.4.1: 多序列标注同步
**目标**: 支持跨序列标注

**功能需求**:
1. 标注传播
   - 在多个序列中创建相同标注
   - 自动对齐位置
   - 同步修改

2. 视图同步
   - 多个视口同步滚动
   - 标注位置同步
   - 工具状态同步

**技术实现**:
```typescript
// 标注传播
async function propagateAnnotation(
  annotationId: string,
  targetSeriesUIDs: string[]
) {
  const annotation = getAnnotation(annotationId);
  const propagated = targetSeriesUIDs.map(uid => ({
    ...annotation,
    id: generateId(),
    metadata: {
      ...annotation.metadata,
      seriesInstanceUID: uid
    }
  }));
  addAnnotations(propagated);
}
```

**预估工作量**: 5天
**验收标准**: 标注同步准确，无偏移

#### 任务 3.4.2: 测量值统计和分析
**目标**: 提供数据分析功能

**功能需求**:
1. 统计面板
   - 测量值汇总
   - 最大/最小/平均值
   - 标准差
   - 分布图表

2. 趋势分析
   - 多时间点对比
   - 生长曲线
   - 变化率计算

3. 报告生成
   - PDF报告
   - 包含图像和测量值
   - 自定义模板

**预估工作量**: 5天
**验收标准**: 统计数据准确，报告格式规范

#### 任务 3.4.3: 协作功能
**目标**: 支持多用户协作

**功能需求**:
1. 用户管理
   - 用户识别
   - 权限控制
   - 操作日志

2. 实时同步
   - WebSocket连接
   - 冲突解决
   - 离线支持

**预估工作量**: 3天
**验收标准**: 多用户操作不冲突

### 阶段 3.5: 测试和优化 (1周)

#### 任务 3.5.1: 单元测试
**目标**: 保证代码质量

**测试覆盖**:
- annotationStore状态管理 (90%+)
- 工具初始化逻辑 (90%+)
- 数据序列化/反序列化 (90%+)
- DICOM SR生成 (90%+)

**预估工作量**: 3天

#### 任务 3.5.2: 集成测试
**目标**: 验证功能完整性

**测试用例**:
1. 基础标注流程
   - 创建标注 → 编辑 → 删除
   - 保存 → 加载
   - 导出 → 导入

2. 复杂场景
   - 大数据量性能（1000+标注）
   - 快速切换工具
   - 多序列标注

3. 兼容性测试
   - 不同DICOM格式
   - 不同操作系统

**预估工作量**: 2天

#### 任务 3.5.3: 性能优化
**目标**: 提升用户体验

**优化点**:
1. 渲染性能
   - 虚拟化长列表
   - 标注缓存
   - 懒加载

2. 内存优化
   - 及时释放资源
   - 大型标注数据处理
   - 垃圾回收优化

3. 响应速度
   - 工具切换 < 50ms
   - 标注创建 < 100ms
   - 数据保存 < 200ms

**预估工作量**: 2天

## 📅 开发时间线

### 里程碑计划

| 里程碑 | 时间节点 | 主要交付物 | 验收标准 |
|--------|----------|------------|----------|
| M1 - 基础框架 | 第1.5周 | 类型定义、状态管理、工具初始化 | 工具可切换，状态正常 |
| M2 - UI完成 | 第3.5周 | 工具面板、标注列表、属性编辑 | UI完整，交互流畅 |
| M3 - 数据管理 | 第5周 | 本地存储、导入导出 | 数据可靠，格式标准 |
| M4 - 高级功能 | 第7周 | 多序列同步、统计分析 | 功能完整，性能达标 |
| M5 - 测试完成 | 第8周 | 测试报告、优化文档 | 测试覆盖率>85% |

### 周度计划

**第1周**:
- 类型定义设计
- annotationStore实现
- Cornerstone3D工具注册

**第2周**:
- toolStore实现
- 工具面板开发
- 工具切换逻辑

**第3周**:
- 标注列表UI
- 属性编辑面板
- 右键菜单

**第4周**:
- 快捷键支持
- 数据持久化
- SQLite集成

**第5周**:
- JSON导入导出
- DICOM SR生成
- 数据同步机制

**第6周**:
- 多序列标注同步
- 视图同步
- 标注传播

**第7周**:
- 统计分析功能
- 报告生成
- 协作功能

**第8周**:
- 测试和优化
- 文档编写
- 发布准备

## 💰 工作量评估

### 人力投入
- **前端开发**: 2人 × 8周 = 16人周
- **后端开发**: 1人 × 4周 = 4人周
- **测试**: 1人 × 2周 = 2人周
- **UI设计**: 0.5人 × 3周 = 1.5人周
- **总计**: 23.5人周 ≈ 6人 × 4周

### 技术难点

#### 难点1: Cornerstone3D工具集成
**描述**: 需要深入理解Cornerstone3D工具系统，实现自定义工具注册和交互

**解决方案**:
- 详细阅读Cornerstone3D官方文档和示例
- 参考官方工具实现方式
- 先实现基础工具，再扩展高级功能
- 建立工具抽象层，降低耦合度

**预估工期**: 1周
**风险等级**: 中等

#### 难点2: DICOM SR标准实现
**描述**: DICOM Structured Report格式复杂，需要精确实现标准

**解决方案**:
- 研究DICOM PS3.3标准文档
- 使用现有DICOM SR库（如dicom-parser）
- 参考OHIF Viewer的实现
- 进行多系统互操作性测试

**预估工期**: 1.5周
**风险等级**: 高

#### 难点3: 多序列标注同步
**描述**: 需要精确的空间对齐和坐标转换

**解决方案**:
- 利用DICOM空间位置信息
- 使用Cornerstone3D的空间变换API
- 建立标注坐标系映射
- 实现标注传播算法

**预估工期**: 1周
**风险等级**: 中等

#### 难点4: 性能优化
**描述**: 大量标注数据的渲染和管理

**解决方案**:
- 实现虚拟化列表
- 优化标注缓存策略
- 使用Web Workers处理计算密集型任务
- 进行压力测试和性能调优

**预估工期**: 1周
**风险等级**: 中等

## 🔍 质量保证

### 代码质量
1. **TypeScript严格模式**: 100%类型覆盖
2. **ESLint + Prettier**: 统一代码风格
3. **单元测试**: 覆盖率 > 85%
4. **代码审查**: 所有PR必须审查

### 功能质量
1. **自动化测试**: 关键流程100%覆盖
2. **手动测试**: 完整测试用例库
3. **兼容性测试**: 多操作系统、多DICOM格式
4. **性能测试**: 响应时间、内存使用

### 用户体验
1. **界面一致性**: 遵循设计规范
2. **操作流畅性**: 无明显卡顿
3. **错误处理**: 友好的错误提示
4. **帮助文档**: 完整的使用指南

## 📦 依赖管理

### 新增依赖

#### 生产依赖
```json
{
  "@types/sqlite3": "^5.1.0",
  "sqlite3": "^5.1.0",
  "uuid": "^9.0.0",
  "date-fns": "^2.30.0"
}
```

#### 开发依赖
```json
{
  "@testing-library/react": "^14.0.0",
 "@testing-library/jest-dom": "^6.0.0",
"@types/uuid": "^9.0.0",
"jsdom": "^23.0.0"
}
```

### 版本锁定
- 所有新依赖锁定小版本号
- 定期更新依赖（每月一次）
- 重大版本升级前进行充分测试

## 🚀 部署和发布

### 构建流程
1. **开发环境**: `npm run dev`
2. **测试构建**: `npm run build`
3. **打包**: `npm run electron:build`
4. **签名**: 代码签名（生产环境）
5. **发布**: GitHub Releases

### 版本管理
- 遵循语义化版本（SemVer）
- 主版本.次版本.修订版本
- 每次发布生成Git标签
- 维护CHANGELOG.md

## 📚 文档计划

### 开发文档
1. **架构设计文档**: 模块划分、数据流、接口定义
2. **API文档**: IPC接口、组件接口、Hook文档
3. **工具开发指南**: 如何添加新工具、自定义渲染
4. **标注数据格式**: JSON、DICOM SR规范

### 用户文档
1. **快速开始**: 5分钟上手指南
2. **工具使用手册**: 每种工具的详细说明
3. **最佳实践**: 标注规范、效率技巧
4. **FAQ**: 常见问题解答

### 维护文档
1. **部署指南**: 环境搭建、配置说明
2. **故障排除**: 常见问题和解决方案
3. **性能调优**: 系统优化建议
4. **贡献指南**: 代码规范、提交流程

## 🔐 安全考虑

### 数据安全
1. **本地存储加密**: 敏感标注数据加密存储
2. **访问控制**: 用户权限管理
3. **审计日志**: 操作记录和追踪

### 传输安全
1. **HTTPS**: 所有网络通信使用HTTPS
2. **证书验证**: 严格的证书校验
3. **数据校验**: 导入数据完整性检查

## 📊 成功指标

### 功能指标
- [ ] 支持8+种标注工具
- [ ] 标注创建/编辑/删除成功率 > 99%
- [ ] DICOM SR导出符合DICOM标准
- [ ] 多序列标注同步准确率 > 98%

### 性能指标
- [ ] 工具切换时间 < 50ms
- [ ] 标注渲染帧率 > 30fps
- [ ] 1000个标注加载时间 < 2s
- [ ] 内存使用 < 500MB（典型场景）

### 质量指标
- [ ] 测试覆盖率 > 85%
- [ ] 零关键Bug
- [ ] 代码审查通过率 100%
- [ ] 文档完整性 100%

### 用户体验指标
- [ ] 新用户5分钟内完成首次标注
- [ ] 用户满意度评分 > 4.5/5
- [ ] 功能发现率 > 80%
- [ ] 操作成功率 > 95%

## 🎓 培训计划

### 开发者培训
1. **Cornerstone3D深度培训**: 3天
2. **DICOM标准培训**: 2天
3. **Electron安全培训**: 1天
4. **代码审查流程**: 0.5天

### 测试人员培训
1. **DICOM测试方法**: 1天
2. **自动化测试工具**: 1天
3. **性能测试方法**: 0.5天

## 🔄 后续规划

### 阶段4预览
1. **AI辅助标注**: 深度学习自动分割
2. **3D标注**: 体积渲染和3D测量
3. **云端协作**: 多人实时协作
4. **高级分析**: 量化分析工具

### 长期愿景
1. **标准化**: 符合DICOM标准，支持PACS集成
2. **平台化**: 支持Web版本
3. **生态化**: 插件系统、第三方集成
4. **智能化**: AI辅助诊断

## 📞 联系方式

**项目负责人**: [待定]
**技术负责人**: [待定]
**质量负责人**: [待定]

**外部支持**:
- Cornerstone3D社区: https://github.com/cornerstonejs/cornerstone3D
- DICOM标准组织: https://www.dicomstandard.org/
- OHIF社区: https://ohif.org/

---

**文档版本**: v1.0
**最后更新**: 2025-12-07
**下次评审**: 2025-12-14
