# 🧪 DICOM渲染功能测试指南

## 前提条件

✅ TypeScript编译已通过
✅ 开发服务器已启动 (http://localhost:5173)
✅ Electron应用正常运行

## 第一步：启动应用

```bash
# 在项目根目录执行
bash ./dev-start.sh
```

**期望输出：**
```
✅ VITE v5.4.21  ready in 167 ms
➜  Local:   http://localhost:5173/
➜  Network: http://172.18.164.120:5173/
✅ Preload script compiled successfully
✅ IPC处理器注册完成
```

## 第二步：选择DICOM文件

1. 在应用界面左侧面板
2. 点击"本地文件"标签
3. 点击"选择文件"按钮
4. 选择 `ExampleDatas/example_dcm.dcm`
5. 观察控制台输出

**期望控制台输出：**
```
[MainLayout] 开始读取文件: /path/to/example_dcm.dcm
[MainLayout] 文件读取成功: {fileName: "example_dcm.dcm", fileSize: 8223508}
[DicomFileManager] 文件已注册: {filePath: "...", fileIndex: 0, imageId: "dicomfile:0"}
[Cornerstone3D] 开始初始化...
[Cornerstone3D] DICOM图像加载器初始化完成
[Cornerstone3D] 核心渲染引擎初始化完成
[Cornerstone3D] 工具组件初始化完成
[Cornerstone3D] 初始化成功
[Cornerstone3D] cache已暴露到全局 (window.cache)
[DicomViewer] 开始初始化渲染引擎...
[DicomViewer] WebGL渲染模式信息: {...}
[DicomViewer] 容器尺寸: {width: XXX, height: 500}
[DicomViewer] 验证图像ID格式... {imageIds: ['dicomfile:0']}
[DicomViewer] ImageId "dicomfile:0" cache状态: {inCache: false, ...}
[DicomViewer] 开始加载图像栈... {imageIds: 1}
[DicomViewer] 图像栈设置成功
[DicomViewer] 开始渲染图像...
[DicomViewer] 渲染成功 ✅
```

## 第三步：运行调试测试脚本

在Electron应用的开发者工具控制台（按 `Ctrl+Shift+I`）中运行：

```javascript
// 复制粘贴 simple_test.js 的完整内容
```

**期望输出：**
```
🔍 === 简化DICOM加载测试 ===

1. 基础检查:
  cornerstoneWADOImageLoader: object
  cornerstoneWADOImageLoader.wadouri: object

2. 尝试加载图像 (dicomfile:0):
  检查wadouri fileManager...
  fileManager类型: object
  检查cornerstone缓存...
  ℹ️  图像不在缓存中，等待viewport.render()加载

3. 检查DICOM文件注册状态:
  已注册文件数量: 1
  已注册文件列表: ['0']

4. 检查Cornerstone3D渲染引擎状态:
  活动渲染引擎数量: 1
  渲染引擎ID: ['medicalViewerEngine']

=== 测试完成 ===
💡 提示：在应用中，通过viewport.render()会自动处理图像加载和渲染
```

## 第四步：验证渲染结果

### ✅ 成功标志

1. **界面显示**
   - DICOM查看器区域显示医学影像（灰度图像）
   - 图像应该是512x512像素或类似尺寸
   - 背景为深色（gray-800）

2. **控制台状态**
   - ✅ "DicomViewer 渲染成功"
   - ✅ 无WebGL警告（除了VMware软件渲染的info）
   - ✅ 容器尺寸合理（宽度 > 300px）

3. **交互功能**
   - 底部工具栏按钮可见
   - 图像信息显示在左上角
   - 可以点击"缩放"、"平移"等按钮

### ❌ 失败标志

1. **界面显示**
   - 黑屏或空白区域
   - 显示"渲染错误"提示
   - 只显示"暂无图像"文字

2. **控制台错误**
   - ❌ "DICOM图像渲染失败"
   - ❌ "Too many active WebGL contexts"
   - ❌ "Viewport is too small"

## 常见问题排查

### 问题1：图像不显示，黑屏

**可能原因：**
- 容器尺寸过小（width < 100px）
- WebGL上下文创建失败

**排查方法：**
```javascript
// 检查容器尺寸
const element = document.querySelector('.dicom-viewer');
console.log('容器尺寸:', element?.getBoundingClientRect());

// 检查WebGL支持
const canvas = document.createElement('canvas');
const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
console.log('WebGL支持:', !!gl);
```

### 问题2：文件读取失败

**可能原因：**
- 文件路径不存在
- 文件不是有效的DICOM格式
- 权限问题

**排查方法：**
```javascript
// 在终端检查文件
file ExampleDatas/example_dcm.dcm
# 应该是: DICOM medical imaging data

# 检查文件大小
ls -lh ExampleDatas/example_dcm.dcm
# 应该 > 0 bytes
```

### 问题3：重复初始化警告

**可能原因：**
- useEffect依赖问题
- React StrictMode双重调用

**解决方案：**
已修复！检查控制台是否还有：
```
[DicomViewer] 开始初始化渲染引擎...
```
应该只出现一次。

### 问题4：VMware特定问题

**症状：**
- 渲染速度慢
- WebGL回退到软件渲染

**VMware优化设置：**
1. 虚拟机设置 → 硬件 → 显示器
2. ☑️ 加速3D图形
3. 显存：尽可能高（512MB+）

**或使用CPU渲染模式：**
已自动启用，无需额外操作。

## VMware性能预期

### 硬件配置
- **显卡**: VMware SVGA3D (Mesa 21.2.6)
- **渲染**: 软件渲染 (llvmpipe)
- **性能**: 中等（相比物理机GPU较慢）

### 预期性能指标
- **图像加载**: 1-3秒
- **渲染速度**: 5-15 FPS
- **内存使用**: 200-500MB

### 可接受范围
✅ **正常**：
- 图像成功显示
- 基本交互响应
- 控制台无严重错误

⚠️ **注意**：
- 渲染速度慢（正常，VMware限制）
- 部分WebGL info消息（正常）

❌ **不正常**：
- 图像不显示
- 应用崩溃
- 严重WebGL错误

## 验证清单

- [ ] 应用启动成功
- [ ] 选择DICOM文件无错误
- [ ] 控制台显示"渲染成功"
- [ ] 界面显示医学影像
- [ ] 工具栏按钮可见
- [ ] 基本交互功能正常
- [ ] 无严重控制台错误

## 物理机测试建议

如果VMware环境性能不佳，建议在物理机上测试：

### 硬件要求
- **显卡**: NVIDIA/AMD 独立显卡
- **内存**: 8GB+
- **CPU**: 支持硬件加速

### 测试步骤
1. 将项目迁移到物理机
2. 安装依赖: `npm install`
3. 启动开发服务器
4. 重复上述测试流程

### 预期改进
- 图像加载更快（<1秒）
- 渲染速度更高（30+ FPS）
- 无WebGL警告
- 更流畅的交互

## 技术支持

### 日志收集
如果仍有问题，请收集以下信息：

1. **控制台完整输出**（从启动到渲染完成）
2. **实际界面截图**
3. **系统信息**
```bash
glxinfo | grep -i opengl
lspci | grep -i vga
```

4. **VMware设置截图**
   - 虚拟机设置 → 硬件 → 显示器

### 报告格式
```
环境: VMware Workstation + Ubuntu 20.04
问题: [描述问题]
期望: [期望结果]
实际: [实际结果]
控制台: [错误信息]
截图: [附截图]
```

## 总结

**当前状态：**
- ✅ TypeScript编译通过
- ✅ 核心功能已实现
- ✅ VMware优化已应用
- ✅ CPU渲染模式已启用

**预期结果：**
- 在VMware中可以基本使用
- 图像应该能显示（可能有延迟）
- 功能完整但性能受限

**如果图像显示正常，说明修复成功！** 🎉
