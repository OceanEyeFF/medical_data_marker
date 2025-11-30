# 本地DICOM渲染方案设计

## 核心思路

**利用Electron IPC + Cornerstone3D的dicomfile协议**，完全在本地实现DICOM文件访问，无需HTTP服务器或网络依赖。

## 🎯 技术路径

```
用户选择文件 → 主进程读取 → IPC传输 → 渲染进程创建Blob → 注册到wadouri → Cornerstone3D渲染
```

## 📋 架构设计

### 核心组件

1. **主进程服务层**
   - 文件读取和验证
   - DICOM格式检查
   - 安全的IPC接口

2. **渲染进程管理层**
   - Blob对象创建和管理
   - wadouri fileManager集成
   - imageId生成机制

3. **用户界面层**
   - 文件选择组件
   - 渲染结果显示
   - 状态和错误处理

## 🔧 关键技术点

### 1. IPC通信协议
```typescript
// 主进程 → 渲染进程
readLocalDicomFile(filePath) → ArrayBuffer

// 安全验证
- 文件路径检查
- DICOM头验证 (DICM标识)
- 文件大小限制
```

### 2. Blob注册机制
```typescript
// ArrayBuffer → Blob →wadouri
const blob = new Blob([arrayBuffer], { type: 'application/dicom' });
const fileIndex = wadouri.fileManager.add(blob);
const imageId = `dicomfile:${fileIndex}`;
```

### 3. 数据流
```
步骤1: 用户选择文件 (渲染进程)
步骤2: IPC调用主进程读取 (安全隔离)
步骤3: 主进程返回ArrayBuffer (高效传输)
步骤4: 渲染进程创建Blob (内存管理)
步骤5: 注册到wadouri (原生支持)
步骤6: Cornerstone3D渲染 (标准流程)
```

## 📊 方案优势

| 特点 | 描述 |
|------|------|
| ✅ **零服务器** | 无需HTTP服务，避免端口管理 |
| ✅ **原生支持** | 利用Cornerstone3D的dicomfile协议 |
| ✅ **安全隔离** | 遵循Electron最佳实践 |
| ✅ **高效传输** | 直接内存传输，无磁盘I/O |
| ✅ **离线可用** | 完全本地化，无需网络 |

## 🔄 对比其他方案

| 方案 | 改动级别 | 架构复杂度 | 实现难度 |
|------|----------|------------|----------|
| **本地Blob方案** | 中等 | 低 | 低 |
| HTTP服务器方案 | 高 | 高 | 高 |
| 远程数据方案 | 低 | 低 | 低 |

## 💡 实施建议

### 分阶段推进

**第一阶段**: 核心功能 (1天)
- IPC通信
- 文件读取
- Blob注册

**第二阶段**: 用户界面 (半天)
- 文件选择
- 状态显示
- 错误处理

**第三阶段**: 优化完善 (半天)
- 性能优化
- 大文件支持
- 缓存管理

### 最小改动原则

只需要修改以下模块：
- 主进程：新增文件读取服务
- 渲染进程：新增文件管理器
- UI组件：集成文件选择流程

**总计**: 约3-5个文件，~600行代码

## ✅ 验证方法

1. 选择本地DICOM文件
2. 验证文件读取成功
3. 检查dicomfile: URL生成
4. 确认Cornerstone3D渲染

## 🎯 核心价值

**对于你的需求"只需要打开dcm图片即可"**：

- ✅ **完全离线**: 无需网络连接
- ✅ **原生支持**: 符合DICOM标准
- ✅ **简单高效**: 技术路径清晰
- ✅ **安全可控**: 遵循安全最佳实践

---

**总结**: 这是目前技术条件下最简洁、可行的本地DICOM渲染方案。