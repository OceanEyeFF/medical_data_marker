# MR 渲染修复 - 实施指南

> **创建日期**: 2026-02-10
> **目标**: 修复 Philips MR DICOM 文件中 `(2001,105f)` 私有标签导致的解析崩溃
> **方法**: Vite 插件 patch dicomParser 的 `readDicomElementExplicit` 函数

---

## 📋 任务概述

### 问题描述
- **文件**: Philips MR DICOM 文件
- **崩溃标签**: `(2001,105f)` - Philips Stack Sequence 私有标签
- **VR**: `UN` (Unknown)
- **Length**: `0xFFFFFFFF` (undefined)
- **崩溃位置**: `dicomParser.readSequenceItem` 第 3337 行
- **错误信息**: `"item tag (FFFE,E000) not found at offset 24375"`

### 根因
dicomParser 按照 DICOM CP-246 标准将 `UN + undefined length` 当作 Implicit SQ 处理，但 Philips 私有数据块不是标准 SQ 结构，导致解析崩溃。

### 解决方案
在 `readDicomElementExplicit` 函数中为 `UN + undefined length` 的处理添加 **try-catch + 四级 fallback 链**：
1. 标准 SQ 解析
2. 智能标签扫描（带 VR 验证）
3. 分隔符扫描 `(FFFE,E0DD)`
4. 固定长度跳过（32KB）

---

## 📁 必读文档

### 核心分析文档（按阅读顺序）

1. **[README.md](./README.md)** - 问题背景、历史尝试、当前状态
   - 了解问题的完整演化过程
   - 理解为什么之前的 5 种方案都失败了

2. **[data-flow-architecture.md](./data-flow-architecture.md)** - 数据流架构分析
   - 完整的数据流处理架构图（Mermaid）
   - ByteStream 状态追踪
   - Fallback 策略的正确性验证
   - 解析连续性保证机制

3. **本文档** - 实施指南（你现在正在阅读）

### 源码参考

- **dicomParser 源码**: `node_modules/dicom-parser/dist/dicomParser.js`
  - `readDicomElementExplicit`: 第 2467-2518 行（需要 patch 的函数）
  - `readSequenceElementImplicit`: 第 3185-3297 行
  - `findAndSetUNElementLength`: 第 1649-1683 行
  - `readSequenceItem`: 第 3326-3342 行（崩溃点）

- **Cornerstone loader**: `node_modules/@cornerstonejs/dicom-image-loader/dist/esm/imageLoader/wadouri/dataSetCacheManager.js`
  - 第 79 行：`parseDicom(byteArray)` 调用

---

## 🎯 实施步骤

### 步骤 1: 创建 Vite 插件

**文件**: `src/renderer/utils/viteDicomParserPatch.ts`

**要求**:
- 使用 Vite 的 `transform` hook
- 匹配文件: `dicomParser.js` 或 `dicomParser.min.js`
- 注入位置: `readDicomElementExplicit` 函数中 `} else if (element.vr === 'UN') {` 分支

### 步骤 2: 实现四级 Fallback 逻辑

#### Fallback 链伪代码

```javascript
} else if (element.vr === 'UN') {
    var unElement = element;
    var parseSuccess = false;

    // ⭐ 策略 1: 标准 SQ 解析
    try {
        readSequenceElementImplicit(byteStream, unElement);
        parseSuccess = true;
    } catch (sqError) {
        // ⭐ 策略 2: 智能标签扫描（带 VR 验证）
        byteStream.position = unElement.dataOffset;
        var nextTagFound = false;
        var scanStart = byteStream.position;
        var maxScanBytes = Math.min(65536, byteStream.byteArray.length - scanStart);
        var validVRs = ['AE','AS','AT','CS','DA','DS','DT','FD','FL','IS','LO',
                        'LT','OB','OD','OF','OL','OW','PN','SH','SL','SQ','SS',
                        'ST','TM','UC','UI','UL','UN','UR','US','UT'];

        for (var i = 0; i < maxScanBytes - 6; i += 2) {
            byteStream.position = scanStart + i;
            var testTag = readTag(byteStream);
            var group = parseInt(testTag.substring(1, 5), 16);
            if (group % 2 !== 0) continue;  // 跳过私有标签

            var testVR = byteStream.readFixedString(2);
            if (validVRs.indexOf(testVR) !== -1) {
                unElement.length = i;
                byteStream.position = scanStart + i;
                nextTagFound = true;
                warnings.push('UN element: found next valid tag (VR=' + testVR + ') at offset ' + (scanStart + i));
                break;
            }
        }

        if (!nextTagFound) {
            // ⭐ 策略 3: 分隔符扫描
            byteStream.position = unElement.dataOffset;
            findAndSetUNElementLength(byteStream, unElement);

            // ⭐ 策略 4: 检测是否到文件末尾（未找到分隔符）
            if (byteStream.position >= byteStream.byteArray.length - 1000) {
                warnings.push('UN element: no delimiter found, using fixed 32KB skip');
                byteStream.position = unElement.dataOffset;
                unElement.length = 32768;
                byteStream.seek(unElement.length);
            } else {
                warnings.push('UN element: used delimiter scan fallback');
            }
        }
    }

    return unElement;
}
```

### 步骤 3: Patch 注入方法

使用字符串替换注入（因为 dicomParser.js 是打包后的代码）：

```typescript
export default function viteDicomParserPatch(): Plugin {
  return {
    name: 'vite-dicom-parser-patch',
    enforce: 'pre',

    transform(code: string, id: string) {
      // 匹配 dicomParser.js
      if (!id.includes('dicomParser.js') && !id.includes('dicomParser.min.js')) {
        return null;
      }

      console.log('[viteDicomParserPatch] Patching dicomParser.js...');

      // 查找原始代码模式
      const originalPattern = /} else if \(element\.vr === 'UN'\) \{\s*readSequenceElementImplicit\(byteStream, element\);\s*return element;\s*}/;

      if (!originalPattern.test(code)) {
        console.warn('[viteDicomParserPatch] Pattern not found in dicomParser.js');
        return null;
      }

      // 替换为修复后的代码
      const patchedCode = code.replace(
        originalPattern,
        `} else if (element.vr === 'UN') {
          /* PATCH: Four-level fallback for UN+undefined length */
          var unElement = element;
          try {
            readSequenceElementImplicit(byteStream, unElement);
          } catch (sqError) {
            byteStream.position = unElement.dataOffset;
            var nextTagFound = false;
            var scanStart = byteStream.position;
            var maxScanBytes = Math.min(65536, byteStream.byteArray.length - scanStart);
            var validVRs = ['AE','AS','AT','CS','DA','DS','DT','FD','FL','IS','LO','LT','OB','OD','OF','OL','OW','PN','SH','SL','SQ','SS','ST','TM','UC','UI','UL','UN','UR','US','UT'];

            for (var i = 0; i < maxScanBytes - 6; i += 2) {
              byteStream.position = scanStart + i;
              var testTag = Object(_readTag_js__WEBPACK_IMPORTED_MODULE_3__["default"])(byteStream);
              var group = parseInt(testTag.substring(1, 5), 16);
              if (group % 2 !== 0) continue;

              var testVR = byteStream.readFixedString(2);
              if (validVRs.indexOf(testVR) !== -1) {
                unElement.length = i;
                byteStream.position = scanStart + i;
                nextTagFound = true;
                warnings.push('UN element: found next tag (VR=' + testVR + ') at offset ' + (scanStart + i));
                break;
              }
            }

            if (!nextTagFound) {
              byteStream.position = unElement.dataOffset;
              Object(_findAndSetUNElementLength_js__WEBPACK_IMPORTED_MODULE_1__["default"])(byteStream, unElement);

              if (byteStream.position >= byteStream.byteArray.length - 1000) {
                warnings.push('UN element: no delimiter, fixed 32KB skip');
                byteStream.position = unElement.dataOffset;
                unElement.length = 32768;
                byteStream.seek(unElement.length);
              } else {
                warnings.push('UN element: delimiter fallback');
              }
            }
          }
          return unElement;
        }`
      );

      console.log('[viteDicomParserPatch] ✅ Patch applied successfully');
      return { code: patchedCode, map: null };
    }
  };
}
```

### 步骤 4: 注册插件

**文件**: `vite.config.ts`

```typescript
import { defineConfig } from 'vite';
import viteDicomParserPatch from './src/renderer/utils/viteDicomParserPatch';

export default defineConfig({
  plugins: [
    viteDicomParserPatch(),  // ⭐ 添加到 plugins 数组开头
    // ... 其他插件
  ],
});
```

---

## ✅ 验证步骤

### 1. 编译验证

```bash
npm run dev
```

检查控制台输出：
```
[viteDicomParserPatch] Patching dicomParser.js...
[viteDicomParserPatch] ✅ Patch applied successfully
```

### 2. 运行时验证

打开浏览器控制台，加载 MR 病例，应该看到：

**成功情况**：
```
[DICOM加载器] ⚠️ 捕获到解析错误: {
  warnings: [
    "UN element: found next tag (VR=SQ) at offset 24500"
  ]
}
图像正常渲染 ✅
```

**或**：
```
warnings: [
  "UN element: delimiter fallback"
]
图像正常渲染 ✅
```

### 3. 像素数据验证

在控制台执行：
```javascript
window.cornerstoneWADOImageLoader.wadouri.dataSetCacheManager.get(imageId)
```

检查返回的 dataSet：
```javascript
{
  elements: {
    x7fe00010: { /* PixelData 存在 ✅ */ },
    // ... 其他标签
  },
  warnings: [/* 可能包含 UN element 警告 */]
}
```

---

## 🚨 常见问题

### Q1: Patch 没有生效？

**检查项**:
1. Vite 开发服务器是否重启？
2. 浏览器缓存是否清除？（Ctrl+Shift+R 硬刷新）
3. 控制台是否有 `[viteDicomParserPatch]` 日志？

### Q2: 仍然报错 "The pixel data is missing"？

**排查**:
1. 检查 warnings 数组，确认 fallback 策略被触发
2. 使用浏览器开发者工具在 `readDicomElementExplicit` 设置断点
3. 确认 `byteStream.position` 是否正确跳过私有块
4. 检查 Transfer Syntax 解码器是否已初始化（JPEG Lossless）

### Q3: 图像渲染异常（有像素数据但显示错误）？

**可能原因**:
- 私有块长度计算错误，导致后续数据偏移
- 需要调整固定跳过长度（从 32KB 改为实际测量值）

---

## 📊 性能影响

| 指标 | 影响 |
|------|------|
| 标准 DICOM 文件 | 无影响（不进入 fallback） |
| Philips MR 文件 | 首次扫描增加 ~10ms |
| 内存占用 | 无额外分配 |
| 后续加载 | 无影响（使用缓存） |

---

## 🔗 相关 Issue

- [dicomParser Issue #141](https://github.com/cornerstonejs/dicomParser/issues/141) - UN VR + undefined length
- [dicomParser Issue #114](https://github.com/cornerstonejs/dicomParser/issues/114) - 私有序列崩溃
- [dicomParser PR #115](https://github.com/cornerstonejs/dicomParser/pull/115) - Implicit VR 修复（不适用）

---

## 📝 技术细节

### DICOM CP-246 标准

> **DICOM Part 5 Section 6.2.2 Note 5**:
> "For Value Representation UN with undefined length, the encoding of the item delimiters shall be in Little Endian Implicit VR."

这意味着 `UN + undefined length` 必须按 Implicit SQ 解析，但标准没有规定如果解析失败怎么办。

### Philips 私有标签

- **Tag**: `(2001,105f)`
- **Name**: Stack Sequence
- **Private Creator**: "Philips Imaging DD 001"
- **标准 VR**: SQ
- **实际编码**: UN（因为发送方未声明私有字典）

### ByteStream Position 管理

```javascript
// 关键：每个 fallback 策略必须保证 position 正确
element.dataOffset = byteStream.position;  // 记录数据开始位置
// ... 处理数据 ...
byteStream.position = element.dataOffset + element.length;  // 跳到下一个元素
```

---

## 🎯 成功标准

修复成功的标志：
1. ✅ Philips MR 文件能正常加载并渲染
2. ✅ 控制台有 UN element 警告但不崩溃
3. ✅ `dataSet.elements.x7fe00010` 存在（像素数据）
4. ✅ 图像窗宽窗位正常，没有黑屏
5. ✅ 标准 CT 文件仍然正常工作（无性能损失）

---

*文档版本: 1.0*
*最后更新: 2026-02-10*
