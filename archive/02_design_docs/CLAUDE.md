# 📋 文档模块 (docs/)

**导航路径**：`← [返回根目录](../CLAUDE.md)`

## 模块概览

文档模块包含项目的完整文档体系，涵盖架构设计、工程实施计划、工作流程设计和详细的任务分解。文档采用Markdown格式编写，支持版本控制和协作编辑。

## 目录结构

```
docs/
├── Designs/                    # 设计文档
│   ├── SoftwareArchitectureDesign.md
│   ├── EngineeringImplementationPlan.md
│   └── WorkFlowDesign.md
├── Tasks/                      # 任务文档
│   ├── AI_Code_Implementation_Guide_Stable_Path.md
│   └── Tasks_1~Tasks_21/       # 21个任务分解文档
└── Code Constructions/         # 代码构建指南
```

## 核心文档

### 🎨 设计文档 (Designs/)

**位置**：`/docs/Designs`

**职责**：存储项目的核心设计文档，包括架构设计、工程计划和流程设计

**关键文件**：

#### 1. SoftwareArchitectureDesign.md
- **描述**：前后端分离架构详细设计
- **内容**：前端架构、后端架构、数据模型、API设计、模块依赖关系
- **技术栈**：React/Vue (前端) + Python (后端)
- **特色功能**：DICOM序列管理、CT/UID目录结构支持

#### 2. EngineeringImplementationPlan.md
- **描述**：工程实施计划和任务分解
- **内容**：任务分解、阶段规划、双路径优先级排序
- **阶段划分**：
  - 基础框架搭建 (25%)
  - 核心功能实现 (45%)
  - 集成与验证 (20%)
  - 部署与收尾 (10%)
- **任务数量**：21个详细任务 (T1-T21)

#### 3. WorkFlowDesign.md
- **描述**：工作流程设计
- **内容**：用户工作流程、图像导航流程、标注工作流程

### 📝 任务文档 (Tasks/)

**位置**：`/docs/Tasks`

**职责**：存储详细的任务实施文档和AI实现指南

**关键文件**：

#### AI_Code_Implementation_Guide_Stable_Path.md
- **描述**：AI代码实现的稳定路径指南
- **内容**：代码实现的策略、模式和最佳实践
- **适用范围**：作为开发团队的代码实现参考

#### Tasks_1/ (Task1 - 前端项目初始化与路由搭建)
- **任务类型**：前端应用
- **估算占比**：8%
- **描述**：创建项目结构，配置基础路由，实现主页、工作区和配置页面的基础框架
- **相关任务**：T1

#### Tasks_10/ (Task10 - 后端项目初始化与API框架搭建)
- **任务类型**：后端服务
- **估算占比**：5%
- **描述**：创建项目结构，配置API框架，设置基础中间件
- **相关任务**：T10

#### Tasks_11/ (Task11 - API控制器实现)
- **任务类型**：API层
- **估算占比**：9%
- **描述**：实现DirectoryController、DicomController、MarkerController、ConfigController
- **相关任务**：T11

#### Tasks_12/ (Task12 - 应用服务层实现)
- **任务类型**：应用服务层
- **估算占比**：7%
- **描述**：实现WorkflowManager、ProgressManager、SequenceManager等服务组件
- **相关任务**：T12

#### Tasks_13/ (Task13 - 核心业务层实现)
- **任务类型**：核心业务层
- **估算占比**：8%
- **描述**：实现DicomProcessor、MarkerManager、DirectoryAnalyzer等业务组件
- **相关任务**：T13

#### Tasks_14/ (Task14 - 数据访问层实现)
- **任务类型**：数据访问层
- **估算占比**：6%
- **描述**：实现FileSystemManager、DicomDataStore、MarkerDataStore等数据组件
- **相关任务**：T14

#### Tasks_15/ (Task15 - 基础设施层实现)
- **任务类型**：基础设施层
- **估算占比**：4%
- **描述**：实现ConfigManager、Logger、DicomLibWrapper等基础组件
- **相关任务**：T15

#### Tasks_16/ (Task16 - 数据模型定义与实现)
- **任务类型**：跨层
- **估算占比**：4%
- **描述**：定义并实现DicomData、Marker、DirectoryInfo、DicomSequence、ConfigData等数据模型
- **相关任务**：T16

#### Tasks_17/ (Task17 - API端点实现与测试)
- **任务类型**：API层
- **估算占比**：5%
- **描述**：实现并测试所有API端点，确保前后端通信正常
- **相关任务**：T17

#### Tasks_18/ (Task18 - 集成测试与验证)
- **任务类型**：跨层
- **估算占比**：3%
- **描述**：执行系统集成测试，验证各模块协同工作
- **相关任务**：T18

#### Tasks_19/ (Task19 - 性能优化实现)
- **任务类型**：跨层
- **估算占比**：4%
- **描述**：实现图像缓存、多线程处理、按需加载等性能优化
- **相关任务**：T19

#### Tasks_20/ (Task20 - 部署与安装脚本编写)
- **任务类型**：基础设施
- **估算占比**：3%
- **描述**：编写前端构建、后端部署和开发环境配置脚本
- **相关任务**：T20

#### Tasks_21/ (Task21 - 文档与用户手册编写)
- **任务类型**：文档
- **估算占比**：3%
- **描述**：编写用户手册、技术文档和部署指南
- **相关任务**：T21

### 🔧 代码构建指南 (Code Constructions/)

**位置**：`/docs/Code Constructions`

**职责**：存储代码构建和开发的指导性文档

## 依赖关系

### 文档依赖链
```
WorkFlowDesign.md
    ↓
SoftwareArchitectureDesign.md
    ↓
EngineeringImplementationPlan.md
    ↓
Tasks_1~Tasks_21
    ↓
AI_Code_Implementation_Guide_Stable_Path.md
```

### 模块依赖
- **设计文档** → 任务文档：设计指导实施
- **任务文档** → 代码构建指南：任务指导编码

## 使用指南

### 查阅顺序
1. 优先阅读：[WorkFlowDesign.md](./Designs/WorkFlowDesign.md)
2. 理解架构：[SoftwareArchitectureDesign.md](./Designs/SoftwareArchitectureDesign.md)
3. 制定计划：[EngineeringImplementationPlan.md](./Designs/EngineeringImplementationPlan.md)
4. 实施任务：查看对应的 Tasks_X/ 目录

### 文档维护
- ✅ 任务完成后更新相关文档
- ✅ 架构变更时同步更新设计文档
- ✅ 使用中文编写，保持术语一致性

## 相关链接

- [根目录](../CLAUDE.md)
- [设计文档](./Designs/)
- [任务文档](./Tasks/)
- [.spec-workflow/](../.spec-workflow/)

---

**最后更新**：2025-11-21
**文档类型**：项目文档
