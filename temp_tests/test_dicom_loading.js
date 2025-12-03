// 测试DICOM文件加载的完整流程
// 在Electron控制台中运行

console.log('🔍 === DICOM加载测试 (增强版) ===\n');

// 1. 检查Cornerstone是否初始化
console.log('1. Cornerstone3D状态检查:');
console.log('  cornerstoneWADOImageLoader:', typeof cornerstoneWADOImageLoader);
console.log('  wadouri:', typeof cornerstoneWADOImageLoader?.wadouri);
console.log('  fileManager:', typeof cornerstoneWADOImageLoader?.wadouri?.fileManager);
console.log('  window.imageLoader:', typeof window.imageLoader);
console.log('  window.checkImageInCache:', typeof window.checkImageInCache);
console.log('  window.debugLoadImage:', typeof window.debugLoadImage);
console.log('  window.listCachedImages:', typeof window.listCachedImages);
console.log('');

// 2. 使用新的调试工具检查cache状态
console.log('2. 使用调试工具检查Cache状态:');
if (window.checkImageInCache) {
  const testImageId = 'dicomfile:0';
  console.log('  测试ImageId:', testImageId);
  const cacheStatus = window.checkImageInCache(testImageId);
  console.log('  缓存状态:', cacheStatus);
} else {
  console.log('  ⚠️ 调试工具未暴露到window对象');
}
console.log('');

// 3. 使用debugLoadImage加载图像
console.log('3. 使用debugLoadImage加载图像:');
if (window.debugLoadImage) {
  try {
    const testImageId = 'dicomfile:0';
    console.log('  开始加载图像:', testImageId);
    const image = await window.debugLoadImage(testImageId);
    console.log('  ✅ 图像加载成功:', {
      hasPixelData: !!image?.pixelData,
      rows: image?.rows,
      columns: image?.columns,
      minPixelValue: image?.minPixelValue,
      maxPixelValue: image?.maxPixelValue,
      windowCenter: image?.windowCenter,
      windowWidth: image?.windowWidth,
      dataType: image?.pixelData?.constructor?.name
    });
  } catch (error) {
    console.log('  ❌ 加载失败:', error.message);
    console.log('  错误详情:', error);
  }
} else {
  console.log('  ⚠️ debugLoadImage未在window对象上');
}
console.log('');

// 3.1. 直接使用cornerstoneDICOMImageLoader.wadouri.loadImage（官方方式）
console.log('3.1. 直接使用cornerstoneDICOMImageLoader.wadouri.loadImage:');
if (window.cornerstoneWADOImageLoader?.wadouri?.loadImage) {
  try {
    const testImageId = 'dicomfile:0';
    console.log('  开始预加载图像:', testImageId);
    const result = await window.cornerstoneWADOImageLoader.wadouri.loadImage(testImageId);
    console.log('  ✅ 图像预加载完成:', {
      imageId: testImageId,
      promise: !!result?.promise,
      cancelFn: typeof result?.cancelFn
    });
  } catch (error) {
    console.log('  ❌ 预加载失败:', error.message);
    console.log('  错误详情:', error);
  }
} else {
  console.log('  ⚠️ cornerstoneWADOImageLoader.wadouri.loadImage未在window对象上');
}
console.log('');

// 4. 列出cache中的所有图像
console.log('4. 列出Cache中的所有图像:');
if (window.listCachedImages) {
  try {
    const cacheInfo = window.listCachedImages();
    console.log('  Cache信息:', {
      count: cacheInfo.count,
      imageIds: cacheInfo.imageIds
    });
    if (cacheInfo.details.length > 0) {
      cacheInfo.details.forEach((detail, i) => {
        console.log(`  [${i}] ${detail.id}:`, {
          inCache: detail.inCache,
          error: detail.error
        });
      });
    }
  } catch (error) {
    console.log('  ❌ 获取Cache列表失败:', error.message);
  }
} else {
  console.log('  ⚠️ listCachedImages未在window对象上');
}
console.log('');

// 5. 检查DICOM解析
console.log('5. DICOM解析状态:');
if (cornerstoneWADOImageLoader?.wadouri?.fileManager) {
  const fileManager = cornerstoneWADOImageLoader.wadouri.fileManager;
  console.log('  fileManager方法:', Object.getOwnPropertyNames(fileManager));
  try {
    console.log('  已注册文件数量 (通过私有API):', fileManager._dict?.size || '未知');
  } catch (error) {
    console.log('  无法访问私有API:', error.message);
  }
}
console.log('');

// 6. 总结
console.log('6. 测试总结:');
const hasDebugTools = !!(window.checkImageInCache && window.debugLoadImage && window.listCachedImages);
const hasCache = !!(window.cache);
const hasDICOMImageLoader = !!(window.cornerstoneWADOImageLoader?.wadouri?.loadImage);

console.log('  调试工具:', hasDebugTools ? '✅ 已加载' : '❌ 未加载');
console.log('  Cache API:', hasCache ? '✅ 已加载' : '❌ 未加载');
console.log('  DICOMImageLoader API:', hasDICOMImageLoader ? '✅ 已加载' : '❌ 未加载');

if (hasDebugTools && hasCache && hasDICOMImageLoader) {
  console.log('  🎉 所有调试工具就绪！您可以运行:');
  console.log('    - await window.debugLoadImage("dicomfile:0")');
  console.log('    - await window.cornerstoneWADOImageLoader.wadouri.loadImage("dicomfile:0")');
  console.log('    - window.checkImageInCache("dicomfile:0")');
  console.log('    - window.listCachedImages()');
} else {
  console.log('  ⚠️ 部分工具未就绪，请检查Cornerstone3D初始化');
}

console.log('\n=== 测试完成 ===');
