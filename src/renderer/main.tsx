import { StrictMode, useEffect } from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { useAppStore } from './stores/appStore';
import { ensureInitialization } from './utils/cornerstoneInit';
import './styles/index.css';
import './styles/json-editor.css';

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
