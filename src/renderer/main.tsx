import { StrictMode, useEffect } from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { useAppStore } from './stores/appStore';
import { ensureInitialization } from './utils/cornerstoneInit';
import './styles/index.css';
import './styles/json-editor.css';

// 🔍 全局未捕获 Promise rejection 监听器（调试用）
window.addEventListener('unhandledrejection', (event) => {
  const r = event.reason;
  const err = r?.error;

  // 逐层展开，确保看到所有嵌套内容
  console.error('[全局错误捕获] ❌ === 顶层 reason ===');
  console.dir(r, { depth: 5 });

  if (err) {
    console.error('[全局错误捕获] ❌ === reason.error ===');
    console.dir(err, { depth: 5 });

    // Cornerstone DICOM 解析错误通常有 exception / dataSet
    if (err.exception) {
      console.error('[全局错误捕获] ❌ exception:', err.exception);
    }
    if (err.dataSet) {
      console.error('[全局错误捕获] ❌ 有 dataSet（部分解析数据）, 元素数量:',
        err.dataSet.elements ? Object.keys(err.dataSet.elements).length : 0
      );
    }
  }

  // 如果 reason 本身就是 Error
  if (r instanceof Error) {
    console.error('[全局错误捕获] ❌ Error.message:', r.message);
    console.error('[全局错误捕获] ❌ Error.stack:', r.stack);
  }
});

function AppInitializer() {
  const { initialize, isInitialized, isLoading, errorMessage } = useAppStore();

  useEffect(() => {
    if (!isInitialized) {
      initialize();
    }
  }, [isInitialized, initialize]);

  useEffect(() => {
    void ensureInitialization().catch((error) => {
      console.error('[CornerstoneInit] 初始化失败:', error);
    });
  }, []);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-lg">初始化中...</div>
      </div>
    );
  }

  if (errorMessage) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-lg text-red-600">{errorMessage}</div>
      </div>
    );
  }

  return <App />;
}

const root = ReactDOM.createRoot(
  document.getElementById('root') as HTMLElement
);

root.render(
  <AppInitializer />
);
