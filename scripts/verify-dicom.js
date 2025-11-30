#!/usr/bin/env node

/**
 * DICOM文件验证脚本
 * 用于快速检查DICOM文件是否有效
 * 使用方法: node verify-dicom.js <文件路径>
 */

const fs = require('fs');
const path = require('path');

/**
 * 验证DICOM文件
 * @param {string} filePath - 文件路径
 * @returns {Object} 验证结果
 */
function verifyDicomFile(filePath) {
  console.log(`\n🔍 正在验证文件: ${filePath}`);
  console.log('=' .repeat(60));

  // 检查文件是否存在
  if (!fs.existsSync(filePath)) {
    return {
      valid: false,
      error: '文件不存在',
      details: `路径: ${filePath}`
    };
  }

  // 读取文件统计信息
  const stats = fs.statSync(filePath);
  const fileSize = stats.size;
  console.log(`📊 文件大小: ${formatBytes(fileSize)}`);

  // 检查文件大小（至少132字节才能包含DICM标识符）
  if (fileSize < 132) {
    return {
      valid: false,
      error: '文件太小，不是有效的DICOM文件',
      details: `文件大小: ${fileSize} 字节 (最少需要 132 字节)`
    };
  }

  // 读取前132字节
  let buffer;
  try {
    buffer = fs.readFileSync(filePath, { encoding: null, flag: 'r' });
  } catch (error) {
    return {
      valid: false,
      error: '无法读取文件',
      details: error.message
    };
  }

  // 检查前128字节的数据
  console.log('🔢 前 128 字节内容（十六进制）:');
  const headerHex = buffer.slice(0, 128).toString('hex');
  const headerHexFormatted = headerHex.match(/.{1,32}/g).join('\n');
  console.log(headerHexFormatted);

  // 检查DICM标识符（位置128-132）
  const dicmHeader = buffer.slice(128, 132).toString('ascii');
  console.log(`\n📝 位置 128-132 字节: "${dicmHeader}"`);

  if (dicmHeader !== 'DICM') {
    return {
      valid: false,
      error: '不是有效的DICOM P10格式文件',
      details: `在位置 128 字节处应找到 "DICM" 标识符，但实际为 "${dicmHeader}"`
    };
  }

  console.log('✅ DICM 标识符验证通过');

  // 尝试读取更多DICOM标签
  try {
    // 解析一些基本DICOM标签（简化版）
    const dataSet = parseDicomTags(buffer);

    console.log('\n📋 DICOM元数据信息:');
    console.log(`  • 传输语法 UID: ${dataSet.transferSyntaxUID || '未知'}`);
    console.log(`  • SOP 类 UID: ${dataSet.sopClassUID || '未知'}`);
    console.log(`  • SOP 实例 UID: ${dataSet.sopInstanceUID || '未知'}`);
    console.log(`  • 研究日期: ${dataSet.studyDate || '未知'}`);
    console.log(`  • 模态: ${dataSet.modality || '未知'}`);
    console.log(`  • 系列描述: ${dataSet.seriesDescription || '未知'}`);

    return {
      valid: true,
      fileSize,
      metadata: dataSet
    };
  } catch (error) {
    console.warn('⚠️ 警告: 无法完全解析DICOM标签:', error.message);
    return {
      valid: true, // 如果有DICM标识符，基本可以认为是有效DICOM
      fileSize,
      error: '部分解析失败，但文件格式正确',
      details: error.message
    };
  }
}

/**
 * 简化版DICOM标签解析
 */
function parseDicomTags(buffer) {
  const data = {};

  // 跳过前132字节（DICM标识符之前的数据是隐式VR）
  // 这里我们尝试解析一些常见标签
  let offset = 132;

  // 尝试解析传输语法 UID (0002,0010)
  try {
    const transferSyntax = parseDicomString(buffer, offset);
    if (transferSyntax) {
      data.transferSyntaxUID = transferSyntax;
    }
  } catch (error) {
    // 忽略解析错误
  }

  return data;
}

/**
 * 解析DICOM字符串
 */
function parseDicomString(buffer, offset) {
  if (offset + 4 > buffer.length) return null;

  // 简单的字符串解析（不完整实现）
  let str = '';
  for (let i = offset; i < Math.min(offset + 100, buffer.length); i++) {
    const char = buffer[i];
    if (char === 0) break; // 字符串结束
    if (char >= 32 && char <= 126) {
      str += String.fromCharCode(char);
    }
  }

  return str || null;
}

/**
 * 格式化字节大小
 */
function formatBytes(bytes) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

// 主程序
function main() {
  const args = process.argv.slice(2);

  if (args.length === 0) {
    console.log('使用方法:');
    console.log('  node verify-dicom.js <文件路径>');
    console.log('\n示例:');
    console.log('  node verify-dicom.js /path/to/image.dcm');
    console.log('  node verify-dicom.js C:\\images\\study.dcm');
    process.exit(1);
  }

  const filePath = args[0];

  const result = verifyDicomFile(filePath);

  console.log('\n' + '='.repeat(60));
  if (result.valid) {
    console.log('✅ 验证结果: 文件是有效的DICOM P10格式');
  } else {
    console.log('❌ 验证结果: 文件不是有效的DICOM格式');
  }

  if (result.error) {
    console.log(`\n错误信息: ${result.error}`);
  }

  if (result.details) {
    console.log(`\n详细信息:\n${result.details}`);
  }

  console.log('\n' + '='.repeat(60));

  process.exit(result.valid ? 0 : 1);
}

// 如果直接运行此脚本
if (require.main === module) {
  main();
}

module.exports = { verifyDicomFile };
