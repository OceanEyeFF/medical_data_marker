# UI优化改动方案文档

> **创建日期**: 2026-01-29
> **版本**: v1.0.0
> **状态**: 📋 待复查
> **目标分辨率**: 1600x900

---

## 📋 目录

- [改动概述](#改动概述)
- [优化目标](#优化目标)
- [详细改动方案](#详细改动方案)
  - [改动1: 中间面板标题栏显示病例名](#改动1-中间面板标题栏显示病例名)
  - [改动2: ImageNavigator从中间移到左侧](#改动2-imagenavigator从中间移到左侧)
  - [改动3: 右侧标注面板标题简化](#改动3-右侧标注面板标题简化)
  - [改动4: 布局测试更新](#改动4-布局测试更新)
- [改动效果对比](#改动效果对比)
- [复查清单](#复查清单)
- [风险评估](#风险评估)
- [实施计划](#实施计划)

---

## 改动概述

### 核心问题

当前1600x900分辨率下，中间DICOM查看器的屏占比不足：
- DICOM查看器高度仅**388px** (占主内容区的46%)
- 病例名称在右侧重复显示，信息冗余
- ImageNavigator占用中间400px高度，但使用频率相对较低

### 解决方案

1. **病例名称移至中间标题栏** - 减少信息重复，右侧更简洁
2. **ImageNavigator移至左侧顶部** - 释放中间400px空间，查看器高度翻倍
3. **统一导航功能** - 序列选择与文件浏览在左侧集中，操作更流畅

---

## 优化目标

### 量化指标

| 指标 | 改动前 | 改动后 | 提升幅度 |
|------|--------|--------|----------|
| **DICOM查看器高度** | 388px | 788px | **+103%** 🎯 |
| **中间面板空间利用率** | 46% | 93% | **+47%** 🎯 |
| **信息重复** | 病例名2次 | 病例名1次 | **-50%** 🎯 |
| **左侧面板功能密度** | 单一 | 双重 | 更高效 🎯 |

### 用户体验改善

- ✅ 医学影像查看面积翻倍，细节更清晰
- ✅ 减少视线跳转，病例信息集中展示
- ✅ 操作流程更顺畅（导航和浏览在左侧统一）
- ✅ 界面更简洁，减少视觉噪音

---

## 详细改动方案

### 改动1: 中间面板标题栏显示病例名

#### 📍 涉及文件
- `src/renderer/components/MainLayout.tsx`

#### 📍 改动位置
- **行号**: 543-568
- **代码块**: 中间面板的`panel-header`

#### 📝 当前代码

```tsx
{/* 查看器标题栏 */}
<div className="panel-header bg-gray-900 border-b border-gray-700 px-4 py-3">
  <div className="flex items-center justify-between">
    <h2 className="text-lg font-semibold text-white">DICOM 查看器</h2>
    {selectedLocalFile ? (
      <div className="flex items-center gap-3">
        {loading && (
          <div className="flex items-center text-sm text-blue-400">
            <svg className="animate-spin -ml-1 mr-2 h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            处理中...
          </div>
        )}
        <div className="text-sm text-gray-300">
          {selectedLocalFile.name}
        </div>
      </div>
    ) : selectedSequence ? (
      <div className="text-sm text-gray-300">
        {selectedSequence.seriesDescription}
      </div>
    ) : null}
  </div>
</div>
```

#### ✨ 修改后代码

```tsx
{/* 查看器标题栏 */}
<div className="panel-header bg-gray-900 border-b border-gray-700 px-4 py-3">
  <div className="flex items-center justify-between">
    <h2 className="text-lg font-semibold text-white">
      DICOM 查看器
      {/* 🆕 新增：显示病例名称 */}
      {selectedCasePath && (
        <span className="text-sm font-normal text-gray-400 ml-3">
          - {selectedCasePath.split('/').pop()}
        </span>
      )}
    </h2>
    {/* 保留：序列描述信息 */}
    {selectedSequence && (
      <div className="text-sm text-gray-300">
        {selectedSequence.seriesDescription}
      </div>
    )}
  </div>
</div>
```

#### ✅ 改动说明

1. **新增内容**：在标题中添加病例名称显示
2. **显示格式**：`DICOM 查看器 - 1.124.12321.2313`
3. **样式设计**：使用灰色、小字体、正常粗细，与标题区分
4. **条件渲染**：只在有病例路径时显示
5. **简化逻辑**：移除本地文件相关代码（已在阶段4禁用）

#### 🎯 预期效果

- 用户在中间面板即可看到当前病例名
- 减少在右侧查看病例名的需求
- 标题栏信息更完整

#### ⚠️ 注意事项

- 需要验证`selectedCasePath`的可用性
- 病例名过长时可能需要截断处理
- 确保与序列描述不冲突（使用flexbox布局）

---

### 改动2: ImageNavigator从中间移到左侧

#### 📍 涉及文件
- `src/renderer/components/MainLayout.tsx`

#### 📍 改动位置A: 从中间移除

- **行号**: 633-641
- **代码块**: 中间面板底部的ImageNavigator

#### 📝 需要删除的代码

```tsx
{/* ✨ 阶段4: 布局优化 - 简化图像导航器显示逻辑 */}
{sequences.length > 0 && (
  <ImageNavigator
    sequences={sequences}
    selectedSequence={selectedSequence}
    onSequenceChange={handleSequenceChange}
    onImageIndexChange={handleImageIndexChange}
  />
)}
```

#### 📍 改动位置B: 添加到左侧

- **行号**: 440-443
- **代码块**: 左侧面板`left-panel`的开头

#### ✨ 需要添加的代码

```tsx
<div className={`left-panel bg-white border-r border-gray-200 flex flex-col
                 transition-all duration-300 ease-in-out overflow-hidden
                 ${isLeftPanelVisible ? 'w-80 opacity-100' : 'w-0 opacity-0'}`}>

  {/* 🆕 新增：ImageNavigator区域 */}
  {sequences.length > 0 && (
    <div className="image-navigator-section border-b border-gray-200 flex-shrink-0">
      <ImageNavigator
        sequences={sequences}
        selectedSequence={selectedSequence}
        onSequenceChange={handleSequenceChange}
        onImageIndexChange={handleImageIndexChange}
      />
    </div>
  )}

  {/* ✨ 阶段4: 布局优化 - 标签页导航 (条件渲染) */}
  {FEATURE_FLAGS.ENABLE_LOCAL_FILE_MODE && (
    <div className="tab-nav bg-gray-50 border-b border-gray-200 flex">
      {/* ... 原有标签页代码 */}
    </div>
  )}

  {/* ✨ 阶段4: 布局优化 - 标签页内容 (简化) */}
  <div className="tab-content flex-1 overflow-hidden">
    {/* ... 原有FileBrowser代码 */}
  </div>
</div>
```

#### ✅ 改动说明

1. **删除操作**：从中间面板底部移除ImageNavigator组件
2. **添加操作**：在左侧面板顶部添加ImageNavigator
3. **布局调整**：
   - 使用`flex-shrink-0`防止被压缩
   - 添加底部边框与文件浏览器分隔
   - 保持条件渲染（只在有序列时显示）
4. **顺序设计**：ImageNavigator → 标签页导航 → 文件浏览器

#### 🎯 预期效果

- 中间DICOM查看器高度从388px增加到788px（+400px）
- 左侧面板功能更集中（序列选择+文件浏览）
- 操作流程更顺畅（都在左侧完成）

#### ⚠️ 注意事项

1. **高度问题**：
   - ImageNavigator当前高度400px
   - 左侧面板总高度844px
   - 剩余444px给文件浏览器，需验证是否足够

2. **滚动处理**：
   - 如果序列很多，ImageNavigator内部需要滚动
   - 文件浏览器也需要独立滚动
   - 两者需要各自的`overflow-auto`

3. **折叠行为**：
   - 左侧面板折叠时，ImageNavigator也会隐藏
   - 需要考虑用户是否能接受这个交互

4. **响应式**：
   - 需要验证在最小分辨率1024x768下的表现
   - 可能需要调整ImageNavigator高度

---

### 改动3: 右侧标注面板标题简化

#### 📍 涉及文件
- `src/renderer/components/MainLayout.tsx`

#### 📍 改动位置
- **行号**: 654-662
- **代码块**: 右侧面板的`panel-header`

#### 📝 当前代码

```tsx
<aside className="right-panel flex-1 max-w-[600px] bg-gray-50 border-l border-gray-200 flex flex-col">
  <div className="panel-header bg-white border-b border-gray-200 px-4 py-3">
    <h2 className="text-lg font-semibold text-gray-800">病例标注</h2>
    {selectedCasePath && (
      <p className="text-xs text-gray-500 mt-1 truncate" title={selectedCasePath}>
        {selectedCasePath.split('/').pop()}
      </p>
    )}
  </div>
  <div className="panel-content flex-1 overflow-hidden p-4">
    {/* ... */}
  </div>
</aside>
```

#### ✨ 修改后代码

```tsx
<aside className="right-panel flex-1 max-w-[600px] bg-gray-50 border-l border-gray-200 flex flex-col">
  <div className="panel-header bg-white border-b border-gray-200 px-4 py-3">
    <h2 className="text-lg font-semibold text-gray-800">病例标注</h2>
    {/* 🗑️ 删除：冗余的病例名显示 */}
  </div>
  <div className="panel-content flex-1 overflow-hidden p-4">
    {/* ... */}
  </div>
</aside>
```

#### ✅ 改动说明

1. **删除内容**：移除右侧面板标题中的病例名称显示
2. **简化原因**：病例名已在中间标题栏显示，无需重复
3. **空间释放**：虽然只节省约20px高度，但视觉更简洁

#### 🎯 预期效果

- 右侧标注面板标题更简洁
- 减少信息重复，避免视觉干扰
- 标注表单获得更多垂直空间（虽然很少）

#### ⚠️ 注意事项

- 确保用户仍能方便地看到当前病例名（通过中间标题栏）
- 可能需要用户适应期（习惯新的信息位置）

---

### 改动4: 布局测试更新

#### 📍 涉及文件
- `tests/unit/layoutCalculation.test.ts`

#### 📍 改动位置
- **行号**: 87-104（需要修改的测试）
- **行号**: 新增测试（左侧面板高度分配）

#### 📝 需要修改的测试

**测试1: 删除或更新"DICOM查看器高度计算 (有ImageNavigator)"**

```typescript
// ❌ 删除或注释掉这个测试
it('DICOM查看器高度计算 (有ImageNavigator)', () => {
  const contentAreaHeight = WINDOW_HEIGHT - HEADER_HEIGHT;
  const viewerAreaHeight = contentAreaHeight;

  const dicomViewerHeight = viewerAreaHeight - PANEL_HEADER_HEIGHT - IMAGE_NAVIGATOR_HEIGHT;

  expect(dicomViewerHeight).toBe(388);
  // ...
});
```

**修改为：**

```typescript
// ✅ 更新测试说明
it('DICOM查看器高度计算 (ImageNavigator已移至左侧)', () => {
  const contentAreaHeight = WINDOW_HEIGHT - HEADER_HEIGHT;
  const viewerAreaHeight = contentAreaHeight;

  // ✨ ImageNavigator已移至左侧，中间面板不再包含
  const dicomViewerHeight = viewerAreaHeight - PANEL_HEADER_HEIGHT;

  expect(dicomViewerHeight).toBe(788);

  console.log('💡 [1600x900] DICOM查看器高度 (ImageNavigator在左侧):');
  console.log(`  查看器区域总高度: ${viewerAreaHeight}px`);
  console.log(`  - 查看器标题栏: ${PANEL_HEADER_HEIGHT}px`);
  console.log(`  - DICOM查看器: ${dicomViewerHeight}px`);
  console.log(`  ✨ ImageNavigator已移至左侧面板`);
});
```

#### ✨ 需要新增的测试

**测试2: 左侧面板高度分配**

```typescript
describe('左侧面板布局', () => {
  it('左侧面板高度分配 (包含ImageNavigator)', () => {
    const contentAreaHeight = WINDOW_HEIGHT - HEADER_HEIGHT;
    const leftPanelHeight = contentAreaHeight; // 整个主内容区高度

    // 左侧面板结构（从上到下）：
    // - ImageNavigator: IMAGE_NAVIGATOR_HEIGHT (400px)
    // - 文件浏览器: flex-1 (自适应剩余空间)
    const fileBrowserHeight = leftPanelHeight - IMAGE_NAVIGATOR_HEIGHT;

    expect(leftPanelHeight).toBe(844);
    expect(fileBrowserHeight).toBe(444);

    console.log('💡 [1600x900] 左侧面板高度分配:');
    console.log(`  左侧面板总高度: ${leftPanelHeight}px`);
    console.log(`  - ImageNavigator: ${IMAGE_NAVIGATOR_HEIGHT}px (47.4%)`);
    console.log(`  - 文件浏览器: ${fileBrowserHeight}px (52.6%)`);

    // 验证文件浏览器高度足够
    expect(fileBrowserHeight).toBeGreaterThan(400); // 至少400px
  });

  it('验证左侧面板空间足够显示内容', () => {
    const fileBrowserMinHeight = 400; // 文件浏览器最小高度
    const leftPanelHeight = WINDOW_HEIGHT - HEADER_HEIGHT;
    const availableHeight = leftPanelHeight - IMAGE_NAVIGATOR_HEIGHT;

    expect(availableHeight).toBeGreaterThanOrEqual(fileBrowserMinHeight);

    console.log('✅ 文件浏览器空间验证通过');
  });
});
```

#### ✅ 改动说明

1. **测试更新**：
   - 修改DICOM查看器高度测试（388px → 788px）
   - 更新测试说明反映新的布局结构

2. **新增测试**：
   - 左侧面板高度分配测试
   - 验证文件浏览器剩余空间是否足够

3. **测试覆盖**：
   - 确保新布局的空间计算正确
   - 验证各区域高度满足最小要求

#### 🎯 预期效果

- 测试用例反映真实布局结构
- 所有测试通过，验证布局计算正确
- 为未来布局调整提供回归测试

#### ⚠️ 注意事项

- 需要同时更新测试文档注释
- 确保测试描述清晰准确
- 考虑添加快照测试（如果有必要）

---

## 改动效果对比

### 布局对比图

#### 改动前 (1600x900)

```
┌────────────────────────────────────────────────────────────┐
│ 顶部标题栏: 56px                                           │
├──────────────┬─────────────────────────┬───────────────────┤
│ 左侧面板     │ 中间DICOM查看器         │ 右侧标注面板      │
│ 320px        │ 853px                   │ 427px             │
│              │                         │                   │
│              ├─────────────────────────┤                   │
│              │ 标题: DICOM查看器       │ 标题: 病例标注    │
│ 文件浏览器   │ 56px                    │ 病例名: XXX       │
│ 844px        │                         │ 56px + 20px       │
│              ├─────────────────────────┤                   │
│              │                         │                   │
│              │ DicomViewer主体         │                   │
│              │ 388px ⚠️ 较小          │ 标注表单          │
│              │ (屏占比: 46%)           │ 768px             │
│              │                         │                   │
│              ├─────────────────────────┤                   │
│              │ ImageNavigator          │                   │
│              │ 400px                   │                   │
└──────────────┴─────────────────────────┴───────────────────┘

问题：
❌ DICOM查看器只有388px，影像显示不够大
❌ 病例名称重复显示（右侧标题+中间无显示）
❌ ImageNavigator占用中间400px但使用频率不高
❌ 中间面板空间利用率仅46%
```

#### 改动后 (1600x900)

```
┌────────────────────────────────────────────────────────────┐
│ 顶部标题栏: 56px                                           │
├──────────────┬─────────────────────────┬───────────────────┤
│ 左侧面板     │ 中间DICOM查看器         │ 右侧标注面板      │
│ 320px        │ 853px                   │ 427px             │
├──────────────┼─────────────────────────┼───────────────────┤
│ Image        │ 标题: DICOM查看器       │ 标题: 病例标注    │
│ Navigator    │ - 病例名: XXX ✅        │ (简化) ✅         │
│ 400px        │ 56px                    │ 56px              │
├──────────────┼─────────────────────────┼───────────────────┤
│              │                         │                   │
│              │                         │                   │
│ 文件浏览器   │ DicomViewer主体         │                   │
│ 444px        │ 788px ✅ 翻倍!         │ 标注表单          │
│              │ (屏占比: 93%)           │ 788px             │
│              │                         │                   │
│              │                         │                   │
└──────────────┴─────────────────────────┴───────────────────┘

优势：
✅ DICOM查看器高度翻倍（388px → 788px，+103%）
✅ 病例名称统一显示在中间标题栏，无重复
✅ ImageNavigator移至左侧，与文件浏览功能集中
✅ 中间面板空间利用率提升至93%（+47%）
✅ 左侧面板功能密度提高（导航+浏览）
```

### 数据对比表

| 区域 | 改动前 | 改动后 | 变化 | 说明 |
|------|--------|--------|------|------|
| **中间DICOM查看器高度** | 388px | 788px | **+400px (+103%)** | 🎯 核心提升 |
| **中间面板空间利用率** | 46% | 93% | **+47%** | 🎯 效率提升 |
| **左侧ImageNavigator** | - | 400px | **新增** | 🆕 功能移入 |
| **左侧文件浏览器高度** | 844px | 444px | -400px | ⚠️ 需验证 |
| **右侧标题栏高度** | 76px | 56px | -20px | ✅ 简化 |
| **病例名显示次数** | 1次(右) | 1次(中) | 位置变化 | ✅ 更合理 |

---

## 复查清单

### ✅ 代码层面复查

#### 1. MainLayout.tsx 文件结构验证

- [ ] **改动1**: 确认第543-568行是中间面板标题栏位置
- [ ] **改动1**: 验证`selectedCasePath`变量在当前作用域可用
- [ ] **改动1**: 检查JSX语法正确性（特殊字符转义、闭合标签等）
- [ ] **改动2**: 确认第633-641行是ImageNavigator当前位置
- [ ] **改动2**: 确认第440-443行是左侧面板开头位置
- [ ] **改动2**: 验证删除ImageNavigator后不会影响其他组件
- [ ] **改动2**: 验证左侧添加ImageNavigator的嵌套层级正确
- [ ] **改动3**: 确认第654-662行是右侧面板标题位置
- [ ] **改动3**: 验证删除病例名显示后不影响布局

#### 2. 组件依赖检查

- [ ] 验证`ImageNavigator`组件的props接口
- [ ] 确认`sequences`, `selectedSequence`等状态变量可用
- [ ] 检查`handleSequenceChange`, `handleImageIndexChange`回调函数存在
- [ ] 验证条件渲染逻辑（`sequences.length > 0`）正确

#### 3. 样式类名验证

- [ ] `image-navigator-section` - 新增类名，确保样式生效
- [ ] `flex-shrink-0` - 防止ImageNavigator被压缩
- [ ] `border-b border-gray-200` - 边框分隔线
- [ ] `overflow-hidden` 与 `overflow-auto` 的使用场景

#### 4. TypeScript类型检查

- [ ] 运行`npm run type-check`确保无类型错误
- [ ] 确认所有变量类型推断正确
- [ ] 检查可选链操作符使用（`selectedCasePath?.split`）

### ✅ 功能层面复查

#### 1. 交互逻辑验证

- [ ] 病例选择后，中间标题栏能正确显示病例名
- [ ] ImageNavigator在左侧能正常响应序列切换
- [ ] 图像索引变化能正确传递到DicomViewer
- [ ] 左侧面板折叠时，ImageNavigator也会隐藏

#### 2. 边缘情况测试

- [ ] `selectedCasePath`为空时，标题栏不显示额外内容
- [ ] `sequences`为空数组时，不显示ImageNavigator
- [ ] 病例名特别长时的显示效果（是否需要截断）
- [ ] 多个序列时，ImageNavigator滚动是否正常

#### 3. 响应式布局检查

- [ ] 1600x900分辨率下的布局正确
- [ ] 1920x1080分辨率下的布局正确
- [ ] 1024x768最小分辨率下的布局可用
- [ ] 左侧面板折叠/展开动画流畅

### ✅ 测试层面复查

#### 1. 单元测试更新

- [ ] 修改"DICOM查看器高度计算"测试（388→788）
- [ ] 新增"左侧面板高度分配"测试
- [ ] 新增"文件浏览器空间验证"测试
- [ ] 确保所有测试描述准确

#### 2. 测试运行验证

- [ ] 运行`npm test -- --run tests/unit/layoutCalculation.test.ts`
- [ ] 确保所有测试通过
- [ ] 检查测试输出日志正确

#### 3. 集成测试考虑

- [ ] 是否需要添加端到端测试
- [ ] 是否需要视觉回归测试（截图对比）

### ✅ 文档层面复查

#### 1. 注释更新

- [ ] 在改动代码处添加`🆕`或`✨`标记
- [ ] 更新相关组件的JSDoc注释
- [ ] 在删除代码处添加`🗑️`注释说明原因

#### 2. 文档同步

- [ ] 更新`CLAUDE.md`中的布局说明
- [ ] 更新`README.md`（如果涉及用户可见变化）
- [ ] 创建变更日志条目

---

## 风险评估

### 🔴 高风险项

#### 1. 左侧面板空间不足

**风险描述**：
- ImageNavigator占用400px后，文件浏览器仅剩444px
- 如果文件列表很长，可能显示不完整
- 用户体验可能下降

**缓解措施**：
- ✅ 确保文件浏览器有独立滚动条
- ✅ 考虑为ImageNavigator添加折叠功能
- ✅ 在最小分辨率下可能需要调整ImageNavigator高度
- ⚠️ 观察用户反馈，必要时提供配置选项

**验证方法**：
```bash
# 测试大量文件列表的滚动性能
# 测试ImageNavigator多序列的滚动性能
```

#### 2. 用户习惯改变

**风险描述**：
- 用户习惯在右侧看病例名
- ImageNavigator位置变化可能造成困惑
- 学习成本

**缓解措施**：
- ✅ 病例名移至更醒目的中间标题栏
- ✅ ImageNavigator仍在视线左侧，符合从左到右的操作流程
- ⚠️ 考虑添加首次使用提示
- ⚠️ 提供选项让用户切换回旧布局（可选）

### 🟡 中风险项

#### 1. ImageNavigator高度固定

**风险描述**：
- 当前ImageNavigator高度固定400px
- 在不同分辨率下可能不够灵活

**缓解措施**：
- ⚠️ 考虑使用百分比高度（如`h-[47%]`）
- ⚠️ 添加最小/最大高度限制
- ⚠️ 未来可能支持用户拖拽调整高度

#### 2. 性能影响

**风险描述**：
- 组件位置变化可能影响渲染性能
- 左侧面板功能增多可能影响滚动性能

**缓解措施**：
- ✅ 使用React.memo优化ImageNavigator
- ✅ 确保滚动容器正确设置
- ⚠️ 监控性能指标

### 🟢 低风险项

#### 1. CSS样式冲突

**风险描述**：
- 新增class可能与现有样式冲突

**缓解措施**：
- ✅ 使用TailwindCSS原子类，冲突概率低
- ✅ 新增的`image-navigator-section`使用明确的作用域

#### 2. TypeScript类型错误

**风险描述**：
- 代码移动可能导致类型错误

**缓解措施**：
- ✅ 运行类型检查
- ✅ 所有props类型已明确定义

---

## 实施计划

### 阶段1: 准备阶段 (预计15分钟)

#### 1.1 代码复查
- [ ] 阅读并理解完整的改动方案文档
- [ ] 逐条复查"复查清单"中的所有项目
- [ ] 确认当前代码行号与文档一致
- [ ] 备份当前工作状态（git commit）

#### 1.2 依赖检查
- [ ] 确认开发环境正常（Node.js、npm）
- [ ] 确认所有依赖已安装
- [ ] 运行现有测试确保基线通过

### 阶段2: 代码实施 (预计30分钟)

#### 2.1 改动1实施 (5分钟)
- [ ] 修改中间面板标题栏代码
- [ ] 保存文件
- [ ] 运行TypeScript类型检查
- [ ] 提交代码：`git commit -m "feat(ui): 中间标题栏显示病例名"`

#### 2.2 改动2实施 (15分钟)
- [ ] 从中间面板删除ImageNavigator
- [ ] 在左侧面板添加ImageNavigator
- [ ] 调整CSS类名和布局
- [ ] 保存文件
- [ ] 运行TypeScript类型检查
- [ ] 提交代码：`git commit -m "refactor(ui): ImageNavigator移至左侧面板"`

#### 2.3 改动3实施 (5分钟)
- [ ] 简化右侧标注面板标题
- [ ] 保存文件
- [ ] 运行TypeScript类型检查
- [ ] 提交代码：`git commit -m "refactor(ui): 简化右侧标注面板标题"`

#### 2.4 改动4实施 (5分钟)
- [ ] 更新布局测试代码
- [ ] 新增左侧面板测试
- [ ] 保存文件
- [ ] 提交代码：`git commit -m "test(layout): 更新布局计算测试"`

### 阶段3: 测试验证 (预计20分钟)

#### 3.1 单元测试
- [ ] 运行布局计算测试
  ```bash
  npm test -- --run tests/unit/layoutCalculation.test.ts
  ```
- [ ] 确保所有测试通过
- [ ] 检查测试覆盖率

#### 3.2 类型检查
- [ ] 运行TypeScript类型检查
  ```bash
  npm run type-check
  ```
- [ ] 修复任何类型错误

#### 3.3 构建验证
- [ ] 运行构建命令
  ```bash
  npm run build
  ```
- [ ] 确保构建成功，无警告

### 阶段4: 功能验证 (预计15分钟)

#### 4.1 开发模式测试
- [ ] 启动开发服务器
  ```bash
  npm run dev
  ```
- [ ] 手动测试以下功能：
  - [ ] 选择病例，查看中间标题栏病例名
  - [ ] 左侧ImageNavigator切换序列
  - [ ] 左侧文件浏览器滚动
  - [ ] 右侧标注面板显示正常
  - [ ] 折叠/展开左侧面板

#### 4.2 视觉检查
- [ ] 检查1600x900分辨率下的布局
- [ ] 检查1920x1080分辨率下的布局
- [ ] 检查1024x768最小分辨率下的布局
- [ ] 检查各元素对齐、间距、颜色

### 阶段5: 文档更新 (预计10分钟)

#### 5.1 代码注释
- [ ] 在关键改动处添加注释
- [ ] 更新组件JSDoc

#### 5.2 项目文档
- [ ] 更新`CLAUDE.md`中的布局说明
- [ ] 更新`docs/WORK_SUMMARY_*.md`
- [ ] 创建变更日志条目

#### 5.3 改动方案归档
- [ ] 更新本文档状态为"✅ 已实施"
- [ ] 记录实际改动与计划的差异
- [ ] 记录遇到的问题和解决方案

### 阶段6: 代码审查与合并 (预计10分钟)

#### 6.1 自我审查
- [ ] 重新检查所有改动代码
- [ ] 确认符合编码规范
- [ ] 确认无遗留console.log等调试代码

#### 6.2 提交与推送
- [ ] 整理提交历史（如果需要）
- [ ] 创建合并请求（如果使用PR流程）
- [ ] 推送到远程仓库

---

## 实施后验证清单

### ✅ 功能验证

- [ ] 病例名在中间标题栏正确显示
- [ ] ImageNavigator在左侧正常工作
- [ ] 序列切换功能正常
- [ ] 图像索引变化响应正常
- [ ] 文件浏览器滚动流畅
- [ ] 右侧标注面板功能正常

### ✅ 性能验证

- [ ] 页面加载速度无明显下降
- [ ] 滚动流畅度良好
- [ ] 内存使用无异常增长
- [ ] CPU使用无异常峰值

### ✅ 兼容性验证

- [ ] 1600x900分辨率布局正确
- [ ] 1920x1080分辨率布局正确
- [ ] 1024x768最小分辨率可用
- [ ] 左侧面板折叠/展开正常

### ✅ 代码质量

- [ ] TypeScript类型检查通过
- [ ] 所有单元测试通过
- [ ] 构建过程无错误
- [ ] 代码符合ESLint规范

---

## 回滚计划

如果实施后发现严重问题，可以按以下步骤回滚：

### 方案A: Git回滚（推荐）

```bash
# 查看提交历史
git log --oneline

# 回滚到改动前的commit
git reset --hard <commit-hash>

# 或者使用revert保留历史
git revert <commit-hash-1> <commit-hash-2> ...
```

### 方案B: 手动回滚

1. 恢复中间面板标题栏（移除病例名显示）
2. 将ImageNavigator移回中间面板底部
3. 恢复右侧面板标题（添加病例名显示）
4. 恢复布局测试代码

---

## 附录

### 相关文件路径

```
src/renderer/components/MainLayout.tsx       # 主要改动文件
tests/unit/layoutCalculation.test.ts         # 测试更新文件
docs/UI_OPTIMIZATION_PLAN.md                 # 本文档
CLAUDE.md                                     # 项目文档（需更新）
```

### 关键变量说明

| 变量名 | 类型 | 说明 | 来源 |
|--------|------|------|------|
| `selectedCasePath` | `string \| null` | 当前选中的病例路径 | `useCaseStore` |
| `sequences` | `DicomSequence[]` | DICOM序列列表 | `useDicomStore` |
| `selectedSequence` | `DicomSequence \| null` | 当前选中序列 | `useDicomStore` |
| `handleSequenceChange` | `Function` | 序列变化回调 | MainLayout组件 |
| `handleImageIndexChange` | `Function` | 图像索引变化回调 | MainLayout组件 |

### 布局常量

```typescript
const HEADER_HEIGHT = 56;           // 顶部标题栏高度
const PANEL_HEADER_HEIGHT = 56;     // 面板标题栏高度
const LEFT_PANEL_WIDTH = 320;       // 左侧面板宽度
const IMAGE_NAVIGATOR_HEIGHT = 400; // ImageNavigator高度
const WINDOW_HEIGHT = 900;          // 窗口高度（1600x900）
const WINDOW_WIDTH = 1600;          // 窗口宽度（1600x900）
```

---

## 文档版本历史

| 版本 | 日期 | 作者 | 说明 |
|------|------|------|------|
| v1.0.0 | 2026-01-29 | AI Assistant | 初始版本，创建改动方案文档 |

---

**文档状态**: 📋 待复查
**下一步操作**: 逐条复查改动方案的可行性
