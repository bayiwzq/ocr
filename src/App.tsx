import { useState, useEffect } from "react";
import "./App.css";


import TemplateAnnotation from "./examples/TemplateAnnotation";
import WorkspaceManagement from "./examples/WorkspaceManagement";


import FieldRecognition from "./examples/FieldRecognition";
import { NotificationContainer } from "./components/Notification";

const styles = {
  container: {
    display: "flex",
    width: "100vw",
    height: "100vh",
    overflow: "hidden",
  },
  sidebar: {
    width: "160px",
    backgroundColor: "#f5f5f5",
    borderRight: "1px solid #e0e0e0",
    padding: "16px",
  },
  sidebarTitle: {
    fontSize: "14px",
    color: "#666",
    marginBottom: "8px",
    padding: "8px 0",
  },
  menuItem: {
    padding: "8px 12px",
    cursor: "pointer",
    borderRadius: "4px",
    marginBottom: "4px",
  },
  menuItemActive: {
    color: "#1a66ff",
  },
  menuItemInactive: {
    color: "#333",
    backgroundColor: "transparent",
  },
  content: {
    flex: 1,
    overflow: "auto",
  },
} as const;

function App() {
  const [activeExample, setActiveExample] = useState<"template" | "workspace" | "field">("workspace");
  const [selectedFile, setSelectedFile] = useState<any>(null);

  // 监听自定义事件以切换到模板标注页面
  useEffect(() => {
    const handleNavigateToTemplate = () => {
      setActiveExample("template");
    };

    const handleNavigateToFieldRecognition = (event: any) => {
      setSelectedFile(event.detail.file);
      setActiveExample("field");
    };

    const handleNavigateToWorkspace = () => {
      setActiveExample("workspace");
      setSelectedFile(null); // 清除选中的文件
    };

    window.addEventListener('navigateToTemplate', handleNavigateToTemplate);
    window.addEventListener('navigateToFieldRecognition', handleNavigateToFieldRecognition);
    window.addEventListener('navigateToWorkspace', handleNavigateToWorkspace);
    
    return () => {
      window.removeEventListener('navigateToTemplate', handleNavigateToTemplate);
      window.removeEventListener('navigateToFieldRecognition', handleNavigateToFieldRecognition);
      window.removeEventListener('navigateToWorkspace', handleNavigateToWorkspace);
    };
  }, []);

  const getMenuItemStyle = (isActive: boolean) => ({
    ...styles.menuItem,
    ...(isActive ? styles.menuItemActive : styles.menuItemInactive),
  });

  return (
    <div style={styles.container}>
      {/* 右侧内容区 */}
      <div style={styles.content}>
        {activeExample === "template" ? (
          <TemplateAnnotation />
        ) : activeExample === "workspace" ? (
          <WorkspaceManagement />
        ) : (
          <FieldRecognition selectedFile={selectedFile} />
        )}
      </div>
      
      {/* 全局通知容器 */}
      <NotificationContainer />
    </div>
  );
}

export default App;
