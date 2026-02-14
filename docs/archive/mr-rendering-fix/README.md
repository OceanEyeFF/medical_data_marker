# MR 图像渲染修复 - 调试记录与分析

> **日期**: 2026-02-09
> **状态**: 进行中
> **问题**: MR (磁共振) DICOM 图像无法正常渲染

---

## 1. 问题描述

### 现象
- 选择 MR 病例后，DICOM 查看器**无法渲染图像**（黑屏/空白）
- 浏览器控制台报错:
  ```
  Error: The pixel data is missing
      at createImage (createImage.js:22)
  ```
- 伴随 dicomParser 异常:
  ```
  dicomParser.readSequenceItem: item tag (FFFE,E000) not found at offset 24375
  ```

### 影响范围
- 所有包含厂商私有序列的 MR 图像（Siemens/GE/Philips）
- CT 等标准模态图像不受影响

### 测试数据
- 病例路径: `ExampleDatas/MR/1.2.826.0.1.3680043.2.461.10039838.2899504379`
- 4 个序列，共 48 个文件
- 单个文件大小: ~156KB
- 解析崩溃位置: offset 24375（文件约 15% 处）

---

## 2. 根因分析

### 核心问题链
```
MR DICOM 文件包含厂商私有序列
    ↓
dicomParser 将私有标签的 VR 误判为 SQ（Sequence）
    ↓
进入 SQ 解析模式后找不到 (FFFE,E000) item tag
    ↓
在文件 15% 处抛出异常，像素数据（在文件末尾）未被读取
    ↓
dataSetCacheManager.js catch 块直接 reject(error)
    ↓
createImage.js 检测到无像素数据，抛出 "The pixel data is missing"
    ↓
图像渲染失败
```

### 技术细节

#### 问题出在哪
- **文件**: `@cornerstonejs/dicom-image-loader/dist/esm/imageLoader/wadouri/dataSetCacheManager.js`
- **第 79 行**: `dataSet = dicomParser.parseDicom(byteArray);` — 没有传入任何解析选项
- **第 82-83 行**: `catch (error) { return reject(error); }` — 直接 reject，不检查部分数据

#### 为什么大厂 DICOM 阅读器没问题
- **Horos/RadiAnt/3D Slicer** 等使用 C/C++ 原生库（DCMTK/GDCM）
- 这些库遇到无法识别的私有标签默认当 **UN (Unknown)** 跳过
- JavaScript 的 dicomParser 在**显式 VR (Explicit VR)** 模式下会尝试解析私有标签的 VR 类型
- 当私有标签声明为 `SQ` 但内部数据不标准时，解析器崩溃

#### 相关 Issue
- [dicomParser Issue #114](https://github.com/cornerstonejs/dicomParser/issues/114): 私有序列导致解析崩溃
- [dicomParser PR #115](https://github.com/cornerstonejs/dicomParser/pull/115): 跳过隐式 VR 的私有序列检测 (v1.8.5) — **仅修复了 Implicit VR**
- [dicomParser Issue #245](https://github.com/cornerstonejs/dicomParser/issues/245): PR #115 导致合法私有序列也被跳过

---

## 3. 修复尝试记录

### 尝试 1: ESM 运行时覆盖 parseDicom ❌ 失败

**思路**: 在 `cornerstoneInit.ts` 中覆盖 `dicomParser.parseDicom` 函数，注入 `strict: false`。

**实现**:
```typescript
// cornerstoneInit.ts (已删除)
const originalParseDicom = dicomParser.parseDicom;
dicomParser.parseDicom = function(byteArray, options) {
  return originalParseDicom(byteArray, { strict: false, ...options });
};
```

**失败原因**:
- Cornerstone 内部使用 `import * as dicomParser from 'dicom-parser'` 创建 ESM 命名空间对象
- ESM 命名空间对象的属性是**只读的** (read-only)
- 即使覆盖成功，修改也**不会传播**到 Cornerstone 内部已经绑定的 `parseDicom` 引用

**结论**: ESM 模块系统阻止了运行时 monkey-patch 方案。

---

### 尝试 2: errorInterceptor 配置 ❌ 无效

**思路**: 在 `cornerstoneDICOMImageLoader.init()` 中配置 `errorInterceptor`，捕获解析错误并使用部分数据。

**实现**:
```typescript
// cornerstoneInit.ts (仍存在，但对 dicomfile: 协议无效)
cornerstoneDICOMImageLoader.init({
  strict: false,
  errorInterceptor: (error) => {
    if (error?.error?.dataSet) {
      return; // 不抛出，允许继续
    }
    throw error;
  }
});
```

**失败原因**:
- `errorInterceptor` 仅在 XHR/Stream 请求路径中被调用
- 对于 `dicomfile:` 协议（本地文件加载），走的是 `loadFileRequest.js` → `FileReader` 路径
- 这条路径**完全不经过** `errorInterceptor`

**代码路径对比**:
```
dicomweb/wadouri: xhrRequest.js → errorInterceptor ✅ 生效
dicomfile:        loadFileRequest.js → FileReader → (无 interceptor) ❌ 不生效
```

---

### 尝试 3: Vite 插件 — strict: false 注入 ⚠️ 不够

**思路**: 用 Vite transform 插件在构建时修改 `dataSetCacheManager.js`，注入 `strict: false`。

**实现**: `viteDicomParserPatch.ts` 第一层

**结果**:
- 补丁成功应用（Vite 控制台确认）
- 但 `strict: false` 对于**显式 VR** 的私有 SQ 标签问题**不足以阻止崩溃**
- 解析仍然在 offset 24375 处失败
- 部分数据有 193 个元素，但**没有像素数据** (`有像素数据: false`)

**结论**: `strict: false` 只是减少了某些严格检查，但不能阻止 SQ 误判。

---

### 尝试 4: Vite 插件 — catch 块部分数据容错 ⚠️ 不够

**思路**: 在 catch 块中检查 `error.dataSet`，如果有部分数据就使用它继续渲染。

**实现**: `viteDicomParserPatch.ts` 旧版第二层

**结果**:
- 补丁成功应用
- catch 块成功捕获到部分数据（193 个元素）
- **但部分数据没有像素数据** (x7fe00010 不存在)
- 因为解析在文件 15% 处就崩了，根本没到文件末尾的像素数据区域
- 导致 `createImage.js` 抛出 `Error: The pixel data is missing`

**结论**: 部分数据容错对这个场景无效，因为崩溃发生得太早了。

---

### 尝试 5: Vite 插件 — vrCallback 重试 ❌ 无效

**思路**: 当第一次解析失败且部分数据缺少像素数据时，用 `vrCallback` 重新解析。`vrCallback` 将所有私有标签（奇数 group 号）的 VR 强制为 `UN`（Unknown），防止 SQ 误判。

**实现**: `viteDicomParserPatch.ts` 当前版本的第二层
```javascript
dataSet = dicomParser.parseDicom(byteArray, {
  strict: false,
  vrCallback: function(tag) {
    var group = parseInt(tag.substring(1, 5), 16);
    if (group % 2 !== 0) return 'UN';  // 私有标签 → UN
    return undefined;  // 标准标签 → 自动判断
  }
});
```

**通过 Node.js 直接测试验证结果** (vrCallback 被调用了 **0 次**):
```
=== 尝试 3: vrCallback (私有标签 -> UN) ===
失败: dicomParser.readSequenceItem: item tag (FFFE,E000) not found at offset 24375
  部分元素数: 193
  有像素数据: NO
```

**失败原因**:
- `vrCallback` 在 **Explicit VR** 文件中根本不会被调用
- 因为 VR 已经存储在文件的标签头中（由文件写入时确定）
- dicomParser 直接使用文件中的 VR 值，不通过 `vrCallback` 查询
- `vrCallback` 仅适用于 **Implicit VR** 文件（VR 需要从数据字典推断）

**结论**: `vrCallback` 方案对 Explicit VR 文件完全无效。

---

### 尝试 6: 升级 Cornerstone3D 版本 ❌ 不会解决

**调研结果** (4.12.6 → 4.15.31):

| 文件 | 是否变化 | 说明 |
|------|----------|------|
| `dataSetCacheManager.js` | ❌ 完全相同 | **核心问题文件未修改** |
| `createImage.js` | ❌ 完全相同 | |
| `loadImage.js` | 1 行改动 | `frame` → `pixelDataFrame` |
| `dicom-parser` | 仍为 1.8.21 | 无新版本 |

**结论**: 升级 Cornerstone3D 不会修复此问题，因为 `dataSetCacheManager.js` 在最新版本中也没有添加 `vrCallback`/`strict` 支持。

---

## 4. 当前修改的文件清单

### 已修改文件

| 文件 | 修改内容 | 状态 |
|------|----------|------|
| `src/renderer/utils/viteDicomParserPatch.ts` | Vite 插件: 三层防御（strict + vrCallback + 部分数据） | 新增文件 |
| `vite.config.ts` | 注册 viteDicomParserPatch 插件 | 已修改 |
| `src/renderer/utils/cornerstoneInit.ts` | 移除无效的 ESM parseDicom 覆盖代码 | 已修改 |
| `src/renderer/main.tsx` | 添加全局 unhandledrejection 调试监听器 | 已修改 |
| `src/test/setup.ts` | 添加缺失的 log API mock（writeLog 等 5 个） | 已修改 |
| `.vscode/launch.json` | VSCode F5 调试配置 | 已修改 |
| `.vscode/tasks.json` | Vite + Electron 并行调试任务 | 新增文件 |

### 未修改的关键文件（node_modules 中，只读）

| 文件 | 问题 |
|------|------|
| `dataSetCacheManager.js` | 第 79 行无 options，第 82-83 行直接 reject |
| `loadImage.js:41-46` | 将 catch 错误包装为 `{error, dataSet}` |
| `createImage.js:22` | 像素数据缺失时抛出 Error |
| `loadFileRequest.js` | 不走 errorInterceptor 路径 |

---

## 5. 深入二进制分析（2026-02-09 关键发现）

### Transfer Syntax
```
Transfer Syntax UID: 1.2.840.10008.1.2.4.70
Transfer Syntax Name: JPEG Lossless, SV1 (Selection Value 1)
```
**像素数据是 JPEG 无损压缩的**，需要 JPEGLossless 解码器。

### 问题标签定位
```
offset=4286 | tag=x2001105f | VR=UN | length=UNDEFINED (-1) | PRIVATE (Philips)
```

**根因**:
- Philips 私有标签 `(2001,105f)` 在文件中的 VR 为 `UN` (Unknown)，但 length 为 `0xFFFFFFFF` (undefined)
- 在 DICOM 标准中，**只有 SQ (Sequence) 类型允许 undefined length**
- 因此 dicomParser 将 `UN` + undefined length **隐式当作 SQ 处理**
- 进入 SQ item 解析后，在 offset 24375 处找不到预期的 `(FFFE,E000)` item tag
- 这是一个 **Philips 私有二进制数据块**（不是标准 SQ 结构），约 20KB 大小

### 为什么所有 parseDicom 选项都失败
| 选项 | 结果 | 原因 |
|------|------|------|
| 默认（无选项） | ❌ 相同错误 | 无容错 |
| `strict: false` | ❌ 相同错误 | strict 不影响 SQ 解析逻辑 |
| `vrCallback` | ❌ 相同错误，回调被调用 0 次 | Explicit VR 文件中不使用 vrCallback |
| `untilTag: 'x7fe00010'` | ❌ 相同错误 | 崩溃发生在 untilTag 检查之前 |

### 内存布局
```
Offset 0      - 132     : DICOM Preamble + "DICM"
Offset 132    - 4286    : 正常 DICOM 标签（193 个元素，含 Philips 私有 UN 标签）
Offset 4286   - 4298    : 问题标签头 x2001105f (UN, length=UNDEFINED)
Offset 4298   - ~24375  : Philips 私有二进制数据（非标准 SQ 结构，约 20KB）
Offset 24375            : ← 崩溃点（期望 FFFE,E000 但实际是二进制数据）
Offset ?      - 156184  : 剩余标签 + JPEG Lossless 压缩像素数据
```

### 真正的修复方向
问题本质是 **dicomParser 对 `UN` + undefined length 的处理**：
1. dicomParser 内部 `parseDicomDataSetExplicit.js` 的 `readTag()` 函数
2. 当遇到 VR=`UN` 且 length=`0xFFFFFFFF` 时，调用 `readSequenceItemsExplicit()`
3. 但这个数据块不是 SQ，是厂商自定义二进制数据
4. 需要在 SQ 解析失败时 **fallback**: 跳过这个标签继续解析后续数据

**可能的解决方案**:
- **方案 A**: 修改 dicomParser 的 SQ 解析逻辑（fork 或 patch `parseDicomDataSetExplicit.js`）
- **方案 B**: 在 Vite 插件中 patch `parseDicomDataSetExplicit.js`，对 UN+undefined length 的标签特殊处理
- **方案 C**: 使用 `untilTag` 跳过私有标签区域，然后手动拼接像素数据
- **方案 D**: 使用替代 DICOM 解析器（如 dcmjs 的 DicomMessage.readFile）

---

## 6. 下一步方向：解码器问题排查

当前怀疑**即使 dicomParser 能成功解析出完整 dataSet（含像素数据），解码器（decoder）可能也会在渲染阶段出问题**。

### 排查方向

1. **确认 vrCallback 补丁是否生效** — 清缓存 + 重启 + 硬刷新
2. **检查 Transfer Syntax** — MR 文件使用的压缩格式是什么？对应解码器是否已初始化？
3. **检查解码器日志** — 是否有 WASM/WebWorker 加载失败？
4. **直接调用 dicomParser** — 在控制台手动测试 `vrCallback` 解析

### 可能的解码器问题

```
Transfer Syntax → 对应解码器 → 是否可用
1.2.840.10008.1.2       Implicit VR Little Endian    → 内置，不需额外解码器
1.2.840.10008.1.2.1     Explicit VR Little Endian    → 内置，不需额外解码器
1.2.840.10008.1.2.4.50  JPEG Baseline (Process 1)    → 需要 JPEGBaseline8Bit
1.2.840.10008.1.2.4.57  JPEG Lossless                → 需要 JPEGLossless
1.2.840.10008.1.2.4.70  JPEG Lossless (SV1)          → 需要 JPEGLossless
1.2.840.10008.1.2.4.90  JPEG 2000 Lossless           → 需要 JPEG2000
1.2.840.10008.1.2.4.91  JPEG 2000                    → 需要 JPEG2000
```

---

## 6. 环境信息

| 项目 | 版本 |
|------|------|
| Electron | 39.x |
| @cornerstonejs/core | 4.12.6 |
| @cornerstonejs/dicom-image-loader | 4.12.6 |
| @cornerstonejs/tools | 4.12.6 |
| dicom-parser | 1.8.21 |
| Vite | 5.4.21 |
| Node.js | (系统版本) |
| OS | Linux 6.6.87.2 (WSL2) |

---

*最后更新: 2026-02-09*
