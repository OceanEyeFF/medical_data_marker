#!/usr/bin/env node
/**
 * GDCM 二进制文件自动获取脚本
 *
 * 用途: 自动下载并提取各平台的 GDCM 预编译二进制文件
 * 使用: node scripts/setup-gdcm.js [--platform=<platform>]
 *
 * 支持平台:
 *   - linux-x64 (已有,可更新)
 *   - win32-x64
 *   - darwin-x64
 *   - darwin-arm64
 */

const fs = require('fs');
const path = require('path');
const https = require('https');
const { execSync } = require('child_process');

// ============================================================
// 配置
// ============================================================

const PLATFORMS = {
  'linux-x64': {
    name: 'Linux x86_64',
    condaPlatform: 'linux-64',
    exeName: 'gdcmconv',
    libExt: 'so*',
  },
  'win32-x64': {
    name: 'Windows x86_64',
    condaPlatform: 'win-64',
    exeName: 'gdcmconv.exe',
    libExt: 'dll',
  },
  'darwin-x64': {
    name: 'macOS Intel',
    condaPlatform: 'osx-64',
    exeName: 'gdcmconv',
    libExt: 'dylib',
  },
  'darwin-arm64': {
    name: 'macOS Apple Silicon',
    condaPlatform: 'osx-arm64',
    exeName: 'gdcmconv',
    libExt: 'dylib',
  },
};

const GDCM_VERSION = '3.0.24';
const BIN_DIR = path.join(__dirname, '..', 'resources', 'bin');

// ============================================================
// 工具函数
// ============================================================

function log(msg) {
  console.log(`[setup-gdcm] ${msg}`);
}

function error(msg) {
  console.error(`[setup-gdcm] ❌ ${msg}`);
}

function success(msg) {
  console.log(`[setup-gdcm] ✅ ${msg}`);
}

function checkCommand(command) {
  try {
    execSync(`${command} --version`, { stdio: 'pipe' });
    return true;
  } catch {
    return false;
  }
}

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

// ============================================================
// 获取方式
// ============================================================

/**
 * 方式1: 使用 conda (推荐，跨平台)
 */
async function setupViaC