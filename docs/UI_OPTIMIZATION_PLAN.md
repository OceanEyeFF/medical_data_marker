# UI优化改动方案文档

> **创建日期**: 2026-01-29
> **版本**: v2.0.0
> **状态**: 📋 待复查
> **目标分辨率**: 1600x900
> **方案说明**: 基于用户反馈的简化版方案 - ImageNavigator移至右侧，仅保留两行控制元素

---

## 📋 目录

- [改动概述](#改动概述)
- [优化目标](#优化目标)
- [详细改动方案](#详细改动方案)
  - [改动1: 中间面板标题栏显示病例名](#改动1-中间面板标题栏显示病例名)
  - [改动2: 右侧面板集成简化版ImageNavigator](#改动2-右侧面板集成简化版imagenavigator)
  - [改动3: 中间面板移除ImageNavigator](#改动3-中间面板移除imagenavigator)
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

### 新解决方案（v2.0）

1. **病例名称移至中间标题栏** - 减少信息重复
2. **ImageNavigator简化为两行移至右侧** - 紧凑的控制区设计
   - 第1行：序列选择下拉框
   - 第2行：图片滑动条
3. **中间面板释放400px给DICOM查看器** - 查看器高度翻倍

**新布局示意**：

```
┌────────────────────────────────────────────────────────────┐
│ 顶部标题栏: 56px                                           │
├──────────────┬─────────────────────────┬───────────────────┤
│ 左侧面板     │ 中间DICOM查看器         │ 右侧面板          │
│ 320px        │ 853px                   │ 427px             │
│              │                         │                   │
│ 文件浏览器   │ DicomViewer主体         │ ┌───────────────┐ │
│ 844px        │ 788px ✅ 翻倍!         │ │ 病例标注      │ │
│              │ (屏占比: 93%)           │ ├───────────────┤ │
│              │                         │ │ 序列选择 ▾    │ │ ← 40px
│              │                         │ ├───────────────┤ │
│              │                         │ │ ⟵ ●───── ⟶   │ │ ← 50px
│              │                         │ ├───────────────┤ │
│              │                         │ │ 标注表单      │ │ ← flex-1
│              │                         │ │ 678px         │ │
│              │                         │ └───────────────┘ │
└──────────────┴─────────────────────────┴───────────────────┘
```

---

## 优化目标

### 量化指标

| 指标 | 改动前 | 改动后 | 提升幅度 |
|------|--------|--------|----------|
| **DICOM查看器高度** | 388px | 788px | **+103%** 🎯 |
| **中间面板空间利用率** | 46% | 93% | **+47%** 🎯 |
| **信息重复** | 病例名2次 | 病例名1次 | **-50%** 🎯 |
| **右侧控制区高度** | 76px | ~110px | **+45%** ✅ |
| **标注表单可用高度** | 768px | 734px | **-4%** ⚠️ |

### 用户体验改善

- ✅ 医学影像查看面积翻倍，细节更清晰
- ✅ 减少视线跳转，病例信息集中展示
- ✅ 控制元素集中在右侧，符合"控制-显示"的交互模式
- ✅ 右侧面板结构更清晰：标题 + 控制区 + 表单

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
        {/* ... 本地文件信息 ... */}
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
2. **显示格式**：`DICOM 查看器 - 病例名`
3. **样式设计**：使用灰色、小字体、正常粗细
4. **条件渲染**：只在有病例路径时显示

---

### 改动2: 右侧面板集成简化版ImageNavigator

#### 📍 涉及文件
- `src/renderer/components/MainLayout.tsx`
- `src/renderer/components/CaseAnnotationForm.tsx`（可能需要调整高度）

#### 📍 改动位置
- **行号**: 654-673
- **代码块**: 右侧面板的`panel-header`和`panel-content`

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
    <CaseAnnotationForm
      casePath={selectedCasePath || undefined}
      height="calc(100vh - 76px)"
      // ...
    />
  </div>
</aside>
```

#### ✨ 修改后代码

```tsx
<aside className="right-panel flex-1 max-w-[600px] bg-gray-50 border-l border-gray-200 flex flex-col">
  {/* 标题栏 */}
  <div className="panel-header bg-white border-b border-gray-200 px-4 py-3 flex-shrink-0">
    <h2 className="text-lg font-semibold text-gray-800">病例标注</h2>
  </div>

  {/* 🆕 新增：控制区（序列选择 + 图片slider） */}
  {sequences.length > 0 && (
    <div className="control-panel bg-white border-b border-gray-200 flex-shrink-0">
      {/* 第1行：序列选择 */}
      <div className="sequence-selector px-4 py-2 border-b border-gray-100">
        <div className="flex items-center gap-2">
          <label className="text-xs text-gray-500 whitespace-nowrap">序列:</label>
          <select
            value={selectedSequence?.seriesUID || ''}
            onChange={(e) => {
              const sequence = sequences.find(s => s.seriesUID === e.target.value);
              if (sequence) handleSequenceChange(sequence);
            }}
            className="flex-1 px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            {sequences.map((seq) => (
              <option key={seq.seriesUID} value={seq.seriesUID}>
                {seq.seriesDescription || seq.modality} ({seq.images?.length || 0}张)
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 第2行：图片slider */}
      {selectedSequence && (
        <div className="image-slider px-4 py-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => handleImageIndexChange(Math.max(0, currentImageIndex - 1))}
              disabled={currentImageIndex <= 0}
              className="p-1 text-gray-600 hover:text-blue-600 disabled:opacity-30 disabled:cursor-not-allowed"
            >
              ◀
            </button>

            <div className="flex-1">
              <input
                type="range"
                min="0"
                max={(selectedSequence.images?.length || 1) - 1}
                value={currentImageIndex}
                onChange={(e) => handleImageIndexChange(Number(e.target.value))}
                className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer
                           [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4
                           [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-blue-500
                           [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:rounded-full
                           [&::-moz-range-thumb]:bg-blue-500"
              />
            </div>

            <button
              onClick={() => handleImageIndexChange(Math.min((selectedSequence.images?.length || 1) - 1, currentImageIndex + 1))}
              disabled={currentImageIndex >= (selectedSequence.images?.length || 1) - 1}
              className="p-1 text-gray-600 hover:text-blue-600 disabled:opacity-30 disabled:cursor-not-allowed"
            >
              ▶
            </button>
          </div>

          {/* 位置信息 */}
          <div className="text-center text-xs text-gray-600 mt-1">
            图像 {currentImageIndex + 1} / {selectedSequence.images?.length || 0}
          </div>
        </div>
      )}
    </div>
  )}

  {/* 标注表单区域 */}
  <div className="panel-content flex-1 overflow-hidden">
    <CaseAnnotationForm
      casePath={selectedCasePath || undefined}
      height={sequences.length > 0 ? "calc(100vh - 56px - 110px)" : "calc(100vh - 56px)"}
      // ...
    />
  </div>
</aside>
```

#### ✅ 改动说明

1. **新增控制区**：
   - 序列选择下拉框（约40px高度）
   - 图片滑动条（含左右按钮，约50px高度）
   - 总计约90-110px控制区高度

2. **动态高度计算**：
   - 有序列时：`calc(100vh - 56px - 110px)`
   - 无序列时：`calc(100vh - 56px)`

3. **条件渲染**：
   - 控制区只在有序列时显示
   - slider只在有选中序列时显示

4. **保留功能**：
   - 序列切换
   - 图片前后切换
   - 进度条显示
   - 位置信息

#### ⚠️ 注意事项

- `handleSequenceChange`和`handleImageIndexChange`需要在组件作用域内可用
- 需要导入相关依赖：`sequences`, `selectedSequence`, `currentImageIndex`
- 考虑添加平滑过渡动画

---

### 改动3: 中间面板移除ImageNavigator

#### 📍 涉及文件
- `src/renderer/components/MainLayout.tsx`

#### 📍 改动位置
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

#### ✅ 改动说明

- 删除中间面板的ImageNavigator组件
- 释放400px高度给DICOM查看器

---

### 改动4: 布局测试更新

#### 📍 涉及文件
- `tests/unit/layoutCalculation.test.ts`

#### 📝 需要修改的测试

**测试1: DICOM查看器高度（已移至左侧方案）**

删除此测试或更新为新方案：

```typescript
it('DICOM查看器高度计算 (ImageNavigator已移至右侧面板)', () => {
  const contentAreaHeight = WINDOW_HEIGHT - HEADER_HEIGHT;
  // 中间面板不再包含ImageNavigator
  const dicomViewerHeight = contentAreaHeight - PANEL_HEADER_HEIGHT;

  expect(dicomViewerHeight).toBe(788);

  console.log('💡 [1600x900] DICOM查看器高度 (ImageNavigator在右侧):');
  console.log(`  主内容区: ${contentAreaHeight}px`);
  console.log(`  - 中间标题栏: ${PANEL_HEADER_HEIGHT}px`);
  console.log(`  - DICOM查看器: ${dicomViewerHeight}px`);
  console.log(`  ✨ ImageNavigator已移至右侧面板`);
});
```

**测试2: 右侧面板高度分配（新增）**

```typescript
describe('右侧面板布局', () => {
  it('右侧面板高度分配 (包含控制区)', () => {
    const contentAreaHeight = WINDOW_HEIGHT - HEADER_HEIGHT;

    // 右侧面板结构（从上到下）：
    // - 标题栏: PANEL_HEADER_HEIGHT (56px)
    // - 控制区: CONTROL_HEIGHT (~110px) - 序列选择 + slider
    // - 标注表单: flex-1 (自适应剩余空间)
    const controlHeight = 110;
    const annotationFormHeight = contentAreaHeight - PANEL_HEADER_HEIGHT - controlHeight;

    expect(contentAreaHeight).toBe(844);
    expect(annotationFormHeight).toBe(678);

    console.log('💡 [1600x900] 右侧面板高度分配:');
    console.log(`  主内容区: ${contentAreaHeight}px`);
    console.log(`  - 标题栏: ${PANEL_HEADER_HEIGHT}px`);
    console.log(`  - 控制区: ${controlHeight}px`);
    console.log(`  - 标注表单: ${annotationFormHeight}px`);
  });

  it('右侧面板高度分配 (无序列时不显示控制区)', () => {
    const contentAreaHeight = WINDOW_HEIGHT - HEADER_HEIGHT;

    // 无序列时，控制区不显示
    const annotationFormHeight = contentAreaHeight - PANEL_HEADER_HEIGHT;

    expect(annotationFormHeight).toBe(788);

    console.log('💡 [1600x900] 右侧面板高度分配 (无序列):');
    console.log(`  主内容区: ${contentAreaHeight}px`);
    console.log(`  - 标题栏: ${PANEL_HEADER_HEIGHT}px`);
    console.log(`  - 标注表单: ${annotationFormHeight}px`);
  });
});
```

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
│ 文件浏览器   │ 56px                    │ 病例名           │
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
```

#### 改动后 (1600x900) - v2.0方案

```
┌────────────────────────────────────────────────────────────┐
│ 顶部标题栏: 56px                                           │
├──────────────┬─────────────────────────┬───────────────────┤
│ 左侧面板     │ 中间DICOM查看器         │ 右侧面板          │
│ 320px        │ 853px                   │ 427px             │
│              │                         │                   │
├──────────────┼─────────────────────────┼───────────────────┤
│              │ 标题: DICOM查看器       │ 标题: 病例标注    │
│ 文件浏览器   │ - 病例名 ✅             │ 56px              │
│ 844px        │ 56px                    ├───────────────────┤
│              │                         │ 控制区            │
│              ├─────────────────────────┤ ├───────────────┤ │
│              │                         │ │ 序列选择 ▾    │ │ ← 40px
│              │ DicomViewer主体         │ ├───────────────┤ │
│              │ 788px ✅ 翻倍!         │ │ ⟵ ●───── ⟶   │ │ ← 50px
│              │ (屏占比: 93%)           │ ├───────────────┤ │
│              │                         │ │ 位置信息      │ │ ← 20px
│              │                         │ ├───────────────┤ │
│              │                         │ │ 标注表单      │ │ ← 678px
│              │                         │ │ (flex-1)      │ │
│              │                         │ └───────────────┘ │
└──────────────┴─────────────────────────┴───────────────────┘
```

### 数据对比表

| 区域 | 改动前 | 改动后(v2.0) | 变化 | 说明 |
|------|--------|--------------|------|------|
| **中间DICOM查看器高度** | 388px | 788px | **+400px (+103%)** | 🎯 核心提升 |
| **中间面板空间利用率** | 46% | 93% | **+47%** | 🎯 效率提升 |
| **右侧控制区** | - | ~110px | **新增** | 🆕 序列选择+slider |
| **右侧标注表单高度** | 768px | 678px | -90px (-12%) | ⚠️ 轻微减少 |
| **病例名显示** | 1次(右) | 1次(中) | 位置变化 | ✅ 更合理 |

---

## 复查清单

### ✅ 代码层面复查

#### MainLayout.tsx 文件结构验证

- [ ] 确认中间面板标题栏位置（第543-568行）
- [ ] 验证`selectedCasePath`变量可用
- [ ] 确认右侧面板标题位置（第655-662行）
- [ ] 确认删除ImageNavigator的位置（第633-641行）
- [ ] 验证右侧面板可添加控制区（在标题后、内容前）

#### 组件依赖检查

- [ ] `sequences`变量可用（第72行）
- [ ] `selectedSequence`变量可用（第73行）
- [ ] `currentImageIndex`变量可用（第74行）
- [ ] `handleSequenceChange`函数可用（第319行）
- [ ] `handleImageIndexChange`函数可用（第324行）

### ✅ 功能层面复查

- [ ] 序列选择下拉框能正确切换序列
- [ ] 图片slider能正确改变图像索引
- [ ] 左右按钮能正确前后切换
- [ ] 位置信息正确显示
- [ ] 无序列时控制区隐藏
- [ ] 标注表单高度动态调整

### ✅ 测试层面复查

- [ ] 更新DICOM查看器高度测试
- [ ] 新增右侧面板高度分配测试
- [ ] 运行所有测试确保通过

---

## 风险评估

### 🟡 中等风险

#### 风险1: 右侧标注表单高度减少

**描述**: 右侧控制区占用约110px，标注表单从768px减少到678px

**概率**: 低 - 110px影响很小
**影响**: 低 - 仍然有充足空间

**缓解措施**：
- ✅ 控制区高度已优化（仅90-110px）
- ✅ 使用flex布局，自适应填充

### 🟢 低风险

#### 风险2: 用户习惯改变

**描述**: ImageNavigator从中间移到右侧

**概率**: 高 - 所有用户
**影响**: 低 - 右侧控制区更符合直觉

**缓解措施**：
- ✅ 控制元素更紧凑
- ✅ 与标注表单相邻，操作便捷

---

## 实施计划

### 阶段1: 准备 (15分钟)

- [ ] 阅读并理解改动方案
- [ ] 复查代码结构
- [ ] 创建Git分支

### 阶段2: 改动实施 (45分钟)

- [ ] 改动1: 中间标题栏添加病例名（5分钟）
- [ ] 改动2: 右侧面板添加控制区（25分钟）
- [ ] 改动3: 中间面板移除ImageNavigator（5分钟）
- [ ] 改动4: 更新布局测试（10分钟）

### 阶段3: 测试验证 (30分钟)

- [ ] 运行单元测试
- [ ] 运行TypeScript检查
- [ ] 构建验证
- [ ] 开发模式功能测试

### 阶段4: 提交 (10分钟)

- [ ] 代码审查
- [ ] 提交改动
- [ ] 推送远程

---

## 附录

### 右侧面板新结构

```
右侧面板 (max-w-[600px], flex-1)
├── 标题栏 (h-[56px], flex-shrink-0)
│   └── "病例标注"
├── 控制区 (h-[~110px], flex-shrink-0, 条件渲染)
│   ├── 序列选择 (h-[40px], border-b)
│   │   └── label + select
│   ├── 图片slider (h-[~70px])
│   │   ├── 左右按钮
│   │   ├── range input
│   │   └── 位置信息
│   └── 空状态 (无序列时)
└── 标注表单 (flex-1, overflow-hidden)
    └── CaseAnnotationForm (动态高度)
```

### 关键样式类

```tsx
// 控制区容器
className="control-panel bg-white border-b border-gray-200 flex-shrink-0"

// 序列选择
className="flex items-center gap-2"

// slider容器
className="flex items-center gap-3"

// 动态高度
height={sequences.length > 0 ? "calc(100vh - 56px - 110px)" : "calc(100vh - 56px)"}
```

---

**文档状态**: 📋 待复查
**下一步操作**: 逐条复查改动方案的可行性
**版本历史**: v1.0(左侧方案) → v2.0(右侧简化方案)
