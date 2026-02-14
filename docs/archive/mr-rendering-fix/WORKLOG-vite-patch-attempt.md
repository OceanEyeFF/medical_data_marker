# 工作归档：Vite Patch 方案尝试记录

> **日期**: 2026-02-10 ~ 2026-02-11
> **状态**: ❌ 方案失败，已归档
> **结论**: Vite 正则 Patch dicomParser 内部逻辑的方案不可行，需要换方向

---

## 1. 本轮任务目标

修复 Philips MR DICOM 文件中私有标签 `(2001,105f)` 导致的 dicomParser 崩溃。

**尝试方案**: 通过 Vite 插件在构建期 patch `dicomParser.js` 的 `readDicomElementExplicit` 函数，为 `UN + undefined length` 添加四级 fallback 链。

---

## 2. 完成的工作清单

### 2.1 代码变更

| 文件 | 变更类型 | 内容 | 当前状态 |
|------|---------|------|---------|
| `src/renderer/utils/viteDicomParserPatch.ts` | 修改 | 添加 dicomParser UN 分支 patch + min.js 支持 | 存在但未生效 |
| `src/renderer/utils/cornerstoneInit.ts` | 修改 | 添加运行时 patch 自检函数 `verifyDicomParserPatch()` | 存在 |
| `tests/unit/viteDicomParserPatch.test.ts` | 新增 | 4 个单元测试（plugin transform 逻辑） | 存在 |
| `tests/unit/dicomParserPatch.test.ts` | 新增 | codex 生成的测试文件 | 存在 |
| `.claude/specs/dicom-parser-crash-fix/dev-plan.md` | 新增 | 开发计划文档 | 存在 |

### 2.2 验证结果

| 检查项 | 结果 |
|--------|------|
| TypeScript 类型检查 | ✅ 通过 |
| Vite 构建日志（dataSetCacheManager patch） | ✅ 成功应用 |
| Vite 构建日志（dicomParser UN 分支 patch） | ⚠️ 日志显示未匹配 |
| 加载 Philips MR 测试文件 | ❌ 仍然崩溃 |
| 控制台 fallback 警告 | ❌ 未出现 |
| 像素数据 x7fe00010 | ❌ 不存在 |

### 2.3 使用的 AI 后端

| 任务 | 后端 | 完成状态 |
|------|------|---------|
| T1: Vite Plugin Patch 实现 | codex | ✅ 完成（代码已写入） |
| T2: 回归测试套件 | codex | ✅ 完成（文件已生成） |
| T3: 运行时自检 | claude → 手动 | ✅ 完成（手动补全） |

---

## 3. 失败原因分析

### 3.1 根本原因：正则匹配不到 Vite 转换后的代码

Vite 在处理 `dicom-parser` 时会经过以下转换：
1. **预构建 (optimizeDeps)**: `dicomParser.min.js` → ESM 格式
2. **Scope Hoisting**: 内部函数引用被重命名
3. **Tree Shaking**: 未使用的导出被移除

我们的正则模式：
```javascript
// 非压缩版
/} else if \(element\.vr === 'UN'\) \{[\s\S]*?return element;\s*\}/

// 压缩版
/\("UN"===a\.vr\?F:x\)\(e,a\)/
```

**问题**: Vite 预构建后的代码结构与原始 `dicomParser.js` / `dicomParser.min.js` 不同，变量名和函数引用都已改变，正则无法匹配。

### 3.2 即使匹配成功也可能无效

替换代码中引用的内部函数名：
- `_readSequenceElementImplicit_js__WEBPACK_IMPORTED_MODULE_2__` — Webpack 格式
- `_readTag_js__WEBPACK_IMPORTED_MODULE_3__` — Webpack 格式
- `_findAndSetUNElementLength_js__WEBPACK_IMPORTED_MODULE_1__` — Webpack 格式

这些是 Webpack 的模块引用格式，但 Vite 使用 ESM，转换后这些标识符根本不存在。

### 3.3 这条路为什么走不通

```
总结：三层嵌套的脆弱性

Layer 1: 正则匹配 → 依赖代码结构不变（Vite 版本升级可能破坏）
Layer 2: 函数引用 → 依赖打包器的模块格式（Webpack vs ESM vs CJS）
Layer 3: 运行时行为 → 依赖 dicomParser 内部实现细节（版本升级可能改变）

任何一层变化都会导致 patch 失效，且失效后无明显错误提示。
```

---

## 4. 历史尝试总结（共 7 次）

| # | 方案 | 状态 | 失败原因 |
|---|------|------|---------|
| 1 | ESM 运行时覆盖 `parseDicom` | ❌ | ESM 命名空间只读 |
| 2 | `errorInterceptor` 配置 | ❌ | `dicomfile:` 协议不走 interceptor |
| 3 | Vite 注入 `strict: false` | ❌ | strict 不影响 SQ 解析逻辑 |
| 4 | Vite catch 块部分数据容错 | ❌ | 崩溃在 15%，部分数据无像素 |
| 5 | Vite `vrCallback` 重试 | ❌ | Explicit VR 文件不调用 vrCallback |
| 6 | 升级 Cornerstone3D 版本 | ❌ | 核心文件未变，dicomParser 仍 1.8.21 |
| **7** | **Vite patch dicomParser UN 分支** | **❌** | **正则无法匹配 Vite 转换后的代码** |

---

## 5. 关键认知

### 5.1 问题本质

这不是一个 Bug，而是 **标准与厂商实现的结构性冲突**：

```
DICOM 标准 CP-246 规定：
  UN + undefined length → 应当作 Implicit SQ 处理

Philips 实际做法：
  (2001,105f) VR=UN, Length=0xFFFFFFFF → 这是私有二进制数据块，不是 SQ

dicomParser 的行为：
  严格遵循标准 → 尝试 SQ 解析 → 找不到 item tag → 崩溃
```

### 5.2 GPT 的关键判断

> **"Cornerstone3D + dicomParser 本来就不是为'对抗厂商私有协议'而生的"**
>
> 真正的医学影像系统，私有协议在服务器端被"驯服"，Web Viewer 只吃"标准饲料"。
>
> **你卡的是入口，不是整条管线。**

### 5.3 架构认知转变

```
❌ 之前的思路：
   "怎么让前端 JS 解析器处理私有编码？"
   → 越来越脆弱的 Patch 链

✅ 正确的思路：
   "影像系统 = 输入驱动层 + 显示交互层"
   → Cornerstone3D = 优秀的显示交互层（保留）
   → 需要补一个输入驱动层（新增）
   → Electron 主进程是天然的驱动层容器
```

---

## 6. 测试数据信息

- **路径**: `ExampleDatas/MR/1.2.826.0.1.3680043.2.461.10039838.2899504379`
- **文件数**: 48 个 DICOM 文件
- **单个大小**: ~156KB
- **Transfer Syntax**: `1.2.840.10008.1.2.4.70` (JPEG Lossless, SV1)
- **崩溃标签**: `(2001,105f)` at offset 4286
- **崩溃点**: offset 24375（文件约 15% 处）

---

## 7. 文件清理建议

以下文件在新方案实施后可以考虑清理：

| 文件 | 建议 |
|------|------|
| `viteDicomParserPatch.ts` 中的 dicomParser patch 部分 | 删除 UN 分支 patch，保留 dataSetCacheManager patch |
| `cornerstoneInit.ts` 中的 `verifyDicomParserPatch()` | 保留但简化（只检查 dataSetCacheManager patch） |
| `tests/unit/viteDicomParserPatch.test.ts` | 更新测试，移除 dicomParser patch 测试 |
| `tests/unit/dicomParserPatch.test.ts` | 删除 |
| `.claude/specs/dicom-parser-crash-fix/dev-plan.md` | 归档 |

---

*归档人: 浮浮酱*
*归档日期: 2026-02-11*
