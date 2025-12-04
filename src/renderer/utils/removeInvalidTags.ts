/**
 * 移除DICOM元数据中的无效标签
 * 参考官方示例: example-repos/cornerstone3D/utils/demo/helpers/removeInvalidTags.js
 *
 * 移除undefined或null值的标签，防止naturalizeDataset()崩溃
 * @param srcMetadata 源元数据对象
 * @returns 移除无效标签后的元数据对象
 */
export function removeInvalidTags(srcMetadata: Record<string, any>): Record<string, any> {
  // Object.create(null) 性能更好 (~9% 提升)
  const dstMetadata: Record<string, any> = Object.create(null);
  const tagIds = Object.keys(srcMetadata);
  let tagValue: any;

  tagIds.forEach((tagId) => {
    tagValue = srcMetadata[tagId];

    // 只保留非undefined和非null的值
    if (tagValue !== undefined && tagValue !== null) {
      dstMetadata[tagId] = tagValue;
    }
  });

  return dstMetadata;
}

export default removeInvalidTags;
