# GDCM 二进制文件说明

本目录包含用于DICOM文件转码的GDCM工具预编译二进制文件。

## 当前状态

**本项目当前专注于 Linux 平台开发**，Windows 和 macOS 支持将在未来版本中添加。

## 目录结构

```
resources/bin/
└── linux-x64/          # Linux x86_64 平台 ✅ 当前支持
    ├── gdcmconv        # GDCM转换工具
    └── lib/            # 共享库依赖
        └── *.so
```

## GDCM 版本

- **Linux x64**: GDCM 3.0.x ✅

## Linux GDCM 说明

当前版本已包含 Linux x64 平台的 GDCM 预编译二进制文件，无需额外安装。

### 如需更新 Linux GDCM

使用 conda-forge:
```bash
# 创建临时环境
conda create -n gdcm-tmp -c conda-forge gdcm
conda activate gdcm-tmp

# 复制二进制文件
cp $CONDA_PREFIX/bin/gdcmconv resources/bin/linux-x64/
cp $CONDA_PREFIX/lib/*.so* resources/bin/linux-x64/lib/

# 清理
conda deactivate
conda env remove -n gdcm-tmp
```

## 验证 GDCM

```bash
./resources/bin/linux-x64/gdcmconv --version
```

预期输出：
```
gdcmconv: gdcm 3.0.x
```

## 跨平台支持

Windows 和 macOS 支持计划在未来版本中添加。相关技术方案已归档在 `docs/archive/GDCM_CROSS_PLATFORM_PLAN.md`。

## 许可证

GDCM 使用 BSD-2-Clause 许可证。

## 参考链接

- **GDCM 官网**: https://sourceforge.net/projects/gdcm/
- **GDCM GitHub**: https://github.com/malaterre/GDCM
- **conda-forge**: https://anaconda.org/conda-forge/gdcm
