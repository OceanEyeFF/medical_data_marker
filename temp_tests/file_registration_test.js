// 🔍 文件注册状态专项测试
// 在选择DICOM文件后执行

console.log('🔍 === 文件注册专项测试 ===\n');

// 1. 检查DICOMImageLoader初始化状态
console.log('1️⃣ DICOMImageLoader状态:');
console.log('   初始化状态:', cornerstoneWADOImageLoader?.initialized);
console.log('   WADO URI可用:', !!cornerstoneWADOImageLoader?.wadouri);
console.log('   fileManager可用:', !!cornerstoneWADOImageLoader?.wadouri?.fileManager);
console.log('');

// 2. 检查fileManager状态
console.log('2️⃣ FileManager详细状态:');
const fileManager = cornerstoneWADOImageLoader?.wadouri?.fileManager;
if (fileManager) {
  console.log('   fileManager类型:', typeof fileManager);
  console.log('   fileManager方法:', Object.getOwnPropertyNames(Object.getPrototypeOf(fileManager)).filter(name => typeof fileManager[name] === 'function'));
  console.log('   _dict存在:', !!fileManager._dict);
  if (fileManager._dict) {
    console.log('   _dict大小:', fileManager._dict.size);
    console.log('   _dict内容:', Array.from(fileManager._dict.entries()));
  }
} else {
  console.log('   ❌ fileManager不存在');
}
console.log('');

// 3. 尝试手动注册（测试）
console.log('3️⃣ 测试手动注册:');
try {
  // 获取一个测试文件（如果存在）
  const testFiles = [
    '/home/oceaneye/gitee/medical_data_marker/ExampleDatas/example_dcm.dcm'
  ];

  console.log('   测试文件路径存在（需要应用加载）:', testFiles[0]);

  // 检查是否能访问fileManager
  if (fileManager) {
    console.log('   ✅ 可以访问fileManager，尝试获取已注册文件...');
    console.log('   已注册文件ID列表:', Array.from(fileManager._dict?.keys?.() || []));
  } else {
    console.log('   ❌ 无法访问fileManager');
  }
} catch (error) {
  console.log('   ❌ 测试失败:', error.message);
}
console.log('');

// 4. 检查控制台日志中的注册信息
console.log('4️⃣ 建议:');
console.log('   💡 请查看控制台，寻找以下信息:');
console.log('   📄 "MainLayout] 开始读取文件" - 文件选择成功');
console.log('   📄 "MainLayout] 文件读取成功" - 文件读取成功');
console.log('   📄 "DicomFileManager] 文件已注册" - 文件注册成功');
console.log('   📄 "Cornerstone3D] 调试API已就绪" - 调试API就绪');
console.log('');

console.log('=== 测试完成 ===');
console.log('💡 如果没有看到"文件已注册"信息，请重新选择DICOM文件');
