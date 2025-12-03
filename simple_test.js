// 简化的DICOM测试脚本
// 在Electron控制台中运行

console.log('🔍 === 简化DICOM加载测试 ===\n');

// 检查基石对象
console.log('1. 基础检查:');
console.log('  cornerstoneWADOImageLoader:', typeof cornerstoneWADOImageLoader);
console.log('  cornerstoneWADOImageLoader.wadouri:', typeof cornerstoneWADOImageLoader?.wadouri);
console.log('');

// 尝试手动加载图像 - 使用wadouri fileManager
console.log('2. 尝试加载图像 (dicomfile:0):');
try {
  // 首先检查是否已注册
  console.log('  检查wadouri fileManager...');
  const fileManager = cornerstoneWADOImageLoader.wadouri.fileManager;
  console.log('  fileManager类型:', typeof fileManager);

  // 检查缓存中是否有图像
  console.log('  检查cornerstone缓存...');
  try {
    // cache应该从@cornerstonejs/core导入并作为默认导出
    const cachedImage = window.cache?.getImage('dicomfile:0');
    if (cachedImage) {
      console.log('  ✅ 缓存中找到图像:', {
        rows: cachedImage.rows,
        columns: cachedImage.columns,
        hasPixelData: !!cachedImage.pixelData,
        minPixelValue: cachedImage.minPixelValue,
        maxPixelValue: cachedImage.maxPixelValue
      });
    } else {
      console.log('  ℹ️  图像不在缓存中，等待viewport.render()加载');
    }
  } catch (cacheError) {
    console.log('  无法访问缓存:', cacheError.message);
  }

} catch (error) {
  console.log('  ❌ 检查失败:', error.message);
}

console.log('\n3. 检查DICOM文件注册状态:');
try {
  // 检查fileManager内部状态（私有API，仅用于调试）
  if (cornerstoneWADOImageLoader.wadouri.fileManager._dict) {
    console.log('  已注册文件数量:', cornerstoneWADOImageLoader.wadouri.fileManager._dict.size);
    console.log('  已注册文件列表:', Array.from(cornerstoneWADOImageLoader.wadouri.fileManager._dict.keys()));
  } else {
    console.log('  fileManager._dict不存在，文件可能未正确注册');
  }
} catch (error) {
  console.log('  检查注册状态失败:', error.message);
}

console.log('\n4. 检查Cornerstone3D渲染引擎状态:');
try {
  // 检查是否有活动的渲染引擎
  const renderingEngines = window.cache?.getRenderingEngines?.() || [];
  console.log('  活动渲染引擎数量:', renderingEngines.length);
  if (renderingEngines.length > 0) {
    console.log('  渲染引擎ID:', renderingEngines.map(r => r.id));
  }
} catch (error) {
  console.log('  无法获取渲染引擎信息:', error.message);
}

console.log('\n=== 测试完成 ===');
console.log('💡 提示：在应用中，通过viewport.render()会自动处理图像加载和渲染');
