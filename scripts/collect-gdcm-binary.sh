#!/usr/bin/env bash
# ============================================================
# GDCM 二进制收集脚本
#
# 用法:
#   Linux/macOS:  bash scripts/collect-gdcm-binary.sh
#   指定平台:     PLATFORM=darwin-arm64 bash scripts/collect-gdcm-binary.sh
#
# 功能:
#   自动检测当前平台, 收集 gdcmconv 和其所有 GDCM 专属依赖库,
#   放到 resources/bin/<platform>/ 目录下, 供 Electron 打包使用。
#
# 支持平台:
#   - linux-x64    (Ubuntu/Debian: apt install libgdcm-tools)
#   - linux-arm64  (需要 ARM64 版 GDCM)
#   - darwin-x64   (brew install gdcm)
#   - darwin-arm64  (brew install gdcm)
#   - win32-x64    (需要手动下载 GDCM Windows 安装包)
# ============================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

# 自动检测平台
detect_platform() {
  local os arch
  os="$(uname -s | tr '[:upper:]' '[:lower:]')"
  arch="$(uname -m)"

  case "$os" in
    linux)  os="linux" ;;
    darwin) os="darwin" ;;
    *)      echo "❌ 不支持的操作系统: $os"; exit 1 ;;
  esac

  case "$arch" in
    x86_64|amd64) arch="x64" ;;
    aarch64|arm64) arch="arm64" ;;
    *)             echo "❌ 不支持的架构: $arch"; exit 1 ;;
  esac

  echo "${os}-${arch}"
}

PLATFORM="${PLATFORM:-$(detect_platform)}"
DEST_DIR="${PROJECT_ROOT}/resources/bin/${PLATFORM}"
LIB_DIR="${DEST_DIR}/lib"

echo "============================================"
echo "  GDCM 二进制收集工具"
echo "  平台: ${PLATFORM}"
echo "  目标: ${DEST_DIR}"
echo "============================================"
echo ""

# 检测 gdcmconv
GDCMCONV_PATH="$(command -v gdcmconv 2>/dev/null || true)"
if [ -z "$GDCMCONV_PATH" ]; then
  echo "❌ 未找到 gdcmconv, 请先安装 GDCM:"
  case "$PLATFORM" in
    linux-*)  echo "   sudo apt install libgdcm-tools" ;;
    darwin-*) echo "   brew install gdcm" ;;
    *)        echo "   请参考 GDCM 文档" ;;
  esac
  exit 1
fi

echo "✅ 找到 gdcmconv: ${GDCMCONV_PATH}"
echo "   版本: $(gdcmconv --version 2>&1 | head -1)"
echo ""

# 创建目标目录
mkdir -p "$LIB_DIR"

# 复制主程序
cp "$GDCMCONV_PATH" "$DEST_DIR/gdcmconv"
chmod +x "$DEST_DIR/gdcmconv"
echo "📦 gdcmconv ($(du -h "$DEST_DIR/gdcmconv" | cut -f1))"

# 收集依赖库 (仅 GDCM 专属, 排除系统库)
collect_linux_libs() {
  local libs
  libs=$(ldd "$GDCMCONV_PATH" | grep -v 'linux-vdso\|ld-linux' | awk '{print $3}' | grep -v '^$')

  # GDCM 专属库名称模式
  local gdcm_patterns="libgdcm|libCharLS|libopenjp2|libjson-c"

  for lib in $libs; do
    local name
    name=$(basename "$lib")
    if echo "$name" | grep -qE "$gdcm_patterns"; then
      local real
      real=$(readlink -f "$lib")
      # 用 soname 作为目标文件名 (保持 .so.X.Y 后缀)
      local soname
      soname=$(basename "$lib")
      cp "$real" "$LIB_DIR/$soname"
      echo "📦 $soname ($(du -h "$LIB_DIR/$soname" | cut -f1))"
    fi
  done
}

collect_darwin_libs() {
  local libs
  libs=$(otool -L "$GDCMCONV_PATH" | tail -n +2 | awk '{print $1}')

  local gdcm_patterns="libgdcm|libCharLS|libopenjp2|libjson-c"

  for lib in $libs; do
    local name
    name=$(basename "$lib")
    if echo "$name" | grep -qE "$gdcm_patterns"; then
      if [ -f "$lib" ]; then
        cp "$lib" "$LIB_DIR/$name"
        echo "📦 $name ($(du -h "$LIB_DIR/$name" | cut -f1))"
      else
        echo "⚠️ 库文件不存在: $lib"
      fi
    fi
  done
}

case "$PLATFORM" in
  linux-*)
    collect_linux_libs
    ;;
  darwin-*)
    collect_darwin_libs
    ;;
  *)
    echo "⚠️ 请手动收集 ${PLATFORM} 平台的 GDCM 库文件到 ${LIB_DIR}/"
    ;;
esac

echo ""
echo "--- 验证 ---"

# 验证
case "$PLATFORM" in
  linux-*)
    if LD_LIBRARY_PATH="$LIB_DIR" "$DEST_DIR/gdcmconv" --version >/dev/null 2>&1; then
      echo "✅ 验证通过! gdcmconv 可使用打包的库正常运行"
    else
      echo "❌ 验证失败! gdcmconv 无法使用打包的库运行"
      echo "   尝试: LD_LIBRARY_PATH=$LIB_DIR $DEST_DIR/gdcmconv --version"
      exit 1
    fi
    ;;
  darwin-*)
    if DYLD_LIBRARY_PATH="$LIB_DIR" "$DEST_DIR/gdcmconv" --version >/dev/null 2>&1; then
      echo "✅ 验证通过! gdcmconv 可使用打包的库正常运行"
    else
      echo "❌ 验证失败!"
      exit 1
    fi
    ;;
esac

echo ""
echo "--- 汇总 ---"
du -sh "$DEST_DIR/"
echo ""
echo "✅ 完成! 二进制已收集到: ${DEST_DIR}/"
echo "   下次构建 Electron 应用时将自动包含这些文件"
