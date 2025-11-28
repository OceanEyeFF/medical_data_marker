@echo off
chcp 65001 >nul

REM 医疗数据标记工具 - 开发启动脚本
REM Medical Data Marker - Development Startup Script

echo ==================================================
echo     医疗数据标记工具 - 开发服务器启动
echo     Medical Data Marker - Dev Server Startup
echo ==================================================
echo.

REM 检查 Node.js
node --version >nul 2>&1
if errorlevel 1 (
    echo ❌ 错误：Node.js 未安装
    echo    请先安装 Node.js 18+
    pause
    exit /b 1
)

REM 检查 npm
npm --version >nul 2>&1
if errorlevel 1 (
    echo ❌ 错误：npm 未安装
    pause
    exit /b 1
)

echo ✅ Node.js 版本:
node --version
echo ✅ npm 版本:
npm --version
echo.

REM 检查 node_modules
if not exist "node_modules" (
    echo 📦 依赖未安装，正在安装...
    npm install
    if errorlevel 1 (
        echo ❌ 依赖安装失败
        pause
        exit /b 1
    )
    echo.
)

REM 编译 TypeScript
echo 🔨 编译 TypeScript...
npx tsc -b
if errorlevel 1 (
    echo ❌ TypeScript 编译失败
    pause
    exit /b 1
)

REM 编译 preload 脚本
echo 🔨 编译 preload 脚本...
node scripts\build-preload.js
if errorlevel 1 (
    echo ❌ preload 脚本编译失败
    pause
    exit /b 1
)

echo.
echo 🚀 启动开发服务器...
echo.
echo   Vite: http://localhost:5173/
echo.
echo   按 Ctrl+C 停止服务器
echo.

REM 启动开发服务器
npm run dev

pause
