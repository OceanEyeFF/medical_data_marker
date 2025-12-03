// 🔍 正确的验证测试脚本
// 基于实际的Cornerstone3D API

console.log('🔍 === 正确验证测试 ===\n');

// 1. 检查Cornerstone3D初始化
console.log('1️⃣ Cornerstone3D初始化状态:');
console.log('   ✓ cornerstoneWADOImageLoader存在:', !!window.cornerstoneWADOImageLoader);
console.log('   ✓ wadouri存在:', !!window.cornerstoneWADOImageLoader?.wadouri);
console.log('   ✓ fileManager存在:', !!window.cornerstoneWADOImageLoader?.wadouri?.fileManager);
console.log('');

// 2. 检查cache实例
console.log('2️⃣ Cache实例验证:');
console.log('   window.cache存在:', !!window.cache);
if (window.cache) {
  console.log('   ✓ cache类型:', typeof window.cache);
  console.log('   ✓ cache.getImage方法:', typeof window.cache.getImage === 'function');
  console.log('   ✓ cache.getVolumes方法:', typeof window.cache.getVolumes === 'function');
  console.log('   ✓ cache.getMaxCacheSize方法:', typeof window.cache.getMaxCacheSize === 'function');

  // 测试获取volumes（这是正确的API）
  try {
    const volumes = window.cache.getVolumes();
    console.log('   📦 当前缓存中的volume数量:', volumes.length);
    volumes.forEach((volume, i) => {
      console.log(`   [${i}] volume ID:`, volume.volumeId || 'unknown');
    });
  } catch (error) {
    console.log('   ℹ️  获取volumes失败:', error.message);
  }
} else {
  console.log('   ❌ window.cache不存在');
}
console.log('');

// 3. 测试文件注册机制
console.log('3️⃣ 文件注册机制验证:');
const fileManager = window.cornerstoneWADOImageLoader?.wadouri?.fileManager;
if (fileManager) {
  console.log('   ✓ fileManager存在');
  console.log('   ✓ fileManager.add方法:', typeof fileManager.add === 'function');
  console.log('   ✓ fileManager.get方法:', typeof fileManager.get === 'function');

  // 尝试从索引0获取（如果注册了文件）
  try {
    const blob = fileManager.get(0);
    if (blob) {
      console.log('   ✅ 索引0处有注册的文件!');
      console.log('   📄 文件大小:', blob.size, 'bytes');
      console.log('   📄 文件类型:', blob.type);
    } else {
      console.log('   ℹ️  索引0处没有文件（正常，如果还没选择文件）');
    }
  } catch (error) {
    console.log('   ℹ️  无法获取索引0的文件:', error.message);
  }
} else {
  console.log('   ❌ fileManager不存在');
}
console.log('');

// 4. 尝试获取所有渲染引擎
console.log('4️⃣ 渲染引擎验证:');
try {
  if (window.cache?.getRenderingEngines) {
    const engines = window.cache.getRenderingEngines();
    console.log('   📊 活动渲染引擎数量:', engines.length);
    engines.forEach((engine, i) => {
      console.log(`   [${i}] 引擎ID: ${engine.id}`);
    });
  } else {
    console.log('   ℹ️  getRenderingEngines方法不可用');
  }
} catch (error) {
  console.log('   ℹ️  获取渲染引擎失败:', error.message);
}
console.log('');

// 5. 总体评估
console.log('5️⃣ 总体评估:');
const checks = {
  cornerstoneInitialized: !!window.cornerstoneWADOImageLoader?.wadouri,
  cacheValid: !!window.cache && typeof window.cache.getImage === 'function',
  fileManagerValid: !!fileManager && typeof fileManager.add === 'function'
};

console.log('   ✓ Cornerstone3D初始化:', checks.cornerstoneInitialized ? '✅' : '❌');
console.log('   ✓ Cache实例正确:', checks.cacheValid ? '✅' : '❌');
console.log('   ✓ FileManager可用:', checks.fileManagerValid ? '✅' : '❌');

if (checks.cornerstoneInitialized && checks.cacheValid && checks.fileManagerValid) {
  console.log('\n   🎉 系统状态: 优秀！所有核心组件正常');
  console.log('   💡 现在可以测试DICOM文件注册和渲染');
} else {
  console.log('\n   ⚠️  系统状态: 需要进一步调试');
}

console.log('\n=== 验证完成 ===');
console.log('💡 提示: 如果选择DICOM文件后仍有问题，请检查控制台日志');
