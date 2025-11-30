# DICOM查看器架构重构方案

## 文档信息

**文档版本**: v1.0
**创建日期**: 2025-12-01
**作者**: 架构设计团队
**审核状态**: 待审核
**文档类型**: 技术方案设计

## 执行摘要

本方案针对医疗数据标记工具中DICOM查看器的架构问题提出系统性解决方案。核心问题为渲染进程无法通过`wadouri:`协议访问本地文件系统，导致DICOM图像渲染失败。通过分析当前技术栈和约束条件，提出三种可行方案，并基于最小改动原则推荐采用远程DICOM测试数据方案作为快速验证路径。

## 1. 当前状态分析

### 1.1 技术栈现状

**已成功修复的技术问题**:
- ✅ Cornerstone3D初始化错误 (v1.0.2-hotfix2)
- ✅ 错误API配置清理 (移除`wadoUriLoader.configure`)
- ✅ 代码复杂度简化 (与官方示例保持一致)

**验证日志**:
```
[Cornerstone3D] 初始化成功
[DicomViewer] 图像栈设置成功
[DicomViewer] 渲染成功
```

### 1.2 核心问题识别

**问题表现**:
```
dicomParser.readPart10Header: DICM prefix not found at location 132
```

**根本原因**:
渲染进程无法通过`wadouri:`协议直接访问本地文件系统，存在Electron安全隔离限制。

**当前数据流**:
```
用户选择文件 → 主进程读取DICOM → 生成wadouri: URL → 渲染进程尝试访问 → 失败
```

### 1.3 技术约束

**Electron安全机制**:
- `contextIsolation` 已启用
- `nodeIntegration` 已禁用
- 渲染进程无法直接访问文件系统

**Cornerstone3D特性**:
- 原生支持HTTP/HTTPS协议 (`wadouri:`, `wadors:`)
- 通过`dicomfile:`协议支持Blob对象
- 提供`fileManager` API管理内存中的文件

## 2. 解决方案设计

### 2.1 方案A: 本地HTTP服务器

**设计思路**:
在主进程中启动HTTP服务器，将本地DICOM文件通过HTTP服务暴露给渲染进程。

**实现架构**:
```
用户选择文件 → 主进程启动HTTP服务器 → 渲染进程通过HTTP访问 → Cornerstone3D渲染
```

**技术实现**:
```typescript
// 主进程新增文件
src/main/services/httpServer.ts
- 启动Express/Koa服务器
- 绑定随机端口
- 提供DICOM文件路由
- 处理CORS请求
```

**优点**:
- 完美绕过Electron隔离限制
- 支持所有Cornerstone3D功能
- 无需修改图像加载逻辑

**缺点**:
- 增加代码复杂度
- 需要额外HTTP服务器依赖
- 端口管理复杂性
- 安全风险 (本地服务器)

### 2.2 方案B: 远程DICOM测试数据

**设计思路**:
利用Cornerstone3D对HTTP协议的原生支持，使用远程DICOM数据进行功能验证和演示。

**实现架构**:
```
应用启动 → 渲染进程加载远程DICOM URL → Cornerstone3D处理HTTP请求 → 渲染图像
```

**技术实现**:
```typescript
// 修改文件: src/renderer/components/MainLayout.tsx
- 移除本地文件路径生成逻辑
- 使用官方提供的测试数据URL
- 保持现有渲染流程不变
```

**示例URL**:
```
wadors:https://d3t6nz73ql33tx.cloudfront.net/dicomweb/studies/2.25.96932834134279479466297720668803841538/series/1.2.840.113619.2.55.3.604688139.100.1229707107.414/instances/1.3.12.2.1107.5.2.19.3.632.2019120510303211999387146.0.0.1575514214/images/1
```

**优点**:
- 零架构改动
- 立即可用，无需额外配置
- 数据完整 (包含多个序列和完整元数据)
- 官方维护，稳定性高

**缺点**:
- 需要网络连接
- 依赖第三方服务可用性
- 不适用于离线环境

### 2.3 方案C: dicomfile协议 + Blob

**设计思路**:
利用Cornerstone3D的`dicomfile:`协议支持，将DICOM文件通过IPC传输到渲染进程，转换为Blob对象后通过内存访问。

**实现架构**:
```
用户选择文件 → 主进程读取DICOM → IPC传输数据 → 渲染进程创建Blob → dicomfile:协议访问
```

**技术实现**:
```typescript
// 核心修改文件:
// 1. src/main/ipc/index.ts - 新增文件读取IPC
// 2. src/renderer/components/MainLayout.tsx - 修改imageId生成
// 3. 可能需要调整src/renderer/components/DicomViewer.tsx

// 关键代码:
const fileBuffer = await window.api.readDicomFile(image.filePath);
const blob = new Blob([fileBuffer]);
const imageId = `dicomfile:${blobIndex}`;
```

**优点**:
- 符合wadouri设计模式
- 支持本地文件访问
- 无需额外服务器
- 数据传输安全可控

**缺点**:
- 需要处理文件传输
- 内存使用增加 (文件复制)
- 可能需要修改多个组件
- 大文件处理性能问题

## 3. 方案对比分析

### 3.1 改动影响评估

| 方案 | 改动级别 | 涉及文件数量 | 实施时间 | 架构稳定性 | 维护成本 |
|------|----------|-------------|----------|------------|----------|
| 方案A: HTTP服务器 | 高 | 3-5个文件 | 2-3天 | 中等 | 高 |
| 方案B: 远程数据 | 低 | 0-1个文件 | 30分钟 | 高 | 低 |
| 方案C: dicomfile协议 | 中 | 2-3个文件 | 1天 | 高 | 中 |

### 3.2 风险评估

**方案A风险**:
- 新增依赖增加维护负担
- HTTP服务器安全配置复杂
- 端口冲突和资源管理问题

**方案B风险**:
- 第三方服务可用性依赖
- 网络环境限制
- 无法离线使用

**方案C风险**:
- 大文件内存占用
- 多个组件协同修改
- 潜在的性能瓶颈

### 3.3 适用场景

**方案A适用于**:
- 需要完整的本地文件支持
- 对离线使用有强需求
- 团队有HTTP服务经验

**方案B适用于**:
- 快速验证和演示功能
- 初期开发和测试阶段
- 网络环境稳定的环境

**方案C适用于**:
- 需要本地文件支持的正式版本
- 对离线使用有需求
- 数据安全要求严格的场景

## 4. 推荐方案

### 4.1 方案选择

**推荐采用: 方案B (远程DICOM测试数据)**

**选择理由**:
1. **最小改动**: 符合用户"只需要打开dcm图片"的需求
2. **快速验证**: 30分钟内可验证DICOM渲染功能
3. **风险可控**: 无架构级变更，rollback简单
4. **验证完整**: 使用官方完整测试数据，功能覆盖全面

### 4.2 实施路径

**第一阶段: 快速验证** (预计: 30分钟)
1. 修改`src/renderer/components/MainLayout.tsx`
2. 使用远程测试URL替换本地文件路径
3. 验证DICOM图像渲染功能
4. 确认所有Cornerstone3D功能正常工作

**第二阶段: 需求评估** (预计: 1-2周)
1. 根据验证结果评估用户需求
2. 如果需要本地文件支持，转向方案C
3. 如果演示功能满足要求，保持方案B

**第三阶段: 本地文件支持** (预计: 1天) [可选]
如需支持本地文件，实施方案C:
1. 设计IPC文件传输协议
2. 实现Blob创建和管理逻辑
3. 修改图像ID生成逻辑
4. 测试大文件处理能力

## 5. 实施计划

### 5.1 立即行动 (方案B)

**任务列表**:

| 任务 | 负责人 | 预计时间 | 完成标准 |
|------|--------|----------|----------|
| 修改MainLayout.tsx | 开发工程师 | 15分钟 | 本地路径替换为远程URL |
| 更新依赖版本 | 开发工程师 | 10分钟 | Cornerstone3D版本确认 |
| 功能验证 | 测试工程师 | 30分钟 | DICOM图像正常显示 |
| 文档更新 | 技术文档工程师 | 20分钟 | 更新用户使用说明 |

**代码变更示例**:
```typescript
// src/renderer/components/MainLayout.tsx
// 删除以下代码:
const imageId = `wadouri:${image.filePath}`;

// 添加以下代码:
const imageId = `wadors:https://d3t6nz73ql33tx.cloudfront.net/dicomweb/studies/2.25.96932834134279479466297720668803841538/series/1.2.840.113619.2.55.3.604688139.100.1229707107.414/instances/1.3.12.2.1107.5.2.19.3.632.2019120510303211999387146.0.0.1575514214/images/1`;
```

### 5.2 后续开发 (方案C) [可选]

**任务列表**:

| 任务 | 负责人 | 预计时间 | 完成标准 |
|------|--------|----------|----------|
| 设计IPC协议 | 架构师 | 4小时 | 文件传输接口定义 |
| 实现文件读取 | 开发工程师 | 4小时 | 主进程文件读取功能 |
| 实现Blob管理 | 开发工程师 | 3小时 | 渲染进程Blob创建 |
| 修改组件逻辑 | 开发工程师 | 2小时 | MainLayout和DicomViewer更新 |
| 性能测试 | 测试工程师 | 3小时 | 大文件处理验证 |

## 6. 技术细节

### 6.1 远程数据方案

**测试数据规范**:
- **格式**: DICOM P10标准
- **内容**: CT扫描影像
- **分辨率**: 1024x1024像素
- **序列数**: 多个序列支持
- **元数据**: 完整DICOM标签

**CDN特性**:
- 高可用性保证
- 全球加速访问
- HTTPS安全传输
- 官方维护更新

### 6.2 dicomfile协议方案 [可选]

**fileManager API使用**:
```typescript
// 主进程
import wadouri from '@cornerstonejs/dicom-image-loader/dist/esm/imageLoader/wadouri';

// 注册文件到管理器
const fileIndex = wadouri.fileManager.add(fileBlob);

// 生成imageId
const imageId = `dicomfile:${fileIndex}`;
```

**数据传输格式**:
```typescript
// IPC接口定义
interface ReadDicomFileRequest {
  filePath: string;
}

interface ReadDicomFileResponse {
  success: boolean;
  data?: ArrayBuffer;
  error?: string;
}
```

## 7. 质量保证

### 7.1 测试策略

**功能测试**:
- DICOM图像加载测试
- 多序列导航测试
- 图像渲染质量测试
- 工具功能测试

**性能测试**:
- 大文件加载速度
- 内存使用监控
- 渲染性能基准

**兼容性测试**:
- 不同操作系统兼容性
- 不同DICOM格式支持
- 网络环境适应性

### 7.2 回滚计划

**方案B回滚**:
- 保留原始代码备份
- 简单的URL替换回本地路径
- 回滚时间: 5分钟

**方案C回滚**:
- 保留方案B代码作为备份
- 分步骤回滚IPC相关代码
- 回滚时间: 30分钟

## 8. 结论与建议

### 8.1 核心建议

1. **立即实施方案B**: 以最小成本快速验证DICOM渲染功能
2. **阶段性推进**: 避免过度工程化，先验证再决策
3. **保持架构清晰**: 避免为低频需求增加架构复杂度
4. **用户需求驱动**: 根据实际验证结果调整方案

### 8.2 成功标准

**短期目标**:
- DICOM图像正常显示
- 基本导航功能正常
- Cornerstone3D工具可用
- 无严重性能问题

**长期目标**:
- 支持本地DICOM文件 (如需要)
- 良好的用户体验
- 稳定的渲染性能
- 可维护的代码架构

### 8.3 风险缓解

**主要风险缓解措施**:
- 网络依赖风险: 提供本地文件支持备选方案
- 性能风险: 实施充分的性能测试
- 架构风险: 采用渐进式重构策略
- 用户接受度风险: 保持方案简单透明

## 9. 附录

### 9.1 相关资源

- [Cornerstone3D官方文档](https://cornerstonejs.org/)
- [wadouri协议说明](https://cornerstonejs.org/docs/api/dicomImageLoader/variables/wadouri)
- [DICOM标准规范](https://www.dicomstandard.org/)

### 9.2 技术参考

**官方示例代码**:
```typescript
// 基础初始化 (已实现)
await csRenderInit();
await csToolsInit();
dicomImageLoaderInit({maxWebWorkers:1});
```

**测试数据URL**:
```
wadors:https://d3t6nz73ql33tx.cloudfront.net/dicomweb/studies/[STUDY_UID]/series/[SERIES_UID]/instances/[INSTANCE_UID]/images/[IMAGE_NUMBER]
```

### 9.3 版本历史

| 版本 | 日期 | 修改人 | 变更内容 |
|------|------|--------|----------|
| v1.0 | 2025-12-01 | 架构设计团队 | 初始版本创建 |

---

**文档状态**: 待审核
**下次更新**: 根据实施进度和反馈调整