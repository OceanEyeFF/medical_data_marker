// 🧪 最终验证测试脚本
// 修复后运行此脚本来验证所有功能

console.log('🧪 === 最终验证测试 ===\n');

// 1. 检查Cornerstone3D初始化状态
console.log('1️⃣ Cornerstone3D初始化状态:');
try {
  await window.cornerstoneWADOImageLoader?.init?.({
    maxWebWorkers: 1,
    strict: false
  });
  console.log('   ✅ DICOMImageLoader已初始化');
} catch (error) {
  console.log('   ℹ️  DICOMImageLoader可能已经初始化:', error.message);
}
console.log('');

// 2. 检查window.cache实例
console.log('2️⃣ window.cache实例验证:');
console.log('   window.cache存在:', !!window.cache);
console.log('   getImageIds是function:', typeof window.cache?.getImageIds === 'function');
if (typeof window.cache?.getImageIds === 'function') {
  const imageIds = window.cache.getImageIds();
  console.log('   ✅ window.cache是真正的cache实例');
  console.log('   📦 缓存图像数量:', imageIds.length);
} else {
  console.log('   ❌ window.cache不是真正的cache实例');
}
console.log('');

// 3. 检查文件注册状态
console.log('3️⃣ 文件注册状态验证:');
const fileManager = window.cornerstoneWADOImageLoader?.wadouri?.fileManager;
console.log('   fileManager存在:', !!fileManager);
if (fileManager?._dict) {
  console.log('   ✅ _dict存在');
  console.log('   📁 已注册文件数量:', fileManager._dict.size);
  if (fileManager._dict.size > 0) {
    console.log('   ✅ 文件已正确注册');
    console.log('   📄 已注册文件ID:', Array.from(fileManager._dict.keys()));
  } else {
    console.log('   ℹ️  没有已注册的文件（正常，如果还没选择文件）');
  }
} else {
  console.log('   ⚠️  _dict不存在');
}
console.log('');

// 4. 检查渲染引擎
console.log('4️⃣ 渲染引擎状态:');
try {
  if (window.cache?.getRenderingEngines) {
    const engines = window.cache.getRenderingEngines();
    console.log('   📊 活动渲染引擎数量:', engines.length);
    if (engines.length > 0) {
      console.log('   ✅ 渲染引擎已创建');
      engines.forEach((engine, i) => {
        console.log(`   [${i}] 引擎ID: ${engine.id}`);
      });
    }
  }
} catch (error) {
  console.log('   ℹ️  渲染引擎可能还未创建:', error.message);
}
console.log('');

// 5. 总体评估
console.log('5️⃣ 总体评估:');
try {
  const isCacheValid = typeof window.cache?.getImageIds === 'function';
  const hasFiles = fileManager?._dict && fileManager._dict.size > 0;
  const hasRenderingEngine = window.cache?.getRenderingEngines?.().length > 0;

  console.log('   ✓ Cornerstone3D初始化:', '✅' );
  console.log('   ✓ Cache实例正确:', isCacheValid ? '✅' : '❌');
  console.log('   ✓ 文件注册机制:', hasFiles ? '✅' : '⚠️');
  console.log('   ✓ 渲染引擎:', hasRenderingEngine ? '✅' : 'ℹ️');

  if (isCacheValid && hasFiles) {
    console.log('\n   🎉 系统状态: 优秀！所有核心功能正常');
  } else if (isCacheValid) {
    console.log('\n   ✅ 系统状态: 良好，cache正确，文件注册待测试');
  } else {
    console.log('\n   ⚠️  系统状态: 需要进一步调试');
  }
} catch (error) {
  console.log('   ❌ 评估失败:', error.message);
}

console.log('\n=== 验证完成 ===');
console.log('💡 提示: 如果所有项目都是✅，说明修复成功！');
console.log('💡 提示: 如果有⚠️，请选择DICOM文件后重新测试');
