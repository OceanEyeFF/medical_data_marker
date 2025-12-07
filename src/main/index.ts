import { app, BrowserWindow, shell } from 'electron';
import * as path from 'path';
import { fileURLToPath } from 'url';
import * as fs from 'fs';
import { registerIPCHandlers } from './ipc/index.js';
import { annotationService } from './services/annotationService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class Application {
  private mainWindow: BrowserWindow | null = null;

  constructor() {
    this.initializeApp();
  }

  private initializeApp(): void {
    // 应用准备就绪
    app.whenReady().then(async () => {
      // 初始化标注服务
      await annotationService.initialize();

      this.createMainWindow();
      registerIPCHandlers();
    });

    // 所有窗口关闭
    app.on('window-all-closed', () => {
      if (process.platform !== 'darwin') {
        app.quit();
      }
    });

    // 应用激活
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        this.createMainWindow();
      }
    });

    // 处理网页内容创建
    app.on('web-contents-created', (_, contents) => {
      // 限制导航
      contents.on('will-navigate', (event, navigationUrl) => {
        const parsedUrl = new URL(navigationUrl);
        if (parsedUrl.origin !== 'http://localhost:5173') {
          event.preventDefault();
        }
      });
    });
  }

  private createMainWindow(): void {
    this.mainWindow = new BrowserWindow({
      width: 1280,
      height: 800,
      minWidth: 1024,
      minHeight: 768,
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        preload: path.join(__dirname, '../preload/index.js'),
        webSecurity: true,
        allowRunningInsecureContent: false,
        experimentalFeatures: false
      },
      show: false,
      titleBarStyle: 'default',
      title: '医疗数据标记工具'
    });

    // 加载页面 - 动态检测开发/生产模式
    const distIndexPath = path.join(__dirname, '../../dist/index.html');

    console.log('[DEBUG] Checking for:', distIndexPath);
    console.log('[DEBUG] File exists:', fs.existsSync(distIndexPath));

    // 如果dist/index.html不存在或NODE_ENV=development，使用开发服务器
    if (!fs.existsSync(distIndexPath) || process.env.NODE_ENV === 'development') {
      console.log('[DEBUG] Using dev server: http://localhost:5173');
      this.mainWindow.loadURL('http://localhost:5173');
      this.mainWindow.webContents.openDevTools();
    } else {
      console.log('[DEBUG] Loading production file:', distIndexPath);
      this.mainWindow.loadFile(distIndexPath);
    }

    // 窗口准备好后显示
    this.mainWindow.once('ready-to-show', () => {
      this.mainWindow?.show();
    });

    // 处理外部链接
    this.mainWindow.webContents.setWindowOpenHandler(({ url }) => {
      shell.openExternal(url);
      return { action: 'deny' };
    });
  }
}

// 启动应用
new Application();
