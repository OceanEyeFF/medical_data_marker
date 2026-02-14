# 高价值方向文档 - DICOM 私有协议转码方案

> **用途**: 下一轮工作窗口的调研与实施指引
> **更新日期**: 2026-02-11
> **前置阅读**: [WORKLOG-vite-patch-attempt.md](./WORKLOG-vite-patch-attempt.md), [CODEBASE-REFERENCE.md](./CODEBASE-REFERENCE.md)
> **状态**: 🔬 待调研 → 待实施

---

## 1. 核心结论

### 1.1 为什么前端 Patch 走不通

经过 **7 轮尝试**，我们得出明确结论：

```
dicomParser + Cornerstone3D = 优秀的"标准 DICOM 显示层"
它们从未被设计为处理厂商私有协议

❌ 在 JS 层面 Patch 解析器 → 三层脆弱性（正则+模块格式+内部实现）
❌ 运行时覆盖 → ESM 命名空间只读
❌ 部分解析降级 → 崩溃在 15%，像素数据不可达
```

### 1.2 正确的架构方向

```
影像系统 = 输入驱动层（新增）+ 显示交互层（现有）

输入驱动层：Electron 主进程 + DCMTK/GDCM 原生工具
  → 将任意厂商 DICOM 转码为标准 Transfer Syntax
  → 输出标准 DICOM 文件 → 后续管线零修改

显示交互层：Cornerstone3D（保留，不改）
  → 接收标准 DICOM → 正常解码渲染
```

**一句话总结**: 不要让前端解析器对抗厂商私有协议，在入口处用专业工具"驯服"数据。

---

## 2. 推荐方案对比

### 2.1 方案 A：DCMTK CLI 转码（推荐）

| 维度 | 说明 |
|------|------|
| **工具** | `dcmdjpeg` (JPEG解压) + `dcmconv` (Transfer Syntax转换) |
| **安装** | `apt install dcmtk` (~15MB) |
| **原理** | C++ 实现的完整 DICOM 解析器，原生支持所有标准 + 常见私有 Transfer Syntax |
| **输出** | Explicit VR Little Endian (1.2.840.10008.1.2.1) — Cornerstone3D 原生支持 |
| **优势** | 生态成熟、文档齐全、医疗级稳定、社区活跃 |
| **劣势** | 需要系统级安装，打包体积稍大 |
| **适用** | 本项目的 Electron 桌面应用场景（有完整系统权限） |

**关键命令**：
```bash
# 1. JPEG Lossless → 无损解压
dcmdjpeg input.dcm output.dcm

# 2. 任意 Transfer Syntax → Explicit VR Little Endian
dcmconv --write-xfer-little input.dcm output.dcm

# 3. 一步到位：解压 + 转换
dcmdjpeg input.dcm /tmp/decompressed.dcm && dcmconv --write-xfer-little /tmp/decompressed.dcm output.dcm
```

### 2.2 方案 B：GDCM CLI 转码

| 维度 | 说明 |
|------|------|
| **工具** | `gdcmconv` (全能转换) |
| **安装** | `apt install libgdcm-tools` (~20MB) |
| **原理** | 支持更多厂商私有 Transfer Syntax（包括 Philips 私有编码） |
| **输出** | 同上 |
| **优势** | 对 Philips/GE 私有标签兼容性更好 |
| **劣势** | 社区相对 DCMTK 较小，文档较少 |

**关键命令**：
```bash
# 解压 + 转为 Explicit VR Little Endian
gdcmconv --raw input.dcm output.dcm

# 或显式指定 Transfer Syntax
gdcmconv -w input.dcm output.dcm
```

### 2.3 方案 C：dcmjs 纯 JS 转码

| 维度 | 说明 |
|------|------|
| **工具** | `dcmjs` (已在项目依赖中) |
| **安装** | 无需额外安装 |
| **原理** | JS 实现的 DICOM 读写，支持修改 Transfer Syntax |
| **优势** | 纯 JS，无系统依赖，打包简单 |
| **劣势** | **不确定能否处理 Philips 私有标签**，性能较原生差 |
| **适用** | 需要先验证可行性 |

**注意**: dcmjs 项目中已有 `dcmjs.data.DicomMessage.readFile()` 和 `writeBytes()` 方法，理论上可以重写 Transfer Syntax。但 dcmjs 对私有标签的容忍度需要实际测试。

### 2.4 方案推荐

```
首选：方案 A (DCMTK) — 最成熟可靠
备选：方案 B (GDCM) — 如果 DCMTK 无法处理特定 Philips 私有编码
参考：方案 C (dcmjs) — 如果需要避免系统级依赖（Web 部署场景）

建议：先用方案 A 做 PoC，失败再试方案 B，最后考虑方案 C
```

---

## 3. 实施架构设计

### 3.1 数据流变更

```
当前流程（崩溃）：
  目录 → getDicomFiles → readAndSort → [dicomParser 崩溃] → ❌

新流程（修复后）：
  目录 → getDicomFiles
       → ★ checkAndTranscode（新增）
       │   ├─ 检测 Transfer Syntax
       │   ├─ 需要转码？→ DCMTK/GDCM 转码 → 输出到临时目录
       │   └─ 不需要？→ 原路径直通
       → readAndSort（使用转码后路径）
       → registerFiles → 渲染 ✅
```

### 3.2 新增文件清单

| 文件 | 类型 | 职责 |
|------|------|------|
| `src/main/services/dicomTranscodeService.ts` | 新建 | 转码核心服务（检测+执行+缓存） |
| `src/main/ipc/dicomHandlers.ts` | 修改 | 新增转码 IPC channel |
| `src/preload/index.ts` | 修改 | 暴露转码 API |
| `src/renderer/utils/dicomWorkflow.ts` | 修改 | 在 readAndSort 前插入转码步骤 |

### 3.3 核心服务设计：`dicomTranscodeService.ts`

```typescript
// 概念性设计 - 具体实现在下一轮工作窗口

interface TranscodeResult {
  originalPath: string;
  transcodedPath: string;     // 转码后路径（可能与 originalPath 相同）
  needed: boolean;            // 是否需要了转码
  transferSyntax: {
    original: string;         // 原始 Transfer Syntax UID
    transcoded: string;       // 转码后 Transfer Syntax UID
  };
}

interface TranscodeBatchResult {
  results: TranscodeResult[];
  stats: {
    total: number;
    transcoded: number;
    skipped: number;           // 已是标准格式，跳过
    failed: number;
    elapsed: number;           // 毫秒
  };
}

class DicomTranscodeService {
  private tempDir: string;     // 转码输出临时目录
  private cache: Map<string, string>;  // 转码缓存 originalPath → transcodedPath

  // 核心方法
  async checkNeedsTranscode(filePath: string): Promise<boolean>;
  async transcodeFile(filePath: string): Promise<TranscodeResult>;
  async transcodeBatch(filePaths: string[]): Promise<TranscodeBatchResult>;

  // 工具方法
  private async detectTransferSyntax(filePath: string): Promise<string>;
  private async executeTranscode(inputPath: string, outputPath: string): Promise<void>;
  private isStandardTransferSyntax(uid: string): boolean;

  // 生命周期
  async initialize(): Promise<void>;   // 检测工具可用性
  async cleanup(): Promise<void>;       // 清理临时文件
}
```

### 3.4 安全的 Transfer Syntax 白名单

以下 Transfer Syntax 不需要转码（Cornerstone3D 原生支持）：

| UID | 名称 | 说明 |
|-----|------|------|
| `1.2.840.10008.1.2` | Implicit VR Little Endian | 默认 |
| `1.2.840.10008.1.2.1` | Explicit VR Little Endian | **目标格式** |
| `1.2.840.10008.1.2.2` | Explicit VR Big Endian | 旧标准 |
| `1.2.840.10008.1.2.5` | RLE Lossless | CS3D 支持 |
| `1.2.840.10008.1.2.4.50` | JPEG Baseline (8-bit) | CS3D 支持 |
| `1.2.840.10008.1.2.4.57` | JPEG Lossless NH | CS3D 支持 |
| `1.2.840.10008.1.2.4.70` | JPEG Lossless SV1 | CS3D 支持 ★ |
| `1.2.840.10008.1.2.4.80` | JPEG-LS Lossless | CS3D 支持 |
| `1.2.840.10008.1.2.4.90` | JPEG 2000 Lossless | CS3D 支持 |

**注意**: `1.2.840.10008.1.2.4.70` (JPEG Lossless SV1) 本身是标准格式，Cornerstone3D 支持解码。问题不在 Transfer Syntax，而在 **Philips 私有标签 (2001,105f) 破坏了 dicomParser 的解析流程**。

因此转码策略应该是：
```
不是只看 Transfer Syntax → 而是检测文件是否能被 dicomParser 正常解析
如果解析失败/包含已知问题标签 → 转码为 Explicit VR Little Endian（去除私有标签或重编码）
```

### 3.5 转码策略精化

```
策略1（简单粗暴，推荐先试）：
  所有文件都经过 DCMTK 转码
  → 优点：绝对安全，零风险
  → 缺点：每次加载多 1-2 秒

策略2（智能检测）：
  先用 dicomParser 快速解析（try-catch）
  → 成功 → 跳过转码
  → 失败 → 转码后重试
  → 优点：标准文件零延迟
  → 缺点：实现稍复杂

策略3（标签黑名单）：
  快速扫描已知问题标签（如 2001,105f）
  → 存在 → 转码
  → 不存在 → 跳过
  → 优点：速度最快
  → 缺点：需要维护黑名单
```

**建议从策略1开始**，验证端到端流程通畅后，再优化为策略2。

---

## 4. 第一步验证（PoC）

### 4.1 手动验证命令

在下一轮工作窗口中，先手动执行以下步骤验证方案可行性：

```bash
# Step 1: 安装 DCMTK
sudo apt install dcmtk

# Step 2: 选一个崩溃文件
TEST_FILE="ExampleDatas/MR/1.2.826.0.1.3680043.2.461.10039838.2899504379/1.3.46.670589.11.32510.5.0.1764.2018060716180259217.dcm"

# Step 3: 尝试转码
dcmdjpeg "$TEST_FILE" /tmp/test_transcoded.dcm

# Step 4: 检查转码结果
dcmdump /tmp/test_transcoded.dcm | head -30

# Step 5: 检查 Transfer Syntax
dcmdump /tmp/test_transcoded.dcm | grep "TransferSyntax"

# Step 6: 用 Node.js 验证 dicomParser 能否解析转码后的文件
node -e "
const fs = require('fs');
const dicomParser = require('dicom-parser');
const buf = fs.readFileSync('/tmp/test_transcoded.dcm');
const byteArray = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
const dataSet = dicomParser.parseDicom(byteArray);
console.log('✅ 解析成功！');
console.log('PixelData存在:', !!dataSet.elements.x7fe00010);
console.log('Rows:', dataSet.uint16('x00280010'));
console.log('Columns:', dataSet.uint16('x00280011'));
"
```

### 4.2 PoC 成功标准

| 检查项 | 期望结果 |
|--------|----------|
| `dcmdjpeg` 执行 | 无错误退出 |
| 转码后文件大小 | > 原文件（解压后通常更大） |
| Transfer Syntax | 变为 `1.2.840.10008.1.2.1` |
| dicomParser 解析 | 不崩溃 |
| PixelData 存在 | `x7fe00010` 有值 |
| Rows/Columns | 合理的数值（如 512/512） |

### 4.3 如果 DCMTK 失败

```bash
# 备选方案 B: GDCM
sudo apt install libgdcm-tools
gdcmconv --raw "$TEST_FILE" /tmp/test_gdcm.dcm
dcmdump /tmp/test_gdcm.dcm | grep "TransferSyntax"
```

---

## 5. 实施路线图

### Phase 1: PoC 验证（30分钟）
- [ ] 安装 DCMTK
- [ ] 手动转码测试文件
- [ ] 验证 dicomParser 能解析转码后文件
- [ ] 确认像素数据完整

### Phase 2: 核心服务开发（2-3小时）
- [ ] 创建 `dicomTranscodeService.ts`
- [ ] 实现 `checkNeedsTranscode()` — 快速检测
- [ ] 实现 `transcodeFile()` — 单文件转码
- [ ] 实现 `transcodeBatch()` — 批量转码（并行）
- [ ] 临时文件管理与清理
- [ ] 单元测试

### Phase 3: 集成到现有管线（1-2小时）
- [ ] `dicomHandlers.ts` 新增 `dicom:transcode` IPC channel
- [ ] `preload/index.ts` 暴露转码 API
- [ ] `dicomWorkflow.ts` 在 `readAndSort` 前插入转码步骤
- [ ] 集成测试

### Phase 4: 优化与收尾（1小时）
- [ ] 转码结果缓存（避免重复转码）
- [ ] 进度反馈（大批量文件时）
- [ ] 错误处理与降级（工具不可用时的提示）
- [ ] 文档更新
- [ ] 清理旧 Vite Patch 代码

### Phase 5: 打包与分发（待定）
- [ ] Electron 打包时包含 DCMTK 二进制
- [ ] 跨平台支持（Windows: dcmtk.exe, macOS: homebrew）
- [ ] 或改用 dcmjs 纯 JS 方案避免打包问题

---

## 6. 风险评估

| 风险 | 概率 | 影响 | 缓解措施 |
|------|------|------|----------|
| DCMTK 无法处理 Philips 私有标签 | 低 | 高 | 备选 GDCM |
| 转码丢失像素数据质量 | 极低 | 高 | 使用 Lossless 转码，MD5 比对 |
| 转码延迟影响用户体验 | 中 | 中 | 并行转码 + 缓存 + 进度条 |
| Electron 打包 DCMTK 体积过大 | 中 | 低 | 仅包含必要工具（dcmdjpeg+dcmconv ~2MB） |
| 跨平台兼容 (Windows) | 中 | 高 | 预编译二进制 or dcmjs fallback |
| 转码后文件占用磁盘 | 低 | 低 | 临时目录 + 应用退出时清理 |

---

## 7. 与现有代码的对接点

> 详细代码位置参见 [CODEBASE-REFERENCE.md](./CODEBASE-REFERENCE.md)

### 7.1 最小改动路径

```
仅需改 4 个文件 + 新建 1 个文件：

新建：src/main/services/dicomTranscodeService.ts    — 转码核心
修改：src/main/ipc/dicomHandlers.ts                 — 新增 1 个 IPC channel
修改：src/preload/index.ts                          — 新增 1 个 API 暴露
修改：src/renderer/utils/dicomWorkflow.ts            — 插入 1 行转码调用
修改：src/main/ipc/index.ts                         — 注册新 handler

Cornerstone3D 相关代码 → 完全不改
dicomStore → 完全不改
DicomViewer → 完全不改
```

### 7.2 关键对接代码位置

**插入点 1**: `dicomWorkflow.ts` 第 13 行 `loadDicomDirectory()`
```typescript
// 当前
const sequences = await window.electronAPI.readAndSort(filePaths);

// 改为
const transcodedPaths = await window.electronAPI.transcodeDicomFiles(filePaths);
const sequences = await window.electronAPI.readAndSort(transcodedPaths);
```

**插入点 2**: `dicomHandlers.ts` 新增 handler
```typescript
ipcMain.handle('dicom:transcode', async (_, filePaths: string[]) => {
  return dicomTranscodeService.transcodeBatch(filePaths);
});
```

**插入点 3**: `preload/index.ts` 新增 API
```typescript
transcodeDicomFiles: (filePaths: string[]) =>
  ipcRenderer.invoke('dicom:transcode', filePaths),
```

### 7.3 可清理的旧代码

在新方案验证成功后，可以清理以下历史 Patch 代码：

| 文件 | 要清理的内容 |
|------|-------------|
| `viteDicomParserPatch.ts` | 删除 dicomParser UN 分支 patch（保留 dataSetCacheManager patch） |
| `cornerstoneInit.ts` | 简化 `verifyDicomParserPatch()`（只检查 dataSetCacheManager） |
| `tests/unit/viteDicomParserPatch.test.ts` | 移除 dicomParser patch 测试用例 |
| `tests/unit/dicomParserPatch.test.ts` | 整个文件删除 |

---

## 8. 性能预估

### 8.1 转码性能（基于 DCMTK 官方基准）

| 场景 | 单文件大小 | 转码耗时 | 说明 |
|------|-----------|----------|------|
| 本项目 MR | ~156KB | <50ms | JPEG Lossless → Raw |
| 一般 CT | ~512KB | <100ms | 最常见场景 |
| 高分辨 MR | ~2MB | <200ms | 3T MR |
| 整组 48 张 | ~7.5MB | <1s（并行） | Node.js child_process 并行 |

### 8.2 优化手段

1. **并行转码**: `Promise.all` + 控制并发数（建议 4-8）
2. **缓存**: MD5 → 转码结果映射，相同文件不重复转码
3. **增量检测**: 只对新增/变更文件转码
4. **预热**: 目录扫描阶段就开始转码，与 UI 加载并行

---

## 9. 文档索引

| 文档 | 用途 | 阅读优先级 |
|------|------|-----------|
| **本文档** (NEXT-DIRECTION.md) | 方案方向与架构设计 | ★★★ 必读 |
| [CODEBASE-REFERENCE.md](./CODEBASE-REFERENCE.md) | 代码定位与类型参考 | ★★★ 必读 |
| [WORKLOG-vite-patch-attempt.md](./WORKLOG-vite-patch-attempt.md) | 历史尝试归档 | ★★ 参考 |
| [README.md](./README.md) | 问题背景与二进制分析 | ★ 了解 |
| [data-flow-architecture.md](./data-flow-architecture.md) | 数据流架构分析 | ★ 了解 |

---

*准备人: 浮浮酱*
*日期: 2026-02-11*
*下一步: PoC 验证 → 安装 DCMTK → 手动转码测试*
