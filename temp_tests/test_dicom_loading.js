// 测试DICOM文件加载的完整流程
// 在Electron控制台中运行

console.log('🔍 === DICOM加载测试 ===\n');

// 1. 检查Cornerstone是否初始化
console.log('1. Cornerstone3D状态:');
console.log('  cornerstoneWADOImageLoader:', typeof cornerstoneWADOImageLoader);
console.log('  wadouri:', typeof cornerstoneWADOImageLoader?.wadouri);
console.log('  fileManager:', typeof cornerstoneWADOImageLoader?.wadouri?.fileManager);
console.log('');

// 2. 检查已注册的文件
console.log('2. 已注册文件:');
const dicomFileManager = window.dicomFileManager;
if (dicomFileManager) {
  console.log('  已注册文件数量:', dicomFileManager.getRegisteredFiles?.());
} else {
  console.log('  dicomFileManager未在window上暴露');
}
console.log('');

// 3. 尝试手动读取DICOM文件
console.log('3. 手动测试DICOM加载:');
const testImageId = 'dicomfile:0';
console.log('  测试ImageId:', testImageId);

try {
  // 尝试从Cornerstone3D cache获取图像
  // 注意：需要从@cornerstonejs/core导入cache和loadImage
  const { cache, loadImage } = window;
  const image = await cache.getImage(testImageId);
  if (image) {
    console.log('  ✅ 图像缓存中存在:', {
      rows: image?.rows,
      columns: image?.columns,
      pixelData: !!image?.pixelData,
      minPixelValue: image?.minPixelValue,
      maxPixelValue: image?.maxPixelValue
    });
  } else {
    console.log('  ⚠️  图像不在缓存中，尝试加载...');
    const loadedImage = await loadImage(testImageId);
    console.log('  ✅ 图像加载成功:', {
      rows: loadedImage?.rows,
      columns: loadedImage?.columns,
      pixelData: !!loadedImage?.pixelData,
      minPixelValue: loadedImage?.minPixelValue,
      maxPixelValue: loadedImage?.maxPixelValue
    });
  }
} catch (error) {
  console.log('  ❌ 加载失败:', error.message);
  console.log('  错误详情:', error);
}
console.log('');

// 4. 检查DICOM解析
console.log('4. DICOM解析状态:');
if (cornerstoneDICOMImageLoader?.wadouri?.fileManager) {
  const fileManager = cornerstoneDICOMImageLoader.wadouri.fileManager;
  console.log('  fileManager方法:', Object.getOwnPropertyNames(fileManager));
  console.log('  已注册文件数量 (通过私有API):', fileManager._dict?.size || '未知');
}
console.log('');

// 5. 检查cache大小
console.log('5. Cornerstone缓存:');
try {
  const cacheSize = cache.getImageIds();
  console.log('  缓存的ImageIds:', cacheSize.length);
  cacheSize.forEach((id, i) => {
    console.log(`    [${i}] ${id}`);
  });
} catch (error) {
  console.log('  无法获取缓存信息:', error.message);
}

console.log('\n=== 测试完成 ===');
