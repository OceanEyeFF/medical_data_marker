/**
 * 布局计算测试 - 1600x900分辨率
 * 验证不同分辨率下的布局空间分配
 */

import { describe, it, expect } from 'vitest';

describe('Layout Calculation - 1600x900 Resolution', () => {
  const WINDOW_WIDTH = 1600;
  const WINDOW_HEIGHT = 900;

  // 固定尺寸常量
  const HEADER_HEIGHT = 56; // 顶部标题栏高度 (px-6 py-3 约56px)
  const PANEL_HEADER_HEIGHT = 56; // 面板标题栏高度
  const LEFT_PANEL_WIDTH = 320; // w-80 = 320px

  describe('水平布局分配', () => {
    it('左侧面板展开时的宽度分配', () => {
      const leftPanelWidth = LEFT_PANEL_WIDTH;
      const remainingWidth = WINDOW_WIDTH - leftPanelWidth;

      // 中间面板 flex-[2]，右侧面板 flex-1，但右侧有max-w-[600px]
      // flex总份数 = 2 + 1 = 3
      const rightPanelMaxWidth = 600;
      const rightPanelFlexWidth = remainingWidth / 3; // 1份
      const rightPanelActualWidth = Math.min(rightPanelFlexWidth, rightPanelMaxWidth);
      const centerPanelWidth = remainingWidth - rightPanelActualWidth;

      expect(leftPanelWidth).toBe(320);
      expect(remainingWidth).toBe(1280);
      expect(rightPanelFlexWidth).toBeCloseTo(426.67, 1);
      expect(rightPanelActualWidth).toBeCloseTo(426.67, 1);
      expect(centerPanelWidth).toBeCloseTo(853.33, 1);

      console.log('💡 [1600x900] 水平布局分配:');
      console.log(`  左侧面板: ${leftPanelWidth}px`);
      console.log(`  中间面板: ${centerPanelWidth.toFixed(2)}px`);
      console.log(`  右侧面板: ${rightPanelActualWidth.toFixed(2)}px`);
    });

    it('左侧面板折叠时的宽度分配', () => {
      const leftPanelWidth = 0;
      const remainingWidth = WINDOW_WIDTH - leftPanelWidth;

      const rightPanelMaxWidth = 600;
      const rightPanelFlexWidth = remainingWidth / 3;
      const rightPanelActualWidth = Math.min(rightPanelFlexWidth, rightPanelMaxWidth);
      const centerPanelWidth = remainingWidth - rightPanelActualWidth;

      expect(remainingWidth).toBe(1600);
      expect(rightPanelFlexWidth).toBeCloseTo(533.33, 1);
      expect(rightPanelActualWidth).toBeCloseTo(533.33, 1); // 未达到max-w-[600px]限制
      expect(centerPanelWidth).toBeCloseTo(1066.67, 1);

      console.log('💡 [1600x900] 左侧面板折叠时:');
      console.log(`  左侧面板: ${leftPanelWidth}px (折叠)`);
      console.log(`  中间面板: ${centerPanelWidth.toFixed(2)}px`);
      console.log(`  右侧面板: ${rightPanelActualWidth.toFixed(2)}px`);
    });
  });

  describe('垂直布局分配', () => {
    it('主内容区高度计算', () => {
      const contentAreaHeight = WINDOW_HEIGHT - HEADER_HEIGHT;

      expect(contentAreaHeight).toBe(844);

      console.log('💡 [1600x900] 垂直布局:');
      console.log(`  窗口总高度: ${WINDOW_HEIGHT}px`);
      console.log(`  顶部标题栏: ${HEADER_HEIGHT}px`);
      console.log(`  主内容区: ${contentAreaHeight}px`);
    });

    it('DICOM查看器高度计算 (ImageNavigator已移至右侧)', () => {
      const contentAreaHeight = WINDOW_HEIGHT - HEADER_HEIGHT;
      const viewerAreaHeight = contentAreaHeight; // 整个主内容区

      // 中间面板结构：
      // - 查看器标题栏: PANEL_HEADER_HEIGHT
      // - 查看器主体 (DicomViewer): flex-1
      // ImageNavigator 已移至右侧控制区，不再占用中间面板高度
      const dicomViewerHeight = viewerAreaHeight - PANEL_HEADER_HEIGHT;

      expect(dicomViewerHeight).toBe(788);

      console.log('💡 [1600x900] DICOM查看器高度 (ImageNavigator已移至右侧):');
      console.log(`  查看器区域总高度: ${viewerAreaHeight}px`);
      console.log(`  - 查看器标题栏: ${PANEL_HEADER_HEIGHT}px`);
      console.log(`  - DICOM查看器: ${dicomViewerHeight}px`);
      console.log('  - ImageNavigator: 已移至右侧控制区');
    });

    it('DICOM查看器高度计算 (无序列时)', () => {
      const contentAreaHeight = WINDOW_HEIGHT - HEADER_HEIGHT;
      const viewerAreaHeight = contentAreaHeight;

      // 无序列时右侧控制区不显示，但中间面板高度不受影响
      const dicomViewerHeight = viewerAreaHeight - PANEL_HEADER_HEIGHT;

      expect(dicomViewerHeight).toBe(788);

      console.log('💡 [1600x900] DICOM查看器高度 (无序列时):');
      console.log(`  查看器区域总高度: ${viewerAreaHeight}px`);
      console.log(`  - 查看器标题栏: ${PANEL_HEADER_HEIGHT}px`);
      console.log(`  - DICOM查看器: ${dicomViewerHeight}px`);
    });
  });

  describe('右侧面板布局', () => {
    it('右侧面板高度分配 (包含控制区)', () => {
      const contentAreaHeight = WINDOW_HEIGHT - HEADER_HEIGHT;
      const controlHeight = 110;
      const annotationFormHeight = contentAreaHeight - PANEL_HEADER_HEIGHT - controlHeight;

      expect(contentAreaHeight).toBe(844);
      expect(annotationFormHeight).toBe(678);

      console.log('💡 [1600x900] 右侧面板高度分配 (有序列):');
      console.log(`  主内容区: ${contentAreaHeight}px`);
      console.log(`  - 标题栏: ${PANEL_HEADER_HEIGHT}px`);
      console.log(`  - 控制区: ${controlHeight}px`);
      console.log(`  - 标注表单: ${annotationFormHeight}px`);
    });

    it('右侧面板高度分配 (无序列时不显示控制区)', () => {
      const contentAreaHeight = WINDOW_HEIGHT - HEADER_HEIGHT;
      const annotationFormHeight = contentAreaHeight - PANEL_HEADER_HEIGHT;

      expect(annotationFormHeight).toBe(788);

      console.log('💡 [1600x900] 右侧面板高度分配 (无序列):');
      console.log(`  主内容区: ${contentAreaHeight}px`);
      console.log(`  - 标题栏: ${PANEL_HEADER_HEIGHT}px`);
      console.log(`  - 标注表单: ${annotationFormHeight}px`);
    });
  });

  describe('左侧面板布局', () => {
    it('左侧面板高度分配 (简化布局)', () => {
      const contentAreaHeight = WINDOW_HEIGHT - HEADER_HEIGHT;
      const fileBrowserHeight = contentAreaHeight;

      expect(contentAreaHeight).toBe(844);
      expect(fileBrowserHeight).toBe(844);

      console.log('💡 [1600x900] 左侧面板高度分配:');
      console.log(`  主内容区: ${contentAreaHeight}px`);
      console.log('  - ImageNavigator: 已移除');
      console.log(`  - 文件浏览器: ${fileBrowserHeight}px`);
    });

    it('验证左侧面板空间足够显示内容', () => {
      const fileBrowserMinHeight = 400;
      const availableHeight = WINDOW_HEIGHT - HEADER_HEIGHT;

      expect(availableHeight).toBeGreaterThanOrEqual(fileBrowserMinHeight);

      console.log('✅ [1600x900] 左侧面板空间验证通过:');
      console.log(`  文件浏览器可用高度: ${availableHeight}px >= ${fileBrowserMinHeight}px`);
    });
  });

  describe('空间利用率分析', () => {
    it('计算各区域空间占比', () => {
      const totalArea = WINDOW_WIDTH * WINDOW_HEIGHT;
      const contentAreaHeight = WINDOW_HEIGHT - HEADER_HEIGHT;

      // 左侧面板展开
      const leftPanelArea = LEFT_PANEL_WIDTH * contentAreaHeight;
      const centerPanelArea = 853.33 * contentAreaHeight;
      const rightPanelArea = 426.67 * contentAreaHeight;

      const leftPanelPercent = (leftPanelArea / totalArea) * 100;
      const centerPanelPercent = (centerPanelArea / totalArea) * 100;
      const rightPanelPercent = (rightPanelArea / totalArea) * 100;

      console.log('💡 [1600x900] 空间利用率:');
      console.log(`  总面积: ${totalArea.toLocaleString()}px²`);
      console.log(`  左侧面板: ${leftPanelPercent.toFixed(2)}%`);
      console.log(`  中间面板: ${centerPanelPercent.toFixed(2)}%`);
      console.log(`  右侧面板: ${rightPanelPercent.toFixed(2)}%`);

      // 验证百分比合理性
      expect(centerPanelPercent).toBeGreaterThan(40); // 中间面板应该占最大空间
      expect(centerPanelPercent).toBeLessThan(60);
    });

    it('对比1920x1080分辨率', () => {
      // 1920x1080的计算
      const width1920 = 1920;
      const height1080 = 1080;
      const contentHeight1080 = height1080 - HEADER_HEIGHT;

      const remaining1920 = width1920 - LEFT_PANEL_WIDTH;
      const right1920 = Math.min(remaining1920 / 3, 600);
      const center1920 = remaining1920 - right1920;

      const dicomViewer1920 = contentHeight1080 - PANEL_HEADER_HEIGHT;

      // 1600x900的计算
      const contentHeight900 = WINDOW_HEIGHT - HEADER_HEIGHT;
      const remaining1600 = WINDOW_WIDTH - LEFT_PANEL_WIDTH;
      const right1600 = Math.min(remaining1600 / 3, 600);
      const center1600 = remaining1600 - right1600;

      const dicomViewer1600 = contentHeight900 - PANEL_HEADER_HEIGHT;

      console.log('💡 分辨率对比:');
      console.log('📊 1920x1080:');
      console.log(`  中间面板宽度: ${center1920.toFixed(2)}px`);
      console.log(`  DICOM查看器高度: ${dicomViewer1920}px`);
      console.log('📊 1600x900:');
      console.log(`  中间面板宽度: ${center1600.toFixed(2)}px`);
      console.log(`  DICOM查看器高度: ${dicomViewer1600}px`);
      console.log('📊 差异:');
      console.log(`  宽度差异: ${(center1920 - center1600).toFixed(2)}px (-${(((center1920 - center1600) / center1920) * 100).toFixed(2)}%)`);
      console.log(`  高度差异: ${dicomViewer1920 - dicomViewer1600}px (-${(((dicomViewer1920 - dicomViewer1600) / dicomViewer1920) * 100).toFixed(2)}%)`);

      // 验证1600x900仍然可用
      expect(dicomViewer1600).toBeGreaterThan(300); // 至少300px高度
      expect(center1600).toBeGreaterThan(800); // 至少800px宽度
    });
  });

  describe('最小分辨率检查', () => {
    it('验证1600x900满足最小分辨率要求', () => {
      // 从index.ts看到最小分辨率是1024x768
      const MIN_WIDTH = 1024;
      const MIN_HEIGHT = 768;

      expect(WINDOW_WIDTH).toBeGreaterThanOrEqual(MIN_WIDTH);
      expect(WINDOW_HEIGHT).toBeGreaterThanOrEqual(MIN_HEIGHT);

      console.log('✅ 1600x900满足最小分辨率要求 (1024x768)');
    });

    it('计算1024x768最小分辨率下的布局', () => {
      const minWidth = 1024;
      const minHeight = 768;
      const minContentHeight = minHeight - HEADER_HEIGHT;

      const minRemaining = minWidth - LEFT_PANEL_WIDTH;
      const minRight = Math.min(minRemaining / 3, 600);
      const minCenter = minRemaining - minRight;

      const minDicomViewer = minContentHeight - PANEL_HEADER_HEIGHT;

      console.log('💡 [1024x768] 最小分辨率布局:');
      console.log(`  中间面板宽度: ${minCenter.toFixed(2)}px`);
      console.log(`  DICOM查看器高度: ${minDicomViewer}px`);

      // 验证最小分辨率仍然可用
      expect(minDicomViewer).toBeGreaterThan(200);
      expect(minCenter).toBeGreaterThan(400);
    });
  });
});
