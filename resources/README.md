# resources/ - 平台二进制资源

此目录存放 Electron 打包时需要的平台特定二进制文件。

## GDCM 转码工具

`bin/` 目录包含 GDCM 预编译二进制及其依赖库，用于 DICOM 转码服务。

### 目录结构

```
resources/bin/
├── linux-x64/          # Linux x86_64
│   ├── gdcmconv        # GDCM 转码工具
│   └── lib/            # GDCM 依赖库 (.so)
├── darwin-x64/         # macOS Intel (待补充)
│   ├── gdcmconv
│   └── lib/
├── darwin-arm64/       # macOS Apple Silicon (待补充)
│   ├── gdcmconv
│   └── lib/
└── win32-x64/          # Windows x64 (待补充)
    ├── gdcmconv.exe
    └── lib/            # GDCM 依赖库 (.dll)
```

### 生成方式

二进制文件不入 Git 仓库。在各平台上运行收集脚本生成：

```bash
bash scripts/collect-gdcm-binary.sh
```

### 前提条件

| 平台 | 安装命令 |
|------|---------|
| Ubuntu/Debian | `sudo apt install libgdcm-tools` |
| macOS | `brew install gdcm` |
| Windows | 下载 [GDCM 安装包](https://github.com/malaterre/GDCM/releases) |

### 打包集成

Electron Builder 通过 `extraResources` 自动将对应平台的二进制打入安装包：

```yaml
# electron-builder.yml
extraResources:
  - from: resources/bin/${platform}-${arch}/
    to: bin/
```

运行时，`DicomTranscodeService` 会优先查找打包路径的 `gdcmconv`。
