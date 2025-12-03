/**
 * PET 缩放元数据提供者
 * 用于处理 PET 图像的 SUV (Standardized Uptake Value) 缩放元数据
 * 参考官方样例: example-repos/cornerstone3D/utils/demo/helpers/ptScalingMetaDataProvider.js
 */

import { utilities as csUtils } from '@cornerstonejs/core';

const scalingPerImageId: Record<string, any> = {};

function addInstance(imageId: string, scalingMetaData: any): void {
  const imageURI = csUtils.imageIdToURI(imageId);
  scalingPerImageId[imageURI] = scalingMetaData;
}

function get(type: string, imageId: string): any {
  if (type === 'scalingModule') {
    const imageURI = csUtils.imageIdToURI(imageId);
    return scalingPerImageId[imageURI];
  }
}

const ptScalingMetaDataProvider = {
  addInstance,
  get
};

export default ptScalingMetaDataProvider;
