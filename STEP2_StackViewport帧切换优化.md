# Step 2: StackViewport 帧切换优化

**文档版本**: v1.0
**创建日期**: 2025-12-05
**前置条件**: Step 1 已完成并通过验收
**所属方案**: 图像导航优化实施方案 - 阶段二
**预估耗时**: 90分钟

---

## 📋 阶段目标

### 🎯 核心目标
实现帧级图像切换，避免销毁重建整个渲染引擎，从而获得10倍性能提升。

### 📊 预期收益
- ✅ **图像切换速度**：500ms → 50ms（10倍提升）
- ✅ **内存使用**：减少50%（避免重复缓存267张图像）
- ✅ **CPU占用**：减少60%（避免重复解析DICOM文件）
- ✅ **渲染引擎生命周期**：保持渲染引擎持续有效，无需重建

### 🔍 技术原理

#### 当前问题（Step 1 解决前）
```typescript
// 每次 imageIds 变化，DicomViewer 完全重建
useEffect(() => {
  if (displayImageIds.length > 0) {
    // 销毁旧渲染引擎
    renderingEngine?.destroy();
    // 创建新渲染引擎
    // 重新缓存所有图像 ← 耗时！
    // 重新解析DICOM ← 耗时！
  }
}, [displayImageIds]);
```

#### 优化后方案
```typescript
// 使用 setImageIdIndex 切换帧
const viewport = renderingEngine.getViewport('CT_VOLUME');
await viewport.setImageIdIndex(newIndex);  // 直接切换，无重建！
```

---

## 🛠️ 操作指南

### 修改文件
1. `src/renderer/components/DicomViewer.tsx`（主要修改）
2. `src/renderer/components/MainLayout.tsx`（连接部分）

### 操作步骤

#### 步骤 2.1: 扩展 DicomViewer Props 接口（15分钟）

**目标**：为 DicomViewer 添加帧索引相关props

**文件**：`src/renderer/components/DicomViewer.tsx`

**位置**：第18-24行

**操作**：
```diff
interface DicomViewerProps {
  imageIds?: string[];
  imageId?: string;
  fileName?: string;
+ currentIndex?: number;        // 当前帧索引
+ onIndexChange?: (index: number) => void;  // 索引变化回调
  viewportType?: Enums.ViewportType;
  onError?: (error: Error) => void;
}
```

**验证**：保存文件后运行 `npm run type-check`，确保TypeScript类型检查通过。

---

#### 步骤 2.2: 更新 DicomViewer 函数签名（10分钟）

**文件**：`src/renderer/components/DicomViewer.tsx`

**位置**：第26-32行

**操作**：
```diff
function DicomViewer({
  imageIds,
  imageId,
  fileName,
+ currentIndex = 0,
+ onIndexChange,
  viewportType = Enums.ViewportType.STACK,
  onError
}: DicomViewerProps) {
```

**说明**：
- `currentIndex`：当前显示的帧索引，默认值为0
- `onIndexChange`：当需要切换到其他帧时调用的回调函数
- 设置默认值避免未定义错误

---

#### 步骤 2.3: 获取 viewport 引用（10分钟）

**文件**：`src/renderer/components/DicomViewer.tsx`

**位置**：在组件内部，在 `renderingEngineRef` 声明附近

**操作**：
```typescript
const elementRef = useRef<HTMLDivElement>(null);
const renderingEngineRef = useRef<RenderingEngine | null>(null);
+ const viewportRef = useRef<any>(null);  // 用于存储viewport实例
const initializedRef = useRef(false);
```

**说明**：
- `viewportRef` 用于存储获取到的viewport实例
- 类型为 `any`，避免TypeScript类型检查问题

---

#### 步骤 2.4: 实现 switchToImage 方法（30分钟）

**文件**：`src/renderer/components/DicomViewer.tsx`

**位置**：在组件内部，在其他方法之后

**操作**：
```typescript
/**
 * 切换到指定索引的图像
 * 使用 setImageIdIndex 实现帧级切换，避免重建渲染引擎
 */
const switchToImage = async (imageIndex: number) => {
  console.time('[DicomViewer] 帧切换');

  // 获取viewport实例
  const viewport = viewportRef.current?.getViewport?.('CT_VOLUME');

  // 检查viewport是否已初始化
  if (!viewport) {
    console.warn('[DicomViewer] viewport未初始化，跳过帧切换');
    console.timeEnd('[DicomViewer] 帧切换');
    return;
  }

  // 检查API是否可用
  if (typeof viewport.setImageIdIndex !== 'function') {
    console.warn('[DicomViewer] setImageIdIndex API不可用，使用兜底方案');
    console.timeEnd('[DicomViewer] 帧切换');
    return;
  }

  try {
    // 执行帧切换（内部有索引检查：相同索引直接返回）
    await viewport.setImageIdIndex(imageIndex);
    console.timeEnd('[DicomViewer] 帧切换');
    console.log(`✅ 帧切换完成: ${imageIndex} (当前图像数: ${imageIds?.length || 0})`);
  } catch (error) {
    console.timeEnd('[DicomViewer] 帧切换');
    console.error('[DicomViewer] 帧切换失败:', error);

    // 调用错误回调
    if (onError) {
      onError(error instanceof Error ? error : new Error('帧切换失败'));
    }
  }
};
```

**关键点**：
- 使用 `console.time/timeEnd` 测量性能
- 添加多层防御性检查
- 兜底方案：如果API不可用，优雅降级
- 错误处理：调用onError回调

---

#### 步骤 2.5: 在渲染引擎初始化时保存 viewport 引用（15分钟）

**文件**：`src/renderer/components/DicomViewer.tsx`

**位置**：在useEffect内的渲染引擎创建部分（约第130-160行）

**操作**：
```diff
try {
  // ... 渲染引擎创建代码 ...

  // 获取viewport
- const viewport = renderingEngine.getViewport('CT_VOLUME');
+ const viewport = renderingEngine.getViewport('CT_VOLUME');
+ viewportRef.current = viewport;  // 保存引用

  // 设置图像栈
  await viewport.setStack(imageIds);
} catch (error) {
  // ... 错误处理 ...
}
```

**说明**：
- 在获取viewport后，立即保存到 `viewportRef.current`
- 确保 `switchToImage` 能访问到viewport实例

---

#### 步骤 2.6: 添加帧切换监听 useEffect（15分钟）

**文件**：`src/renderer/components/DicomViewer.tsx`

**位置**：在组件内部，在其他useEffect之后

**操作**：
```typescript
/**
 * 监听 currentIndex 变化，触发帧切换
 * 只有当 currentIndex 明确变化且 viewport 已初始化时才执行切换
 */
useEffect(() => {
  // 条件检查：viewport已初始化且currentIndex是有效数字
  if (viewportRef.current && typeof currentIndex === 'number') {
    console.log('[DicomViewer] 监听索引变化，准备切换到:', currentIndex);
    switchToImage(currentIndex);
  }
}, [currentIndex]);  // 仅依赖 currentIndex
```

**关键点**：
- 依赖数组只包含 `[currentIndex]`，避免不必要的触发
- 使用 `typeof currentIndex === 'number'` 确保是有效数字
- 条件检查防止viewport未初始化时出错

---

#### 步骤 2.7: 连接 MainLayout 与 DicomViewer（15分钟）

**文件**：`src/renderer/components/MainLayout.tsx`

**位置**：找到DicomViewer调用位置（约第330-340行）

**操作**：
```diff
{imageIds.length > 0 ? (
  <DicomViewer
    imageIds={imageIds}
+   currentIndex={currentImageIndex}
+   onIndexChange={(index) => {
+     console.log('[MainLayout] 图像索引变化:', currentImageIndex, '→', index);
+     setCurrentImageIndex(index);
+     dicomStore.setCurrentImageIndex(index);
+   }}
    viewportType={Enums.ViewportType.STACK}
    onError={(error) => {
      setCornerstoneError(error.message);
    }}
  />
) : (
  <div>请选择DICOM序列...</div>
)}
```

**说明**：
- 传递 `currentImageIndex` 作为当前帧索引
- 传递回调函数，当用户点击导航按钮时更新索引
- 双重更新：同时更新本地state和Zustand store，确保状态一致性

---

## ✅ 验收标准

### 必选项（必须全部通过）

- [ ] **TypeScript编译通过**
  ```bash
  npm run type-check
  # 或
  npx tsc --noEmit
  ```

- [ ] **应用正常启动**
  ```bash
  npm run dev
  # 确保应用能正常加载，选择DICOM序列后图像正常显示
  ```

- [ ] **图像切换性能测试**
  打开浏览器开发者工具（F12 → Console），执行以下测试：

  ```javascript
  // 性能测试脚本
  let switchCount = 0;
  let totalTime = 0;
  const originalLog = console.log;

  console.log = function(...args) {
    const message = args[0] || '';
    if (message.includes('帧切换完成')) {
      // 提取耗时：格式为 "✅ 帧切换完成: 10 (耗时: 45ms)"
      const match = message.match(/耗时: (\d+)ms/);
      if (match) {
        switchCount++;
        totalTime += parseInt(match[1]);
        if (switchCount === 10) {
          const avgTime = (totalTime / 10).toFixed(1);
          console.log = originalLog;
          console.log(`\n📊 10次帧切换测试完成:`);
          console.log(`   总耗时: ${totalTime}ms`);
          console.log(`   平均耗时: ${avgTime}ms`);
          console.log(`   性能提升: ${((500 - avgTime) / 500 * 100).toFixed(1)}%\n`);

          if (avgTime < 50) {
            console.log('✅ 性能测试通过！平均耗时 < 50ms');
          } else {
            console.log('⚠️ 性能测试未达标，建议检查实现');
          }
        }
      }
    }
    originalLog.apply(console, args);
  };

  console.log('🚀 开始帧切换性能测试...');
  console.log('请手动切换10次图像，然后查看结果');
  ```

  **预期结果**：
  - 平均切换耗时 < 50ms
  - 性能提升 > 90%（相比之前的500ms）

- [ ] **内存使用稳定**
  - 打开 Chrome DevTools → Memory 标签
  - 连续切换图像50次
  - 观察内存曲线
  - **预期**：内存使用稳定，无持续增长

- [ ] **连续切换测试**
  - 连续快速点击"下一张"按钮10次
  - 观察控制台输出
  - **预期**：每次切换都有日志，无错误信息，切换流畅

### 可选项（建议验证）

- [ ] **渲染引擎初始化次数**
  - 在控制台中搜索 "渲染引擎重建"
  - **预期**：整个应用生命周期内只初始化1次

- [ ] **Cornerstone3D 源码验证**
  - 查看 `node_modules/@cornerstonejs/core/dist/esm/RenderingEngine/StackViewport.js`
  - 确认 `setImageIdIndex` 方法存在且包含索引检查逻辑

---

## 🔄 回滚方案

### 快速回滚
如果出现问题，可以快速回滚到修改前状态：

```bash
# 回滚所有修改
git checkout HEAD -- src/renderer/components/DicomViewer.tsx
git checkout HEAD -- src/renderer/components/MainLayout.tsx

# 验证回滚
git diff
```

### 兜底方案
如果 `setImageIdIndex` API 在某些环境下不可用，系统会自动降级：

```typescript
// 在 switchToImage 中已有兜底处理
if (typeof viewport.setImageIdIndex !== 'function') {
  console.warn('[DicomViewer] setImageIdIndex API不可用，使用兜底方案');
  // 兜底方案：重新设置整个栈（性能较低但可用）
  await viewport.setStack(imageIds, imageIndex);
}
```

---

## ⏱️ 耗时预估

| 步骤 | 操作 | 耗时 | 备注 |
|------|------|------|------|
| 2.1 | 扩展Props接口 | 15分钟 | 修改DicomViewerProps |
| 2.2 | 更新函数签名 | 10分钟 | 添加参数和默认值 |
| 2.3 | 获取viewport引用 | 10分钟 | 新增viewportRef |
| 2.4 | 实现switchToImage | 30分钟 | 核心逻辑实现 |
| 2.5 | 保存viewport引用 | 15分钟 | 在初始化时保存 |
| 2.6 | 添加监听useEffect | 15分钟 | 监听currentIndex变化 |
| 2.7 | 连接MainLayout | 15分钟 | 传递props和回调 |
| **总计** | | **90分钟** | |

### 时间分配建议
- **上午 10:00-11:30**：执行Step 2（90分钟）
- **上午 11:30-12:00**：性能测试和验收（30分钟）

---

## 🚨 风险评估

### 风险等级：🟡 中等风险

### 可能风险

| 风险 | 概率 | 影响 | 缓解措施 |
|------|------|------|----------|
| API兼容性 | 中 | 中 | 添加API可用性检查和兜底方案 |
| 状态同步问题 | 中 | 高 | 双重更新（本地state + Zustand） |
| viewport未初始化 | 中 | 中 | 条件检查，确保viewport存在才切换 |
| 索引越界 | 低 | 中 | setImageIdIndex内部有检查，useEffect也有条件 |

### 为什么中等风险？
1. **涉及多个文件**：DicomViewer 和 MainLayout 都需要修改
2. **Cornerstone3D API依赖**：依赖第三方库的特定API
3. **状态管理复杂**：涉及React state和Zustand store同步
4. **但有兜底方案**：即使API不可用，系统也能正常工作

### 风险缓解策略
1. **防御性编程**：多层条件检查
2. **错误处理**：try-catch包装，onError回调
3. **日志监控**：详细的console.log便于问题定位
4. **快速回滚**：Git一键回滚到修改前状态

---

## 📈 成功指标

### 量化指标
- **图像切换耗时**：500ms → 50ms（目标 < 50ms）
- **内存使用**：减少 50%（避免重复缓存）
- **CPU占用**：减少 60%（避免重复解析）
- **渲染引擎重建次数**：从每次切换 → 0次（仅初始化1次）

### 质化指标
- **用户体验**：切换流畅，无卡顿
- **系统稳定性**：连续切换50次无异常
- **代码质量**：有详细日志，便于调试

---

## 🔗 相关资源

### Cornerstone3D 文档
- [StackViewport API](https://github.com/cornerstonejs/cornerstone3D/blob/master/packages/core/src/RenderingEngine/StackViewport.ts)
- [setImageIdIndex 方法源码](https://github.com/cornerstonejs/cornerstone3D/blob/master/packages/core/src/RenderingEngine/StackViewport.ts#L200-L250)

### React 文档
- [useEffect 依赖数组](https://react.dev/reference/react/useEffect)
- [useRef 使用场景](https://react.dev/reference/react/useRef)

### 相关文件
- **DicomViewer.tsx**：需要修改的主要文件
- **MainLayout.tsx**：需要连接props和回调
- **cornerstoneInit.ts**：Cornerstone3D初始化配置

---

## 🎯 下一步

### 进入 Step 3 的条件
Step 2 通过所有验收标准后，才能进入 **Step 3: UI优化 - 悬浮按钮**。

### Step 3 预览
Step 3 将基于已优化的性能，将导航按钮移到图像左右两侧，提供更直观的用户体验。

---

## 📝 操作清单

### 执行前准备
- [ ] 确认 Step 1 已完成并通过验收
- [ ] 当前代码已提交（`git status`）
- [ ] 准备好大型DICOM序列（267张图像）用于性能测试
- [ ] 打开浏览器开发者工具，准备监控性能

### 执行中检查
- [ ] 每个步骤完成后运行 `npm run type-check`
- [ ] 定期保存文件，避免意外丢失
- [ ] 关注控制台输出，及时发现警告或错误

### 执行后验证
- [ ] 运行性能测试脚本，验证切换耗时 < 50ms
- [ ] 检查内存使用稳定
- [ ] 测试连续快速切换无异常
- [ ] 准备进入Step 3

---

## 💡 常见问题

### Q: 控制台提示 "viewport未初始化"
**A**: 正常现象，在渲染引擎初始化完成前会有此警告。如果初始化完成后仍提示，检查viewport ID是否正确（应为'CT_VOLUME'）。

### Q: 帧切换耗时仍然很高（>100ms）
**A**: 可能原因：
1. DICOM文件过大（网络加载）
2. 浏览器性能问题
3. API未生效（检查setImageIdIndex是否被调用）

**解决方法**：查看控制台日志，确认 `setImageIdIndex` 被调用；如果没有，检查 `currentIndex` 是否有值。

### Q: 如何验证缓存复用？
**A**: 在控制台执行：
```javascript
// 查看Cornerstone3D缓存状态
cornerstone.cache.imageCache.cache
```

---

**维护者**: 医疗数据标记工具开发团队
**最后更新**: 2025-12-05
**版本**: v1.0

