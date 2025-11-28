function MainLayout() {
  return (
    <div className="main-layout">
      <header className="header-bar">
        <h1 className="header-title">医疗数据标记工具</h1>
        <div className="header-actions">
          <span className="version">v1.0.0</span>
        </div>
      </header>
      <div className="content-area">
        <aside className="left-panel">
          <div className="panel-header">
            <h2>文件浏览</h2>
          </div>
          <div className="panel-content">
            <p className="placeholder">文件浏览功能将在阶段2实现</p>
          </div>
        </aside>
        <main className="center-panel">
          <div className="panel-header">
            <h2>影像查看</h2>
          </div>
          <div className="panel-content">
            <p className="placeholder">DICOM查看功能将在阶段2实现</p>
          </div>
        </main>
        <aside className="right-panel">
          <div className="panel-header">
            <h2>标注面板</h2>
          </div>
          <div className="panel-content">
            <p className="placeholder">标注功能将在阶段3实现</p>
          </div>
        </aside>
      </div>
    </div>
  );
}

export default MainLayout;
