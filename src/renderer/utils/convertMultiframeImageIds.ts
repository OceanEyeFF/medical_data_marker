/**
 * 多帧图像ID转换工具
 * 参考官方示例: example-repos/cornerstone3D/utils/demo/helpers/convertMultiframeImageIds.js
 */

import { metaData } from '@cornerstonejs/core';
import cornerstoneDICOMImageLoader from '@cornerstonejs/dicom-image-loader';

/**
 * 预加载图像ID元数据信息到内存
 */
async function prefetchMetadataInformation(imageIdsToPrefetch: string[]): Promise<void> {
  for (let i = 0; i < imageIdsToPrefetch.length; i++) {
    await cornerstoneDICOMImageLoader.wadouri.loadImage(imageIdsToPrefetch[i]).promise;
  }
}

/**
 * 从图像ID中提取帧信息
 */
function getFrameInformation(imageId: string): {
  frameIndex: number;
  imageIdFrameless: string;
} {
  if (imageId.includes('wadors:')) {
    const frameIndex = imageId.indexOf('/frames/');
    const imageIdFrameless =
      frameIndex > 0 ? imageId.slice(0, frameIndex + 8) : imageId;
    return {
      frameIndex,
      imageIdFrameless,
    };
  } else {
    const frameIndex = imageId.indexOf('&frame=');
    let imageIdFrameless =
      frameIndex > 0 ? imageId.slice(0, frameIndex + 7) : imageId;
    if (!imageIdFrameless.includes('&frame=')) {
      imageIdFrameless = imageIdFrameless + '&frame=';
    }
    return {
      frameIndex,
      imageIdFrameless,
    };
  }
}

/**
 * 接收可能引用多帧DICOM图像的图像ID列表
 * 返回每个图像ID代表一帧的新列表
 *
 * 对于表示具有n帧的多帧图像的每个imageId，它将创建n个新的imageId，每帧一个
 * 如果特定的imageId不引用多帧图像数据，则将其复制到新列表中
 *
 * @returns 新的图像ID列表，每个图像ID代表一帧
 */
function convertMultiframeImageIds(imageIds: string[]): string[] {
  const newImageIds: string[] = [];

  imageIds.forEach((imageId) => {
    const { imageIdFrameless } = getFrameInformation(imageId);
    const instanceMetaData = metaData.get('multiframeModule', imageId);

    if (
      instanceMetaData &&
      instanceMetaData.NumberOfFrames &&
      instanceMetaData.NumberOfFrames > 1
    ) {
      const NumberOfFrames = instanceMetaData.NumberOfFrames;
      for (let i = 0; i < NumberOfFrames; i++) {
        const newImageId = imageIdFrameless + (i + 1);
        newImageIds.push(newImageId);
      }
    } else {
      newImageIds.push(imageId);
    }
  });

  return newImageIds;
}

export { prefetchMetadataInformation, convertMultiframeImageIds };
