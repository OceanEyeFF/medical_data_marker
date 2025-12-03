# 🧪 临时测试脚本目录

> 本目录包含开发过程中创建的测试和调试脚本
> 清理时间: 2025-12-03

## 🧪 测试脚本列表

### 验证测试脚本

1. **js_validation_test.js** ⭐ **推荐**
   - 纯JavaScript验证脚本（无TypeScript语法）
   - 可以在浏览器控制台直接执行
   - 验证Cornerstone3D初始化状态
   - 检查window.cache和fileManager
   - **使用方法**: 复制内容到浏览器Console执行

2. **correct_validation_test.js**
   - 基于实际Cornerstone3D API的正确验证脚本
   - 检查cache.getImage和cache.getVolumes方法
   - 验证文件注册机制
   - **状态**: ✅ 功能正确

3. **final_validation_test.js**
   - 最终验证测试脚本
   - 包含DICOMImageLoader初始化检查
   - 检查渲染引擎状态
   - **状态**: ⚠️ 包含TypeScript语法，无法直接在Console执行

### 专项测试脚本

4. **test_dicom_loading.js**
   - DICOM文件加载专项测试
   - 验证文件读取和解析功能
   - 测试不同DICOM格式兼容性

5. **test_webgl.js**
   - WebGL环境检测脚本
   - 检查浏览器WebGL支持
   - 验证WebGL上下文创建
   - 调试VMware环境下的软件渲染

6. **file_registration_test.js**
   - 文件注册机制专项测试
   - 验证wadouri文件管理器
   - 测试fileManager.add和fileManager.get方法

### 调试工具脚本

7. **deep_investigation.js**
   - 深度调试调查脚本
   - 详细的组件状态检查
   - 辅助问题定位

8. **quick_console_test.js**
   - 快速控制台测试
   - 简单的功能验证
   - 基础的API可用性检查

9. **simple_test.js**
   - 最简单的测试脚本
   - 基础功能验证
   - 快速冒烟测试

## 📋 使用指南

### 浏览器控制台执行

```javascript
// 方法1: 复制 js_validation_test.js 的全部内容
// 粘贴到浏览器的开发者工具 Console 中按回车执行

// 方法2: 读取文件内容后执行
fetch('/temp_tests/js_validation_test.js')
  .then(response => response.text())
  .then(code => eval(code));
```

### 在代码中引用

```javascript
// 在React组件中动态加载测试脚本
import testScript from './temp_tests/js_validation_test.js';

// 或使用动态导入
const runTest = async () => {
  const module = await import('./temp_tests/js_validation_test.js');
  // 执行测试
};
```

## 🔍 常见测试场景

### 场景1: 验证Cornerstone3D初始化
```bash
# 执行脚本
js_validation_test.js

# 期望结果
✓ Cornerstone3D初始化: ✅
✓ Cache实例正确: ✅
✓ FileManager可用: ✅
```

### 场景2: 检查文件注册状态
```bash
# 使用脚本
correct_validation_test.js

# 查看输出
📦 当前缓存中的volume数量: X
📁 已注册文件数量: X
```

### 场景3: WebGL环境检测
```bash
# 执行脚本
test_webgl.js

# 查看输出
WebGL支持: true/false
WebGL版本: "webgl2" 或 "webgl"
渲染器信息: ...
```

## 🎯 推荐测试流程

### 步骤1: 基础验证
```javascript
// 在Console执行
console.log('=== 基础检查 ===');
console.log('window.cache:', !!window.cache);
console.log('cornerstoneWADOImageLoader:', !!window.cornerstoneWADOImageLoader);
```

### 步骤2: 完整验证
```javascript
// 复制 js_validation_test.js 全部内容到Console执行
```

### 步骤3: 专项测试（如果有问题）
```bash
# WebGL检测
test_webgl.js

# 文件注册检测
file_registration_test.js

# DICOM加载检测
test_dicom_loading.js
```

## 📊 脚本状态说明

| 脚本 | 状态 | 用途 | 语法 |
|------|------|------|------|
| js_validation_test.js | ✅ 正常 | 完整验证 | 纯JavaScript |
| correct_validation_test.js | ✅ 正常 | 组件检查 | 纯JavaScript |
| final_validation_test.js | ⚠️ 语法错误 | 完整检查 | 包含TypeScript语法 |
| test_webgl.js | ✅ 正常 | WebGL检测 | 纯JavaScript |
| file_registration_test.js | ✅ 正常 | 文件注册 | 纯JavaScript |
| test_dicom_loading.js | ✅ 正常 | DICOM加载 | 纯JavaScript |

## ⚠️ 注意事项

1. **执行环境**
   - 测试脚本需要在应用运行后执行
   - 确保Cornerstone3D已完成初始化
   - 建议在选择DICOM文件前执行验证

2. **语法兼容**
   - 只有 **纯JavaScript** 脚本可以在Console中直接执行
   - 包含 `(window as any)` 的脚本会报错
   - 优先使用 `js_validation_test.js`

3. **性能影响**
   - 测试脚本可能会影响渲染性能
   - 建议在调试完成后移除或注释测试代码
   - 不要在生产环境执行测试脚本

## 🔗 相关资源

- **源码**: `/src/renderer/utils/cornerstoneInit.ts`
- **组件**: `/src/renderer/components/MainLayout.tsx`
- **文档**: `/temp_docs/README.md`
- **验证示例**: `js_validation_test.js` (推荐)

## 📝 开发建议

1. **调试优先**: 使用 `js_validation_test.js` 进行快速验证
2. **问题定位**: 使用专项测试脚本定位具体问题
3. **语法检查**: 确保脚本在浏览器Console中可执行
4. **结果记录**: 记录测试结果以便后续分析

---

**创建时间**: 2025-12-03 14:04:12
**最后更新**: 2025-12-03 14:04:12
**推荐脚本**: js_validation_test.js (纯JavaScript版本)
