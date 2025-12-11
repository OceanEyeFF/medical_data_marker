/**
 * WebGL上下文清理测试工具
 *
 * 此文件用于测试DicomRenderer的WebGL上下文清理是否有效
 * 通过模拟多次创建和销毁渲染器的场景来验证修复
 */

import DicomRenderer from '../dicom/DicomRenderer';

/**
 * WebGL上下文清理测试类
 */
export class WebGLCleanupTest {
  private testContainer: HTMLDivElement;
  private rendererInstances: DicomRenderer[] = [];
  private initialContextCount: number;

  constructor() {
    // 创建测试容器
    this.testContainer = document.createElement('div');
    this.testContainer.id = 'webgl-cleanup-test';
    this.testContainer.style.width = '800px';
    this.testContainer.style.height = '600px';
    this.testContainer.style.position = 'absolute';
    this.testContainer.style.top = '-9999px';
    document.body.appendChild(this.testContainer);

    // 记录初始WebGL上下文数量
    this.initialContextCount = this.getWebGLContextCount();
    console.log('[WebGL测试] 初始WebGL上下文数量:', this.initialContextCount);
  }

  /**
   * 获取当前页面的WebGL上下文数量
   */
  private getWebGLContextCount(): number {
    const canvasElements = document.querySelectorAll('canvas');
    let webglContexts = 0;

    canvasElements.forEach(canvas => {
      const contexts = ['webgl', 'webgl2', 'experimental-webgl'];
      contexts.forEach(contextType => {
        try {
          const context = (canvas as any).getContext(contextType);
          if (context) {
            webglContexts++;
          }
        } catch (e) {
          // 忽略错误
        }
      });
    });

    return webglContexts;
  }

  /**
   * 创建渲染器实例
   */
  async createRenderer(index: number): Promise<DicomRenderer> {
    console.log(`[WebGL测试] 创建渲染器 #${index}`);

    const renderer = new DicomRenderer({
      viewportId: `test_viewport_${index}_${Date.now()}`,
      viewportType: (window as any).Enums?.ViewportType?.STACK || 'STACK',
      element: this.testContainer,
      onError: (error) => {
        console.error(`[WebGL测试] 渲染器 #${index} 错误:`, error);
      },
      onImageIndexChange: (index) => {
        console.log(`[WebGL测试] 渲染器 #${index} 图像索引变化:`, index);
      },
      onRenderComplete: () => {
        console.log(`[WebGL测试] 渲染器 #${index} 渲染完成`);
      }
    });

    this.rendererInstances.push(renderer);
    return renderer;
  }

  /**
   * 销毁渲染器实例
   */
  destroyRenderer(renderer: DicomRenderer): void {
    const index = this.rendererInstances.indexOf(renderer);
    if (index > -1) {
      console.log(`[WebGL测试] 销毁渲染器 #${index}`);
      renderer.destroy();
      this.rendererInstances.splice(index, 1);
    }
  }

  /**
   * 执行多次创建/销毁测试
   */
  async runTest(cycles: number = 5): Promise<void> {
    console.log(`[WebGL测试] 开始执行 ${cycles} 次创建/销毁循环测试`);

    const contextCounts: number[] = [];

    for (let i = 0; i < cycles; i++) {
      console.log(`[WebGL测试] --- 循环 ${i + 1}/${cycles} ---`);

      // 创建渲染器
      const renderer = await this.createRenderer(i);

      try {
        // 初始化渲染器
        await renderer.initialize();
        console.log(`[WebGL测试] 渲染器 #${i} 初始化完成`);

        // 等待一下让WebGL上下文建立
        await new Promise(resolve => setTimeout(resolve, 100));

        // 记录创建后的上下文数量
        const afterCreate = this.getWebGLContextCount();
        contextCounts.push(afterCreate);
        console.log(`[WebGL测试] 创建后WebGL上下文数量: ${afterCreate}`);

        // 销毁渲染器
        this.destroyRenderer(renderer);

        // 等待一下让清理完成
        await new Promise(resolve => setTimeout(resolve, 200));

        // 记录销毁后的上下文数量
        const afterDestroy = this.getWebGLContextCount();
        console.log(`[WebGL测试] 销毁后WebGL上下文数量: ${afterDestroy}`);

        // 检查是否有上下文泄漏
        if (afterDestroy > this.initialContextCount) {
          console.warn(`[WebGL测试] ⚠️ 检测到WebGL上下文泄漏！`);
          console.warn(`[WebGL测试] 初始: ${this.initialContextCount}, 当前: ${afterDestroy}`);
        } else {
          console.log(`[WebGL测试] ✅ WebGL上下文清理正常`);
        }

      } catch (error) {
        console.error(`[WebGL测试] 循环 ${i + 1} 失败:`, error);
        // 确保即使出错也要销毁渲染器
        this.destroyRenderer(renderer);
      }
    }

    // 最终检查
    const finalContextCount = this.getWebGLContextCount();
    console.log(`[WebGL测试] === 最终结果 ===`);
    console.log(`[WebGL测试] 初始上下文数量: ${this.initialContextCount}`);
    console.log(`[WebGL测试] 最终上下文数量: ${finalContextCount}`);
    console.log(`[WebGL测试] 上下文变化: ${finalContextCount - this.initialContextCount}`);

    if (finalContextCount === this.initialContextCount) {
      console.log('[WebGL测试] ✅ 测试通过: WebGL上下文无泄漏');
    } else {
      console.error(`[WebGL测试] ❌ 测试失败: WebGL上下文泄漏 ${finalContextCount - this.initialContextCount} 个`);
    }
  }

  /**
   * 清理测试环境
   */
  cleanup(): void {
    console.log('[WebGL测试] 清理测试环境');

    // 销毁所有剩余的渲染器实例
    this.rendererInstances.forEach(renderer => {
      renderer.destroy();
    });
    this.rendererInstances = [];

    // 移除测试容器
    if (this.testContainer && this.testContainer.parentNode) {
      this.testContainer.parentNode.removeChild(this.testContainer);
    }

    console.log('[WebGL测试] 测试环境清理完成');
  }
}

/**
 * 快速WebGL上下文检查函数
 */
export function checkWebGLContexts(): void {
  const canvasElements = document.querySelectorAll('canvas');
  console.log(`[WebGL检查] 发现 ${canvasElements.length} 个Canvas元素`);

  const contextTypes = ['webgl', 'webgl2', 'experimental-webgl'];
  let totalContexts = 0;

  canvasElements.forEach((canvas, index) => {
    contextTypes.forEach(contextType => {
      try {
        const context = (canvas as any).getContext(contextType);
        if (context) {
          totalContexts++;
          console.log(`[WebGL检查] Canvas #${index} - ${contextType}: 存在`);
        }
      } catch (e) {
        // 忽略错误
      }
    });
  });

  console.log(`[WebGL检查] 总计WebGL上下文: ${totalContexts}`);

  if (totalContexts > 10) {
    console.warn('[WebGL检查] ⚠️ WebGL上下文数量较多，可能存在泄漏');
  }
}

/**
 * 自动测试函数 - 可在控制台直接调用
 */
export async function runWebGLTest(cycles: number = 5): Promise<void> {
  const test = new WebGLCleanupTest();
  try {
    await test.runTest(cycles);
  } finally {
    test.cleanup();
  }
}

// 导出到全局，便于在控制台直接调用
if (typeof window !== 'undefined') {
  (window as any).runWebGLTest = runWebGLTest;
  (window as any).checkWebGLContexts = checkWebGLContexts;
}
