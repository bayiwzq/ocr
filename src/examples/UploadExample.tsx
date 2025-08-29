import { useState } from 'react';
import FileUpload from '../components/FileUpload';
import UploadButton from '../components/UploadButton';
import GlobalDragUpload from '../components/GlobalDragUpload';
import { formatFileSize } from '../utils/fileUtils';

export default function UploadExample() {
  const [files, setFiles] = useState<File[]>([]);

  const handleUpload = (newFiles: File[]) => {
    console.log('上传文件:', newFiles);
    setFiles(prev => [...prev, ...newFiles]);
  };

  const handleClear = () => {
    setFiles([]);
  };

  return (
    <GlobalDragUpload onUpload={handleUpload}>
      <div style={{ padding: '20px', maxWidth: '800px', margin: '0 auto' }}>
        <h1>文件上传组件示例</h1>
        
        <section style={{ marginBottom: '40px' }}>
          <h2>1. 拖拽上传区域</h2>
          <div style={{ height: '200px', border: '1px solid #f0f0f0' }}>
            <FileUpload
              onUpload={handleUpload}
              multiple={true}
              maxUploadNum={10}
              size={20}
              accept=".png,.jpg,.jpeg,.pdf,.tif,.tiff"
            />
          </div>
        </section>

        <section style={{ marginBottom: '40px' }}>
          <h2>2. 上传按钮</h2>
          <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
            <UploadButton
              onUpload={handleUpload}
              multiple={true}
              accept=".png,.jpg,.jpeg,.pdf"
            >
              📁 选择文件
            </UploadButton>
            
            <UploadButton
              onUpload={handleUpload}
              multiple={false}
              accept=".pdf"
            >
              📄 上传PDF
            </UploadButton>
            
            <UploadButton
              onUpload={handleUpload}
              multiple={true}
              accept=".png,.jpg,.jpeg"
            >
              🖼️ 上传图片
            </UploadButton>
          </div>
        </section>

        <section style={{ marginBottom: '40px' }}>
          <h2>3. 自定义拖拽区域</h2>
          <FileUpload onUpload={handleUpload}>
            <div style={{
              padding: '40px',
              textAlign: 'center',
              border: '2px dashed #d9d9d9',
              borderRadius: '8px',
              backgroundColor: '#fafafa'
            }}>
              <div style={{ fontSize: '24px', marginBottom: '16px' }}>🎯</div>
              <div>自定义上传区域</div>
              <div style={{ color: '#999', fontSize: '12px' }}>
                支持拖拽、点击和粘贴上传
              </div>
            </div>
          </FileUpload>
        </section>

        <section>
          <h2>4. 已上传文件列表</h2>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <span>共 {files.length} 个文件</span>
            <button 
              onClick={handleClear}
              style={{
                padding: '8px 16px',
                background: '#ff4d4f',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer'
              }}
            >
              清空列表
            </button>
          </div>
          
          <div style={{ 
            maxHeight: '300px', 
            overflow: 'auto',
            border: '1px solid #f0f0f0',
            borderRadius: '4px'
          }}>
            {files.length === 0 ? (
              <div style={{ padding: '20px', textAlign: 'center', color: '#999' }}>
                暂无文件
              </div>
            ) : (
              <div>
                {files.map((file, index) => (
                  <div 
                    key={`${file.name}-${index}`}
                    style={{ 
                      padding: '12px 16px',
                      borderBottom: '1px solid #f0f0f0',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center'
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 500 }}>{file.name}</div>
                      <div style={{ fontSize: '12px', color: '#999' }}>
                        {formatFileSize(file.size)} • {file.type || '未知类型'}
                      </div>
                    </div>
                    <div style={{ color: '#52c41a' }}>✅</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        <div style={{ 
          marginTop: '40px', 
          padding: '16px', 
          backgroundColor: '#f6f8fa', 
          borderRadius: '8px',
          fontSize: '14px',
          color: '#666'
        }}>
          <h3 style={{ margin: '0 0 8px 0', color: '#333' }}>使用说明：</h3>
          <ul style={{ margin: 0, paddingLeft: '20px' }}>
            <li>支持拖拽文件到任意区域上传（全局拖拽）</li>
            <li>支持点击上传区域或按钮选择文件</li>
            <li>支持键盘粘贴（Ctrl+V）上传图片</li>
            <li>自动验证文件类型和大小</li>
            <li>支持单选和多选模式</li>
          </ul>
        </div>
      </div>
    </GlobalDragUpload>
  );
} 