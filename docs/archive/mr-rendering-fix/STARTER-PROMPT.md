# Starter Prompt — DICOM 私有协议转码方案

> 复制以下分割线内的全部内容，粘贴到新的 Claude Code 工作窗口中。

---

## ↓ 复制开始 ↓

```
/dev

## 任务：实现 DICOM 主进程转码服务（修复 Philips MR 渲染失败）

### 背景

Philips MR DICOM 文件中的私有标签 `(2001,105f)` (VR=UN, Length=0xFFFFFFFF) 会导致前端 dicomParser 解析崩溃。经过 7 轮前端 Patch 尝试均失败后，确定正确方案是：**在 Electron 主进程使用 DCMTK/GDCM 原生工具将私有 DICOM 转码为标准格式，再交给 Cornerstone3D 渲染**。

### 必读文档（按优先级）

1. @docs/mr-rendering-fix/NEXT-DIRECTION.md — 方案架构设计、PoC 步骤、实施路线图
2. @docs/mr-rendering-fix/CODEBASE-REFERENCE.md — DICOM 全链路代码定位、类型定义、IPC 接口
3. @docs/mr-rendering-fix/WORKLOG-vite-patch-attempt.md — 7 次失败记录（避免重蹈覆辙）

### 实施步骤

#### Phase 0: PoC 验证（先做这一步！）

1. 安装 DCMTK: `sudo apt install dcmtk`
2. 手动转码测试:
   ```bash
   dcmdjpeg "ExampleDatas/MR/1.2.826.0.1.3680043.2.461.10039838.2899504379/1.3.46.670589.11.32510.5.0.1764.2018060716180259217.dcm" /tmp/test_transcoded.dcm
   ```
3. 验证转码结果:
   ```bash
   dcmdump /tmp/test_transcoded.dcm | grep "TransferSyntax"
   ```
4. 验证 dicomParser 能解析:
   ```bash
   node -e "
   const fs = require('fs');
   const dicomParser = require('./node_modules/dicom-parser');
   const buf = fs.readFileSync('/tmp/test_transcoded.dcm');
   const byteArray = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
   const dataSet = dicomParser.parseDicom(byteArray);
   console.log('解析成功, PixelData:', !!dataSet.elements.x7fe00010);
   "
   ```
5. 如果 DCMTK 失败，尝试 GDCM: `sudo apt install libgdcm-tools && gdcmconv --raw input.dcm output.dcm`

**PoC 成功标准**: dicomParser 不崩溃 + PixelData 存在

#### Phase 1: 核心服务开发

新建 `src/main/services/dicomTranscodeService.ts`:
- `checkNeedsTranscode(filePath)` — 快速检测是否需要转码
- `transcodeFile(filePath)` — 单文件转码（child_process 调用 DCMTK）
- `transcodeBatch(filePaths)` — 批量并行转码（并发控制 4-8）
- 临时目录管理 + 转码缓存（MD5 → 路径映射）

#### Phase 2: 集成到现有管线

修改 4 个文件:
- `src/main/ipc/dicomHandlers.ts` — 新增 `dicom:transcode` channel
- `src/main/ipc/index.ts` — 注册新 handler
- `src/preload/index.ts` — 暴露 `transcodeDicomFiles` API
- `src/renderer/utils/dicomWorkflow.ts` — 在 `readAndSort` 前插入转码步骤

关键改动（dicomWorkflow.ts）:
```typescript
// 原来
const sequences = await window.electronAPI.readAndSort(filePaths);
// 改为
const { transcodedPaths } = await window.electronAPI.transcodeDicomFiles(filePaths);
const sequences = await window.electronAPI.readAndSort(transcodedPaths);
```

#### Phase 3: 测试与收尾

- 单元测试覆盖率 ≥ 90%
- Philips MR 测试文件能正常渲染
- 标准 CT 文件无回归（无性能损失）
- 清理旧 Vite Patch 代码（viteDicomParserPatch.ts 中的 dicomParser 部分）

### 测试数据

- 路径: `ExampleDatas/MR/1.2.826.0.1.3680043.2.461.10039838.2899504379`
- 文件数: 48 (实际含 Zone.Identifier 共 96 条目)
- Transfer Syntax: `1.2.840.10008.1.2.4.70` (JPEG Lossless SV1)
- 崩溃标签: `(2001,105f)` at offset 4286

### 成功标准

- ✅ Philips MR 文件能正常加载并渲染（不崩溃、不黑屏）
- ✅ `dataSet.elements.x7fe00010` 存在（像素数据完整）
- ✅ 标准 CT 文件无回归
- ✅ 转码 48 张文件 < 3 秒
- ✅ 单元测试覆盖率 ≥ 90%
- ✅ 应用正常启动，无 console error

### 约束

- 不修改 Cornerstone3D 相关代码（cornerstoneInit.ts、DicomViewer.tsx、dicomStore.ts）
- 不修改 dicomParser 库本身
- 转码服务仅在主进程运行
- 临时文件在应用退出时清理
```

## ↑ 复制结束 ↑

---

*准备人: 浮浮酱*
*日期: 2026-02-11*
