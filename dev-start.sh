#!/bin/bash

# 医疗数据标记工具 - 开发启动脚本
# Medical Data Marker - Development Startup Script

echo "=================================================="
echo "    医疗数据标记工具 - 开发服务器启动"
echo "    Medical Data Marker - Dev Server Startup"
echo "=================================================="
echo ""

# 检查 Node.js
if ! command -v node &> /dev/null; then
    echo "❌ 错误：Node.js 未安装"
    echo "   请先安装 Node.js 18+"
    exit 1
fi

# 检查 npm
if ! command -v npm &> /dev/null; then
    echo "❌ 错误：npm 未安装"
    exit 1
fi

echo "✅ Node.js 版本: $(node --version)"
echo "✅ npm 版本: $(npm --version)"
echo ""

# 检查 node_modules
if [ ! -d "node_modules" ]; then
    echo "📦 依赖未安装，正在安装..."
    npm install
    if [ $? -ne 0 ]; then
        echo "❌ 依赖安装失败"
        exit 1
    fi
    echo ""
fi

# 编译 TypeScript
echo "🔨 编译 TypeScript..."
npx tsc -b
if [ $? -ne 0 ]; then
    echo "❌ TypeScript 编译失败"
    exit 1
fi

# 编译 preload 脚本
echo "🔨 编译 preload 脚本..."
node scripts/build-preload.js
if [ $? -ne 0 ]; then
    echo "❌ preload 脚本编译失败"
    exit 1
fi

echo ""
echo "🚀 启动开发服务器..."
echo ""
echo "  Vite: http://localhost:5173/"
echo "  网络: http://$(hostname -I | awk '{print $1}'):5173/"
echo ""
echo "  按 Ctrl+C 停止服务器"
echo ""

# 启动开发服务器
npm run dev
