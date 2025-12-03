// 🔍 深度调查脚本
// 调查window.cache的真实内容和文件注册失败原因

console.log('🔍 === 深度调查 ===\n');

// 1. 检查window.cache的真实内容
console.log('1️⃣ window.cache详细调查:');
console.log('   类型:', typeof window.cache);
console.log('   是否为function:', typeof window.cache === 'function');
console.log('   键列表:', Object.keys(window.cache));
console.log('   原型链:', Object.getPrototypeOf(window.cache));
console.log('   所有属性:', Object.getOwnPropertyNames(window.cache));
console.log('');

// 2. 对比真正的cache实例
console.log('2️⃣ 对比cache实例:');
try {
  // 尝试从Cornerstone3D导入真正的cache
  const realCache = window.cache || window.cornerstoneWADOImageLoader?.cache;
  console.log('   realCache存在:', !!realCache);
  console.log('   realCache类型:', typeof realCache);
  console.log('   realCache键:', Object.keys(realCache || {}));
  if (realCache && typeof realCache.getImageIds === 'function') {
    console.log('   ✅ 找到真正的cache实例');
    console.log('   图像ID数量:', realCache.getImageIds().length);
  } else {
    console.log('   ❌ 没有找到真正的cache实例');
  }
} catch (error) {
  console.log('   ❌ 调查失败:', error.message);
}
console.log('');

// 3. 检查文件注册流程
console.log('3️⃣ 文件注册流程调查:');
const fileManager = window.cornerstoneWADOImageLoader?.wadouri?.fileManager;
console.log('   fileManager属性列表:', Object.getOwnPropertyNames(fileManager || {}));
console.log('   fileManager.__proto__:', Object.getPrototypeOf(fileManager || {}));
console.log('   fileManager.add方法:', typeof fileManager?.add);
console.log('   fileManager._dict:', fileManager?._dict);
console.log('');

// 4. 检查Cornerstone3D导入
console.log('4️⃣ Cornerstone3D模块调查:');
try {
  // 检查Cornerstone3D核心模块是否正确加载
  console.log('   检查@cornerstonejs/core...');
  const coreModule = window.cornerstoneWADOImageLoader;
  console.log('   模块名称:', coreModule?.constructor?.name || '未知');

  // 尝试从dicom-image-loader获取正确的API
  const dicomLoader = window.cornerstoneWADOImageLoader;
  console.log('   dicom-loader可用API:', Object.keys(dicomLoader || {}));
} catch (error) {
  console.log('   ❌ 调查失败:', error.message);
}
console.log('');

// 5. 总结和建议
console.log('5️⃣ 总结:');
console.log('   💡 问题分析:');
console.log('   1. window.cache不是真正的cache实例');
console.log('   2. DICOM文件没有成功注册到wadouri');
console.log('   3. 可能需要检查Cornerstone3D初始化顺序');
console.log('');
console.log('   🔧 建议解决方案:');
console.log('   1. 检查dicomFileManager.registerFile()是否被调用');
console.log('   2. 确保Cornerstone3D完全初始化后再注册文件');
console.log('   3. 检查Blob创建和fileManager.add()调用');

console.log('\n=== 调查完成 ===');
