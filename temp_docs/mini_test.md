# 最小测试命令

在控制台中一行一行输入：

```javascript
// 1. 检查基础对象
console.log('cornerstoneWADOImageLoader:', typeof cornerstoneWADOImageLoader);
console.log('window.cache:', typeof window.cache);

// 2. 检查DICOM文件
cornerstoneWADOImageLoader.wadouri.fileManager._dict.size

// 3. 检查缓存
window.cache.getImageIds()
```

## 更简单的单行测试

```javascript
// 检查是否有注册的文件
console.log('已注册文件数量:', cornerstoneWADOImageLoader.wadouri.fileManager._dict.size);

// 检查缓存中的图像
console.log('缓存图像数量:', window.cache.getImageIds().length);

// 检查图像详情
const id = window.cache.getImageIds()[0];
const img = window.cache.getImage(id);
console.log('图像尺寸:', img?.rows + 'x' + img?.columns);
```
