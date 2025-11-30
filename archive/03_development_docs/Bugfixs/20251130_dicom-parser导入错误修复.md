### 【Bug 描述】

**问题现象**: 医疗数据标记工具在启动时无法解析 DICOM 文件，控制台输出 `Error: 解析DICOM文件失败: dicomParser.parseDicom is not a function` 错误，导致 DICOM 查看器功能完全不可用。

**触发条件**: 启动开发服务器并尝试加载 DICOM 文件时自动触发，具体表现为：
- 应用程序启动成功，Electron 窗口正常显示
- 尝试扫描 DICOM 目录或加载 DICOM 文件时立即报错
- 错误信息：`dicomParser.parseDicom is not a function`

**影响范围**: 
- 模块位置：`src/main/services/dicomService.ts` 第 49 行
- 影响功能：整个 DICOM 文件解析工作流
- 用户角色：使用 DICOM 查看功能的所有用户

### 【根本原因】

**技术根源**: `dicom-parser` 是一个 UMD（Universal Module Definition）格式的第三方库，在 ES 模块（ESM）环境中的导入行为与 CommonJS 不同。

**详细机制**:
1. 项目 `package.json` 设置 `"type": "module"`，所有 `.js` 文件被当作 ES 模块处理
2. 错误代码使用命名空间导入：`import * as dicomParser from 'dicom-parser'`
3. 在 ES 模块环境中，`dicom-parser` 的导出结构为：
   ```javascript
   {
     default: <包含 parseDicom 函数的对象>,
     'dicom-parser': <同样的对象>,
     module.exports: <同样的对象>
   }
   ```
4. 使用 `import * as` 语法时，函数实际位于 `default` 属性下
5. 直接访问 `dicomParser.parseDicom` 得到 `undefined`，导致 `TypeError: parseDicom is not a function`

**关键文件**: `src/main/services/dicomService.ts` 第 6 行（导入语句）

### 【解决方案】

**修复策略**: 改用默认导入语法，使 `dicomParser` 直接引用包含 `parseDicom` 函数的对象。

**核心改动**:
文件：`src/main/services/dicomService.ts`
```typescript
// 修改前（第 6 行）
import * as dicomParser from 'dicom-parser';

// 修改后（第 6 行）  
import dicomParser from 'dicom-parser';
```

**验证方式**:
1. 清理编译缓存：`rm -rf dist/ node_modules/.cache .tsbuildinfo`
2. 重新编译：`npx tsc --build --clean && npx tsc`
3. 验证编译输出：`dist/main/services/dicomService.js` 第 5 行应为 `import dicomParser from 'dicom-parser';`
4. 启动开发服务器：`npm run dev`
5. 确认控制台无 `dicomParser.parseDicom is not a function` 错误

### 【未来注意事项】

**类似问题复现场景**:
- 使用任何 UMD 格式库（dicom-parser、lodash、moment 等）在 ES 模块项目中
- 从 CommonJS 项目迁移到 ES 模块项目时
- 第三方库版本升级后导出格式发生变化时

**编码规范建议**:
1. 优先使用库的官方推荐导入方式
2. 对 UMD 格式库使用默认导入：`import libName from 'lib-name'`
3. 避免盲目使用命名空间导入：`import * as libName`
4. 在引入新库前验证其模块格式兼容性

**防御性编程措施**:
1. 在 TypeScript 配置中启用 `esModuleInterop: true`
2. 使用 `allowSyntheticDefaultImports: true`
3. 为第三方库添加类型定义并定期检查更新
4. 建立库版本升级检查清单，验证导入语法兼容性
