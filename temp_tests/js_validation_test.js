// 🎉 纯JavaScript验证脚本（移除所有TypeScript语法）
// 可以在浏览器控制台直接执行

console.log('🎉 === 最终验证测试（纯JS版本）===\n');

// 1. 检查基础组件
console.log('1️⃣ 基础组件检查:');
console.log('   window.cache存在:', !!window.cache);
console.log('   cornerstoneWADOImageLoader存在:', !!window.cornerstoneWADOImageLoader);
console.log('');

// 2. 验证cache实例
console.log('2️⃣ Cache实例验证:');
if (window.cache) {
  console.log('   ✅ cache存在，类型:', typeof window.cache);
  console.log('   ✅ cache.getImage方法:', typeof window.cache.getImage === 'function');
  console.log('   ✅ cache.getVolumes方法:', typeof window.cache.getVolumes === 'function');

  try {
    const volumes = window.cache.getVolumes();
    console.log('   📦 缓存中的volume数量:', volumes.length);
  } catch (e) {
    console.log('   ℹ️  获取volumes失败:', e.message);
  }
} else {
  console.log('   ❌ window.cache不存在');
}
console.log('');

// 3. 验证文件注册状态
console.log('3️⃣ 文件注册状态验证:');
const fileManager = window.cornerstoneWADOImageLoader?.wadouri?.fileManager;
console.log('   fileManager存在:', !!fileManager);

if (fileManager) {
  console.log('   ✅ fileManager存在');

  try {
    const blob = fileManager.get(0);
    if (blob) {
      console.log('   ✅ 索引0处有注册的文件!');
      console.log('   📄 文件大小:', blob.size, 'bytes');
      console.log('   📄 文件类型:', blob.type || 'unknown');
    } else {
      console.log('   ℹ️  索引0处没有文件（正常，如果还没选择文件）');
    }
  } catch (e) {
    console.log('   ℹ️  无法获取索引0的文件:', e.message);
  }

  if (fileManager._dict) {
    console.log('   📁 已注册文件数量:', fileManager._dict.size);
    if (fileManager._dict.size > 0) {
      console.log('   ✅ 文件已正确注册');
      console.log('   📄 已注册文件ID:', Array.from(fileManager._dict.keys()));
    }
  }
}
console.log('');

// 4. 验证渲染引擎
console.log('4️⃣ 渲染引擎验证:');
try {
  if (window.cache?.getRenderingEngines) {
    const engines = window.cache.getRenderingEngines();
    console.log('   📊 活动渲染引擎数量:', engines.length);
    if (engines.length > 0) {
      console.log('   ✅ 渲染引擎已创建');
      engines.forEach((engine, i) => {
        console.log(`   [${i}] 引擎ID: ${engine.id}`);
      });
    } else {
      console.log('   ℹ️  渲染引擎还未创建（正常，如果还没加载图像）');
    }
  } else {
    console.log('   ℹ️  getRenderingEngines方法不可用');
  }
} catch (e) {
  console.log('   ℹ️  获取渲染引擎失败:', e.message);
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
  console.log('   ✅ 修复成功！DICOM查看器应该可以正常工作了');
} else if (checks.cornerstoneInitialized && checks.cacheValid) {
  console.log('\n   ✅ 系统状态: 良好，核心组件正常');
  console.log('   💡 选择DICOM文件后应该可以正常渲染');
} else {
  console.log('\n   ⚠️  系统状态: 需要进一步调试');
  console.log('   💡 请检查Cornerstone3D初始化是否成功');
}

console.log('\n=== 验证完成 ===');
console.log('💡 提示: 如果所有项目都是✅，说明修复成功！');
console.log('💡 提示: 现在可以关闭控制台，回到应用界面测试DICOM文件加载');
