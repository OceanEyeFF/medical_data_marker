// 🚀 快速控制台测试脚本
// 直接复制粘贴到浏览器控制台执行

console.log('🔍 === Cornerstone3D 快速诊断 ===\n');

// 1. 检查基础对象
console.log('1️⃣ 基础对象检查:');
console.log('   - cornerstoneWADOImageLoader:', typeof cornerstoneWADOImageLoader);
console.log('   - cornerstoneWADOImageLoader.wadouri:', typeof cornerstoneWADOImageLoader?.wadouri);
console.log('   - window.cache:', typeof window.cache);
console.log('');

// 2. 检查DICOM文件注册
console.log('2️⃣ DICOM文件注册检查:');
try {
  const fileManager = cornerstoneWADOImageLoader?.wadouri?.fileManager;
  if (fileManager?._dict) {
    console.log('   ✅ 已注册文件数量:', fileManager._dict.size);
    console.log('   📁 已注册文件列表:', Array.from(fileManager._dict.keys()));
  } else {
    console.log('   ⚠️  没有注册的文件或_wadouri未初始化');
  }
} catch (error) {
  console.log('   ❌ 检查失败:', error.message);
}
console.log('');

// 3. 检查缓存状态
console.log('3️⃣ 图像缓存检查:');
try {
  if (window.cache) {
    const imageIds = window.cache.getImageIds();
    console.log('   📦 缓存中的图像数量:', imageIds.length);
    if (imageIds.length > 0) {
      console.log('   🖼️  图像ID列表:', imageIds);

      // 检查第一个图像
      const firstImageId = imageIds[0];
      const image = window.cache.getImage(firstImageId);
      if (image) {
        console.log('   ✅ 图像详情:', {
          rows: image.rows,
          columns: image.columns,
          hasPixelData: !!image.pixelData,
          minPixelValue: image.minPixelValue,
          maxPixelValue: image.maxPixelValue
        });
      }
    } else {
      console.log('   ℹ️  缓存中没有图像（正常，如果还没渲染）');
    }
  } else {
    console.log('   ❌ window.cache不存在');
  }
} catch (error) {
  console.log('   ❌ 缓存检查失败:', error.message);
}
console.log('');

// 4. 总结
console.log('4️⃣ 诊断总结:');
try {
  const fileManager = cornerstoneWADOImageLoader?.wadouri?.fileManager;
  const hasFiles = fileManager?._dict && fileManager._dict.size > 0;
  const hasCache = window.cache && window.cache.getImageIds().length > 0;

  if (hasFiles && hasCache) {
    console.log('   ✅ 系统正常: 文件已注册，图像已缓存');
  } else if (hasFiles && !hasCache) {
    console.log('   ⚠️  部分正常: 文件已注册，但图像还未缓存（可能还未渲染）');
  } else if (!hasFiles && hasCache) {
    console.log('   ⚠️  异常: 图像在缓存但没有注册记录');
  } else {
    console.log('   ❌ 系统异常: 没有文件注册，也没有缓存图像');
    console.log('   💡 建议: 请先在应用中点击选择DICOM文件');
  }
} catch (error) {
  console.log('   ❌ 诊断失败:', error.message);
}

console.log('\n=== 诊断完成 ===\n');
console.log('💡 提示: 在应用中点击选择文件后，再运行此脚本以获得最新状态');
