# GDCM 跨平台支持计划

> **状态**: 📋 规划文档（未实施）
> **版本**: v1.0
> **日期**: 2026-02-24
> **适用项目**: 医疗数据标记工具 v1.2.0+

---

## ⚠️ 重要说明

**本文档是跨平台GDCM支持的技术方案规划文档，当前项目专注于Linux平台开发。**

Windows 和 macOS 支持将在Linux界面优化完成后再考虑实施。

---

## 📋 概述

本项目使用 GDCM (Grassroots DICOM) 工具进行 DICOM 文件转码，以解决厂商私有序列导致的解析崩溃问题。

**当前状态**:
- ✅ **Linux x64**: 已包含并测试 (GDCM 3.0.x)
- 📋 **Windows x64**: 规划中（本文档提供技术方案）
- 📋 **macOS Intel**: 规划中（本文档提供技术方案）
- 📋 **macOS Apple Silicon**: 规划中（本文档提供技术方案）

---

## 🚀 快速开始

### Windows 平台

#### 方式1: 使用 Anaconda/Miniconda (推荐)

```powershell
# 1. 安装 Miniconda (如果没有)
# 下载: https://docs.conda.io/en/latest/miniconda.html

# 2. 创建临时环境并安装 GDCM
conda create -n gdcm-extract -c conda-forge gdcm=3.0.24
conda activate gdcm-extract

# 3. 复制二进制文件
# GDCM 可执行文件位于: %CONDA_PREFIX%\Library\bin\gdcmconv.exe
# DLL 依赖库位于: %CONDA_PREFIX%\Library\bin\*.dll

# 手动复制到项目目录:
copy "%CONDA_PREFIX%\Library\bin\gdcmconv.exe" "resources\bin\win32-x64\"
copy "%CONDA_PREFIX%\Library\bin\gdcm*.dll" "resources\bin\win32-x64\lib\"
copy "%CONDA_PREFIX%\Library\bin\CharLS.dll" "resources\bin\win32-x64\lib\"
copy "%CONDA_PREFIX%\Library\bin\openjp2.dll" "resources\bin\win32-x64\lib\"
copy "%CONDA_PREFIX%\Library\bin\json-c.dll" "resources\bin\win32-x64\lib\"
# 可能还需要其他依赖DLL，建议复制所有相关的

# 4. 清理临时环境
conda deactivate
conda env remove -n gdcm-extract
```

#### 方式2: 从源码编译

```powershell
# 需要: CMake, Visual Studio 2019+

# 1. 克隆 GDCM 源码
git clone https://github.com/malaterre/GDCM.git
cd GDCM

# 2. 配置构建
mkdir build
cd build
cmake -G "Visual Studio 16 2019" -A x64 ^
      -DGDCM_BUILD_APPLICATIONS=ON ^
      -DGDCM_BUILD_SHARED_LIBS=ON ^
      -DCMAKE_BUILD_TYPE=Release ^
      ..

# 3. 编译
cmake --build . --config Release

# 4. 复制文件
copy "bin\Release\gdcmconv.exe" "..\..\resources\bin\win32-x64\"
copy "bin\Release\*.dll" "..\..\resources\bin\win32-x64\lib\"
```

---

### macOS 平台

#### 方式1: 使用 Homebrew (推荐)

```bash
# 1. 安装 Homebrew (如果没有)
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

# 2. 安装 GDCM
brew install gdcm

# 3. 确定架构和路径
# Intel Mac (x64): /usr/local/opt/gdcm/
# Apple Silicon (arm64): /opt/homebrew/opt/gdcm/

# 4. 复制文件 (Intel Mac)
cp /usr/local/opt/gdcm/bin/gdcmconv resources/bin/darwin-x64/
cp /usr/local/opt/gdcm/lib/libgdcm*.dylib resources/bin/darwin-x64/lib/
cp /usr/local/opt/gdcm/lib/libCharLS.*.dylib resources/bin/darwin-x64/lib/
cp /usr/local/opt/gdcm/lib/libopenjp2.*.dylib resources/bin/darwin-x64/lib/
chmod +x resources/bin/darwin-x64/gdcmconv

# 或 (Apple Silicon)
cp /opt/homebrew/opt/gdcm/bin/gdcmconv resources/bin/darwin-arm64/
cp /opt/homebrew/opt/gdcm/lib/libgdcm*.dylib resources/bin/darwin-arm64/lib/
cp /opt/homebrew/opt/gdcm/lib/libCharLS.*.dylib resources/bin/darwin-arm64/lib/
cp /opt/homebrew/opt/gdcm/lib/libopenjp2.*.dylib resources/bin/darwin-arm64/lib/
chmod +x resources/bin/darwin-arm64/gdcmconv
```

#### 方式2: 使用 Conda

```bash
# 1. 创建临时环境
conda create -n gdcm-extract -c conda-forge gdcm=3.0.24
conda activate gdcm-extract

# 2. 复制文件 (根据架构选择)
# Intel Mac → darwin-x64
# Apple Silicon → darwin-arm64
cp $CONDA_PREFIX/bin/gdcmconv resources/bin/darwin-x64/
cp $CONDA_PREFIX/lib/libgdcm*.dylib resources/bin/darwin-x64/lib/
chmod +x resources/bin/darwin-x64/gdcmconv

# 3. 清理
conda deactivate
conda env remove -n gdcm-extract
```

---

## ✅ 验证安装

### Linux
```bash
./resources/bin/linux-x64/gdcmconv --version
# 预期输出: gdcmconv: gdcm 3.0.x
```

### Windows
```powershell
.\resources\bin\win32-x64\gdcmconv.exe --version
# 预期输出: gdcmconv: gdcm 3.0.x
```

### macOS
```bash
./resources/bin/darwin-x64/gdcmconv --version
# 或
./resources/bin/darwin-arm64/gdcmconv --version
# 预期输出: gdcmconv: gdcm 3.0.x
```

---

## 📦 所需文件清单

### Windows (win32-x64)

**必需文件**:
```
resources/bin/win32-x64/
├── gdcmconv.exe             # 主程序 (~100KB)
└── lib/
    ├── gdcmCommon.dll       # GDCM核心库
    ├── gdcmDICT.dll         # DICOM字典 (~2.5MB)
    ├── gdcmDSED.dll         # 数据集编辑
    ├── gdcmIOD.dll          # 信息对象
    ├── gdcmMSFF.dll         # 多帧/序列
    ├── gdcmjpeg8.dll        # JPEG编解码
    ├── gdcmjpeg12.dll
    ├── gdcmjpeg16.dll
    ├── CharLS.dll           # JPEG-LS
    ├── openjp2.dll          # JPEG2000
    └── json-c.dll           # JSON支持
```

### macOS (darwin-x64 / darwin-arm64)

**必需文件**:
```
resources/bin/darwin-x64/    (或 darwin-arm64)
├── gdcmconv                 # 主程序
└── lib/
    ├── libgdcmCommon.3.0.dylib
    ├── libgdcmDICT.3.0.dylib
    ├── libgdcmDSED.3.0.dylib
    ├── libgdcmIOD.3.0.dylib
    ├── libgdcmMSFF.3.0.dylib
    ├── libgdcmjpeg8.3.0.dylib
    ├── libgdcmjpeg12.3.0.dylib
    ├── libgdcmjpeg16.3.0.dylib
    ├── libCharLS.2.dylib
    ├── libopenjp2.7.dylib
    └── libjson-c.4.dylib
```

---

## 🔧 常见问题

### Q1: Windows 运行时提示缺少 DLL

**解决方案**:
1. 确保所有依赖 DLL 都复制到 `lib/` 目录
2. 安装 **Visual C++ Redistributable** (如果需要)
   - 下载: https://aka.ms/vs/17/release/vc_redist.x64.exe
3. 使用 `Dependencies Walker` 工具检查缺失的依赖

### Q2: macOS 提示 "无法打开，因为来自未知开发者"

**解决方案**:
```bash
# 移除隔离属性
xattr -d com.apple.quarantine resources/bin/darwin-*/gdcmconv
xattr -rd com.apple.quarantine resources/bin/darwin-*/lib/*.dylib
```

### Q3: Linux 提示 "共享库找不到"

**解决方案**:
```bash
# 设置 LD_LIBRARY_PATH
export LD_LIBRARY_PATH=/path/to/resources/bin/linux-x64/lib:$LD_LIBRARY_PATH
./resources/bin/linux-x64/gdcmconv --version

# 或使用 ldd 检查依赖
ldd resources/bin/linux-x64/gdcmconv
```

**注意**: 应用运行时会自动设置库路径，无需手动配置。

---

## 📚 参考资源

### 官方资源
- **GDCM 官网**: https://sourceforge.net/projects/gdcm/
- **GDCM GitHub**: https://github.com/malaterre/GDCM
- **GDCM 文档**: https://gdcm.sourceforge.net/

### 包管理器
- **conda-forge**: https://anaconda.org/conda-forge/gdcm
- **Homebrew**: https://formulae.brew.sh/formula/gdcm
- **Conan**: https://conan.io/center/recipes/gdcm

### 相关文档
- [DICOM 转码服务文档](../src/main/services/dicomTranscodeService.ts)
- [MR 渲染修复文档](../docs/archive/mr-rendering-fix/README.md)

---

## 📝 许可证

GDCM 使用 **BSD-2-Clause** 许可证。

**注意**: 分发应用时必须遵守 GDCM 许可证条款，建议在应用的"关于"页面或 LICENSE 文件中包含 GDCM 许可信息。

---

## 🆘 需要帮助？

如有问题，请参考:
1. 项目 README.md
2. GitHub Issues
3. GDCM 官方文档

---

**最后更新**: 2026-02-24
**维护者**: 医疗数据标记工具开发团队
