/**
 * Cornerstone3D 可选 Peer Dependencies 类型声明
 *
 * 这些模块是可选的，只在特定功能需要时才安装：
 * - dicom-microscopy-viewer: WSI 全切片成像查看器
 *
 * 声明模块避免 TypeScript 在动态导入时报错
 */

// dicom-microscopy-viewer - WSI 全切片成像查看器
// 仅在使用 WSIViewport 时需要安装
declare module 'dicom-microscopy-viewer' {
  const content: any;
  export default content;
  export * from 'dicom-microscopy-viewer';
}
