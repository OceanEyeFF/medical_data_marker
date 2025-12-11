/**
 * ToolManager - Cornerstone3D工具管理系统
 * 基于真实的@cornerstonejs/tools API实现
 *
 * 职责：
 * - 管理ToolGroup的创建和销毁
 * - 注册和配置各种工具
 * - 处理工具激活/停用
 * - 管理工具绑定
 */

import {
  addTool,
  removeTool,
  ToolGroupManager,
  PanTool,
  ZoomTool,
  WindowLevelTool,
  StackScrollTool
} from '@cornerstonejs/tools';

export interface ToolConfig {
  toolName: string;
  bindings: Array<{
    mouseButton: number;
  }>;
}

export interface ToolManagerOptions {
  viewportId: string;
  renderingEngineId: string;
  enabledElement: any; // IEnabledElement
}

export class ToolManager {
  private toolGroup: any = null;
  private viewportId: string;
  private renderingEngineId: string;
  private enabledElement: any;
  private initialized = false;

  constructor(options: ToolManagerOptions) {
    this.viewportId = options.viewportId;
    this.renderingEngineId = options.renderingEngineId;
    this.enabledElement = options.enabledElement;
  }

  /**
   * 初始化工具系统
   * 注册所有工具并创建工具组
   */
  async initialize(): Promise<void> {
    if (this.initialized) {
      console.log('[ToolManager] 已初始化，跳过');
      return;
    }

    try {
      console.log('[ToolManager] 开始初始化工具系统...', {
        viewportId: this.viewportId,
        renderingEngineId: this.renderingEngineId
      });

      // 1. 动态导入tools模块
      await this.importTools();

      // 2. 注册工具到全局工具注册表
      this.registerTools();

      // 3. 创建工具组
      this.createToolGroup();

      // 4. 为视口添加工具组
      this.attachToViewport();

      // 5. 设置默认活动工具
      this.setupDefaultTools();

      this.initialized = true;
      console.log('[ToolManager] 工具系统初始化完成');
    } catch (error) {
      console.error('[ToolManager] 工具系统初始化失败:', error);
      throw error;
    }
  }

  /**
   * 激活指定工具
   * @param toolName 工具名称
   * @param config 工具配置
   */
  setToolActive(toolName: string, config?: ToolConfig): void {
    if (!this.toolGroup) {
      console.warn('[ToolManager] 工具组未初始化，无法激活工具:', toolName);
      return;
    }

    try {
      const defaultConfig: ToolConfig = {
        toolName,
        bindings: [
          {
            mouseButton: 0 // Left mouse button
          }
        ]
      };

      const finalConfig = config || defaultConfig;

      console.log('[ToolManager] 激活工具:', {
        toolName,
        bindings: finalConfig.bindings
      });

      this.toolGroup.setToolActive(toolName, {
        bindings: finalConfig.bindings
      });
    } catch (error) {
      console.error('[ToolManager] 激活工具失败:', {
        toolName,
        error: error instanceof Error ? error.message : String(error)
      });
    }
  }

  /**
   * 停用指定工具
   * @param toolName 工具名称
   */
  setToolPassive(toolName: string): void {
    if (!this.toolGroup) {
      console.warn('[ToolManager] 工具组未初始化，无法停用工具:', toolName);
      return;
    }

    try {
      this.toolGroup.setToolPassive(toolName);
      console.log('[ToolManager] 工具已停用:', toolName);
    } catch (error) {
      console.error('[ToolManager] 停用工具失败:', {
        toolName,
        error: error instanceof Error ? error.message : String(error)
      });
    }
  }

  /**
   * 获取当前活动工具
   */
  getActiveToolName(): string | null {
    if (!this.toolGroup) {
      return null;
    }

    try {
      const activeToolName = this.toolGroup.getActiveToolName();
      return activeToolName || null;
    } catch (error) {
      console.error('[ToolManager] 获取活动工具失败:', error);
      return null;
    }
  }

  /**
   * 获取所有可用工具
   */
  getAvailableTools(): string[] {
    if (!this.toolGroup) {
      return [];
    }

    try {
      return this.toolGroup.getToolNames();
    } catch (error) {
      console.error('[ToolManager] 获取工具列表失败:', error);
      return [];
    }
  }

  /**
   * 检查工具是否已注册
   * @param toolName 工具名称
   */
  hasTool(toolName: string): boolean {
    if (!this.toolGroup) {
      return false;
    }

    try {
      return this.toolGroup.hasTool(toolName);
    } catch (error) {
      console.error('[ToolManager] 检查工具失败:', {
        toolName,
        error: error instanceof Error ? error.message : String(error)
      });
      return false;
    }
  }

  /**
   * 销毁工具组
   */
  destroy(): void {
    console.log('[ToolManager] 开始销毁工具系统...');

    if (this.toolGroup) {
      try {
        // 销毁工具组会清理所有工具和绑定
        ToolGroupManager.destroyToolGroup(this.toolGroup.id);
        console.log('[ToolManager] 工具组已销毁:', this.toolGroup.id);
      } catch (error) {
        console.error('[ToolManager] 销毁工具组时出错:', error);
      }
      this.toolGroup = null;
    }

    this.initialized = false;
    console.log('[ToolManager] 工具系统销毁完成');
  }

  /**
   * 动态导入tools模块
   * 避免在文件顶部静态导入
   */
  private async importTools(): Promise<void> {
    // 工具模块已经在顶部导入了，这里主要用于确保模块可用
    console.log('[ToolManager] tools模块已加载');
  }

  /**
   * 注册工具到全局工具注册表
   * 使用@cornerstonejs/tools的addTool API
   */
  private registerTools(): void {
    try {
      // 注册基础工具
      addTool(PanTool);
      console.log('[ToolManager] PanTool已注册');

      addTool(ZoomTool);
      console.log('[ToolManager] ZoomTool已注册');

      addTool(WindowLevelTool);
      console.log('[ToolManager] WindowLevelTool已注册');

      addTool(StackScrollTool);
      console.log('[ToolManager] StackScrollTool已注册');

      console.log('[ToolManager] 所有工具注册完成');
    } catch (error) {
      console.error('[ToolManager] 注册工具失败:', error);
      throw error;
    }
  }

  /**
   * 创建工具组
   * 使用ToolGroupManager.createToolGroup真实API
   */
  private createToolGroup(): void {
    try {
      const toolGroupId = `${this.viewportId}_tools`;
      this.toolGroup = ToolGroupManager.createToolGroup(toolGroupId);

      if (!this.toolGroup) {
        throw new Error(`创建工具组失败: ${toolGroupId}`);
      }

      console.log('[ToolManager] 工具组创建成功:', toolGroupId);
    } catch (error) {
      console.error('[ToolManager] 创建工具组失败:', error);
      throw error;
    }
  }

  /**
   * 为视口添加工具组
   * 使用ToolGroup.addViewport真实API
   */
  private attachToViewport(): void {
    if (!this.toolGroup) {
      throw new Error('工具组未创建');
    }

    try {
      this.toolGroup.addViewport(this.viewportId, this.renderingEngineId);
      console.log('[ToolManager] 工具组已附加到视口:', {
        viewportId: this.viewportId,
        renderingEngineId: this.renderingEngineId
      });
    } catch (error) {
      console.error('[ToolManager] 附加工具组失败:', error);
      throw error;
    }
  }

  /**
   * 设置默认活动工具
   * 配置工具绑定
   */
  private setupDefaultTools(): void {
    if (!this.toolGroup) {
      throw new Error('工具组未创建');
    }

    try {
      // 设置WindowLevelTool为默认工具（左键，鼠标按钮0）
      this.setToolActive(WindowLevelTool.toolName, {
        toolName: WindowLevelTool.toolName,
        bindings: [
          {
            mouseButton: 0 // Left mouse button
          }
        ]
      });

      // 设置PanTool为辅助工具（右键/中键）
      this.setToolActive(PanTool.toolName, {
        toolName: PanTool.toolName,
        bindings: [
          {
            mouseButton: 1 // Middle mouse button
          },
          {
            mouseButton: 2 // Right mouse button
          }
        ]
      });

      // 设置StackScrollTool为滚轮工具
      this.setToolActive(StackScrollTool.toolName, {
        toolName: StackScrollTool.toolName,
        bindings: [
          {
            mouseButton: 4 // Wheel
          }
        ]
      });

      console.log('[ToolManager] 默认工具配置完成');
    } catch (error) {
      console.error('[ToolManager] 配置默认工具失败:', error);
      throw error;
    }
  }

  /**
   * 获取工具组实例
   * 供外部访问高级功能
   */
  getToolGroup(): any {
    return this.toolGroup;
  }

  /**
   * 检查工具系统是否已初始化
   */
  isInitialized(): boolean {
    return this.initialized;
  }
}

export default ToolManager;
