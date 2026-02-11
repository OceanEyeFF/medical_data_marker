/**
 * Vite 插件: 修补 Cornerstone DICOM Image Loader 的 dataSetCacheManager 容错
 *
 * 背景:
 *   dataSetCacheManager.js 中 parseDicom() 调用未传入 { strict: false } 选项，
 *   且 catch 块直接 reject(error)，不检查 error.dataSet 是否包含可用的部分数据。
 *
 * 修复策略 (三层防御):
 *   第一层: 注入 strict: false 选项，让解析器宽容处理非标准序列
 *   第二层: vrCallback 重试 — 当部分数据缺少像素数据时重试
 *   第三层: 最终容错 — 使用最佳可用的部分数据继续渲染
 *
 * 注意:
 *   Philips MR 等私有标签导致的 dicomParser 崩溃问题已由
 *   DicomTranscodeService（GDCM 转码方案）在入口处解决。
 *   此 Vite patch 仅保留 dataSetCacheManager 的容错增强。
 */

import type { Plugin } from 'vite';

export function viteDicomParserPatch(): Plugin {
  return {
    name: 'vite-plugin-dicom-parser-patch',
    enforce: 'pre',

    transform(code: string, id: string) {
      const isCornerstoneLoader = id.includes('@cornerstonejs/dicom-image-loader');
      const isDataSetCacheManager = isCornerstoneLoader && id.includes('dataSetCacheManager');

      if (!isDataSetCacheManager) {
        return null;
      }

      let patchedCode = code;
      let patchCount = 0;

      // ============================================================
      // 替换整个 parseDicom 调用 + catch 块
      // ============================================================
      // 原始代码 (第 79-84 行):
      //   dataSet = dicomParser.parseDicom(byteArray);
      //   }
      //   }
      //   catch (error) {
      //       return reject(error);
      //   }
      //
      // 我们需要替换从 parseDicom 调用到 catch 块结束的整个区域

      // 原始的 parseDicom 调用
      const originalParseLine = 'dataSet = dicomParser.parseDicom(byteArray);';

      // 原始的 catch 块（精确匹配和正则两种方式）
      const originalCatchExact = 'catch (error) {\n                return reject(error);\n            }';
      const catchRegex = /catch\s*\(\s*error\s*\)\s*\{\s*return\s+reject\s*\(\s*error\s*\)\s*;\s*\}/;

      // === 新的 parseDicom 调用（第一层: strict: false）===
      const newParseLine = 'dataSet = dicomParser.parseDicom(byteArray, { strict: false });';

      // === 新的 catch 块（第二层: vrCallback 重试 + 第三层: 部分数据容错）===
      const newCatchBlock = `catch (error) {
                var hasPixelData = error && error.dataSet && error.dataSet.elements && error.dataSet.elements.x7fe00010;
                if (hasPixelData) {
                    // 第三层: 部分数据已包含像素数据，直接使用
                    console.warn('[DICOM容错] ✅ 第一次解析失败但有像素数据，直接使用',
                        '| 元素数量:', Object.keys(error.dataSet.elements).length,
                        '| 异常:', error.exception || '未知');
                    dataSet = error.dataSet;
                } else {
                    // 第二层: 部分数据缺少像素数据，用 vrCallback 重试
                    // 将所有私有标签（奇数group）的 VR 强制为 UN，防止 SQ 误判
                    console.warn('[DICOM容错] 🔄 第一次解析失败且无像素数据，尝试 vrCallback 重试...',
                        '| 部分元素:', error && error.dataSet ? Object.keys(error.dataSet.elements || {}).length : 0,
                        '| 异常:', (error && error.exception) || '未知');
                    try {
                        dataSet = dicomParser.parseDicom(byteArray, {
                            strict: false,
                            vrCallback: function(tag) {
                                // 提取 group 号（tag 格式: "xGGGGEEEE"）
                                var group = parseInt(tag.substring(1, 5), 16);
                                // 奇数 group 号 = 私有标签，强制为 UN 避免 SQ 误判
                                if (group % 2 !== 0) {
                                    return 'UN';
                                }
                                // 偶数 group 号 = 标准标签，返回 undefined 让 dicomParser 自行判断
                                return undefined;
                            }
                        });
                        console.warn('[DICOM容错] ✅ vrCallback 重试成功!',
                            '| 元素数量:', Object.keys(dataSet.elements).length,
                            '| 有像素数据:', !!(dataSet.elements && dataSet.elements.x7fe00010));
                    } catch (retryError) {
                        // vrCallback 重试也失败了
                        var retryHasPixel = retryError && retryError.dataSet && retryError.dataSet.elements && retryError.dataSet.elements.x7fe00010;
                        if (retryHasPixel) {
                            // 重试虽然失败，但部分数据包含像素数据
                            console.warn('[DICOM容错] ⚠️ vrCallback 重试部分成功（有像素数据）',
                                '| 元素数量:', Object.keys(retryError.dataSet.elements).length);
                            dataSet = retryError.dataSet;
                        } else if (retryError && retryError.dataSet) {
                            // 重试的部分数据比原始的多？选更好的那个
                            var origCount = error && error.dataSet ? Object.keys(error.dataSet.elements || {}).length : 0;
                            var retryCount = Object.keys(retryError.dataSet.elements || {}).length;
                            console.warn('[DICOM容错] ⚠️ vrCallback 重试仍无像素数据',
                                '| 原始元素:', origCount, '| 重试元素:', retryCount);
                            dataSet = retryCount >= origCount ? retryError.dataSet : (error.dataSet || retryError.dataSet);
                        } else {
                            // 完全失败，使用原始部分数据或直接 reject
                            if (error && error.dataSet) {
                                console.warn('[DICOM容错] ❌ vrCallback 重试完全失败，使用原始部分数据');
                                dataSet = error.dataSet;
                            } else {
                                console.error('[DICOM容错] ❌ 解析完全失败，无可用数据');
                                return reject(retryError || error);
                            }
                        }
                    }
                }
            }`;

      if (isDataSetCacheManager) {
        // 应用第一层补丁
        if (patchedCode.includes(originalParseLine)) {
          patchedCode = patchedCode.replace(originalParseLine, newParseLine);
          patchCount++;
          console.log('[viteDicomParserPatch] ✅ 第一层: 注入 strict: false');
        }

        // 应用第二+三层补丁（catch 块）
        if (patchedCode.includes(originalCatchExact)) {
          patchedCode = patchedCode.replace(originalCatchExact, newCatchBlock);
          patchCount++;
          console.log('[viteDicomParserPatch] ✅ 第二+三层: vrCallback 重试 + 部分数据容错');
        } else if (catchRegex.test(patchedCode)) {
          // 备用: 更宽松的正则匹配
          patchedCode = patchedCode.replace(catchRegex, newCatchBlock);
          patchCount++;
          console.log('[viteDicomParserPatch] ✅ 第二+三层 (正则): vrCallback 重试 + 部分数据容错');
        }
      }

      if (patchCount > 0) {
        console.log(`[viteDicomParserPatch] ✅ 共应用 ${patchCount} 个修补`);
        return { code: patchedCode, map: null };
      }

      console.warn('[viteDicomParserPatch] ⚠️ 未找到匹配的代码块，跳过修补');
      return null;
    },
  };
}
