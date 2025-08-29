import React, { useState, useEffect, useMemo } from 'react';
import classNames from 'classnames';
import { 
  IImportConfig, 
  IUploadedImage,
  createDefaultImportConfig,
  FileResolution,
  TableSyntax,
  PageImages,
  ImageType,
  ParseMode,
  NonTextMode,
  FormulaLevel 
} from '../../types/import';
import { getAllTemplates } from '../../utils/templateStorage';
import { createUploadedImage, validateImageFile, saveImportConfig } from '../../utils/importStorage';
import { generateUUID } from '../../utils/uuid';
import { recognizeImage } from '../../services/ocrService';
import { saveOcrResult, type IOcrRecognitionResult } from '../../utils/ocrResultStorage';
import notification from '../Notification';
import SearchableSelect, { ISelectOption } from '../SearchableSelect';
import Tooltip from '../Tooltip';
import styles from './index.module.less';
import { updateFileRecognitionStatusByImportConfig } from '../../utils/fileStorage';
import { BlockLoading } from '../Loading';
import { addImportedFile } from '../../utils/fileStorage';

interface IImportConfigDialogProps {
  visible: boolean;
  workspaceId: string;
  onClose: () => void;
  onConfirm: (config: IImportConfig) => void;
  initialConfig?: Partial<IImportConfig>;
  viewMode?: boolean;
  onFileListRefresh?: () => void; // 新增：文件列表刷新回调
}

// 字段说明配置
const FIELD_TOOLTIPS = {
  templateId: '选择已创建的模板进行标注，可以根据模板预设的字段进行文档识别',
  uploadedImage: '上传需要识别的图片文件，支持常见的图片格式',
  pdfPassword: '当pdf为加密文档时，需要提供密码。',
  fileResolution: `pdf文档的坐标基准，默认144dpi，与parse_mode参数联动：
    - 当parse_mode=auto时，默认动态，支持72，144，216；
    - 当parse_mode=scan时，默认144，支持72，144，216；`,
  parseStartPage: '当上传的是pdf时，表示从第几页开始解析，不传该参数时默认从首页开始',
  parsePageCount: '当上传的是pdf时，page_count 表示要进行转换的pdf页数，总页数不得超过1000页，默认为1000页',
  parseMode: `pdf文档的解析模式，默认为scan模式。图片不用设置，均默认按scan模式处理。
    - auto 综合文字识别和解析模式：对pdf电子档解析，会直接提取pdf中的文字。
    - scan 仅按文字识别模式：将pdf当成图片处理。`,
  tableSyntax: `markdown里的表格格式，默认为html，按html语法输出表格。
    - md按md语法输出表格，
    - html按html语法输出表格，
    - none不进行表格识别，把表格图像当成普通文字段落来识别`,
  pageImages: `获取markdown里的图片，默认为none，不返回任何图像。
    - none不返回任何图像，
    - page返回每一页的整页图像，
    - objects返回页面内的子图像，both返回整页图像和图像对象`,
  imageType: `指定引擎返回的图片对象输出类型，默认返回子图片url和页图片id。
    - base64str指定所有图片对象为base64字符串，适用于没有云存储的用户，但是引擎返回结果体积会很大。
    - 识别页数page_count超过1000页时，不支持base64返回，只会以default格式返回。`,
  nonTextMode: `markdown中非正文文本内容展示模式。默认为annotation。
    - 非正文内容包括页眉页脚，子图中的文本。
    - none不展示，annotation以注释格式插入到markdown中，body以正文格式插入到markdown中`,
  formulaLevel: `公式识别等级，默认为0，全识别。
    - 0全识别，
    - 1仅识别行间公式，行内公式不识别，
    - 2不识别`,
  recognizeTitle: `markdown中是否生成标题层级，默认为1，生成标题。
    - 0不生成标题，同时也不会返回catalog字段，1生成标题`,
  getJsonResult: `是否返回结果中的detail字段。默认为1，返回detail字段，保存markdown各类型元素的详细信息。
    - 0不生成，1生成`,
  getDirectory: `是否返回结果中的catalog字段，保存目录相关信息。与apply_document_tree参数联动，当apply_document_tree为0时不返回。
    - 0不返回，1返回`,
  getPageElements: `是否返回结果中的pages字段。默认为1，返回pages字段，保存每一页更加详细的解析结果。
    - 0不返回，1返回`,
  getTextLineDetails: `是否返回全部文字识别结果(包含字符坐标信息)，结果字段为raw_ocr。默认为0，不返回。
    - 与page_details参数联动，当page_details为0或false时不返回。
    - 0不返回，1返回`,
  getExcelFile: `是否返回excel的base64结果，结果字段为excel_base64，可以根据该字段进行后处理保存excel文件。默认为0，不返回。
    - 0不返回，1返回`,
  fullTextResult: `是否返回结果中的char_pos字段（保存每个字符的位置信息）和raw_ocr中的char_相关字段。默认为0，不返回。
    - 0不返回，1返回`,
  mergeParaAndTable: `是否进行段落合并和表格合并。默认为1，合并段落和表格。
    - 0不合并，1合并`,
  applyImageAnalysis: `利用大模型对文档中的子图进行分析。分析结果以markdown格式输出，并替换掉子图的文本识别内容。默认为0，不进行图像分析。
    - 0不进行图像分析，1进行图像分析`,
  removeWatermark: `是否进行去水印处理，默认为0，不去水印。
    - 0不去水印，1去水印。
    - 注意：去水印功能仅支持pdf文档，图片文档不支持去水印。`,
  edgeEnhancement: `是否开启图表识别，开启图表识别会将识别到的图表以表格形式输出。默认为0，不进行图表识别。
    - 0不开启图表识别，1开启图表识别`,
  edgeCorrection: `是否进行切边矫正处理，默认为0，不进行切边矫正。
    - 0不进行切边矫正，1进行切边矫正`,
};

export default function ImportConfigDialog({
  visible,
  workspaceId,
  onClose,
  onConfirm,
  initialConfig = {},
  viewMode = false,
  onFileListRefresh,
}: IImportConfigDialogProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [config, setConfig] = useState<IImportConfig>(createDefaultImportConfig(workspaceId));
  const [errors, setErrors] = useState<{ [key: string]: string }>({});
  const [templateOptions, setTemplateOptions] = useState<ISelectOption[]>([]);
  const [uploadedImage, setUploadedImage] = useState<IUploadedImage | null>(null);

  // 使用 useMemo 稳定 initialConfig 引用
  const stableInitialConfig = useMemo(() => initialConfig, [
    initialConfig.id,
    initialConfig.workspaceId,
    initialConfig.templateId,
    initialConfig.uploadedImage?.id,
    // 只依赖关键字段，避免整个对象的引用变化
  ]);

  // 加载模板选项
  useEffect(() => {
    const templates = getAllTemplates();
    const options = templates.map(template => ({
      value: template.id,
      label: template.name,
    }));
    setTemplateOptions(options);
  }, []);

  // 重置配置当弹框打开时
  useEffect(() => {
    if (visible) {
      const defaultConfig = createDefaultImportConfig(workspaceId, generateUUID());
      setConfig({ ...defaultConfig, ...stableInitialConfig });
      setErrors({});
      setUploadedImage(stableInitialConfig.uploadedImage || null);
    }
  }, [visible, workspaceId, stableInitialConfig]);

  // 处理输入框变化
  const handleInputChange = (field: keyof IImportConfig, value: string | number | boolean) => {
    setConfig(prev => ({ ...prev, [field]: value }));
    
    // 清除对应字段的错误
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  // 验证表单
  const validateForm = (): boolean => {
    const newErrors: { [key: string]: string } = {};

    // 验证解析起点页码
    if (config.parseStartPage !== null && config.parseStartPage !== undefined) {
      if (config.parseStartPage < 1) {
        newErrors.parseStartPage = '解析起点页码必须大于0';
      }
      if (!Number.isInteger(config.parseStartPage)) {
        newErrors.parseStartPage = '解析起点页码必须是整数';
      }
    }

    // 验证解析的页数
    if (config.parsePageCount < 1) {
      newErrors.parsePageCount = '解析的页数必须大于0';
    }
    if (config.parsePageCount > 1000) {
      newErrors.parsePageCount = '解析的页数不能大于1000';
    }
    if (!Number.isInteger(config.parsePageCount)) {
      newErrors.parsePageCount = '解析的页数必须是整数';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // 处理图片上传
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validation = validateImageFile(file);
    if (!validation.valid) {
      setErrors(prev => ({ ...prev, uploadedImage: validation.error || '图片验证失败' }));
      return;
    }

    try {
      const imageData = await createUploadedImage(file);
      setUploadedImage(imageData);
      setConfig(prev => ({ ...prev, uploadedImage: imageData }));
      
      // 清除图片错误
      if (errors.uploadedImage) {
        setErrors(prev => ({ ...prev, uploadedImage: '' }));
      }
    } catch (error) {
      console.error('Failed to upload image:', error);
      setErrors(prev => ({ ...prev, uploadedImage: '图片上传失败，请重试' }));
    }
  };

  // 处理移除图片
  const handleRemoveImage = () => {
    setUploadedImage(null);
    setConfig(prev => ({ ...prev, uploadedImage: null }));
    
    // 重置文件输入框
    const fileInput = document.getElementById('image-upload') as HTMLInputElement;
    if (fileInput) {
      fileInput.value = '';
    }
  };

  // 处理确认
  const handleConfirm = async () => {
    if (isSubmitting) return;
    if (validateForm()) {
      setIsSubmitting(true);
      const finalConfig = {
        ...config,
        uploadedImage,
      };
      
      // 如果是查看模式，需要保存修改到缓存
      if (viewMode) {
        try {
          saveImportConfig(finalConfig);
          console.log('配置已更新到缓存:', finalConfig);
        } catch (error) {
          console.error('保存配置失败:', error);
          notification.error('保存失败', '保存配置失败，请重试');
          setIsSubmitting(false);
          return;
        }
      } else {
        // 非查看模式，触发OCR识别
        if (finalConfig.uploadedImage?.base64) {
          // 先保存配置并创建文件记录
          try {
            saveImportConfig(finalConfig);
            // 创建文件记录（如果不存在）
            addImportedFile(finalConfig);
          } catch (error) {
            console.error('保存配置失败:', error);
            notification.error('保存失败', '保存配置失败，请重试');
            setIsSubmitting(false);
            return;
          }
          
          try {
            console.log('开始OCR识别...', finalConfig);
            
            // 将base64转换为File对象
            const dataURLtoFile = (dataurl: string, filename: string): File => {
              const arr = dataurl.split(',');
              const mime = arr[0].match(/:(.*?);/)?.[1] || 'image/jpeg';
              const bstr = atob(arr[1]);
              let n = bstr.length;
              const u8arr = new Uint8Array(n);
              while (n--) {
                u8arr[n] = bstr.charCodeAt(n);
              }
              return new File([u8arr], filename, { type: mime });
            };
            
            const imageFile = dataURLtoFile(finalConfig.uploadedImage.base64, finalConfig.uploadedImage.name);
            
            // 构建OCR识别参数
            const recognizeParams = {
              id: finalConfig.id, // 使用配置ID而不是生成新ID
              imgData: imageFile,
              imgName: finalConfig.uploadedImage.name,
              template: finalConfig.templateId || undefined, // 使用template而不是templateId
              queryParams: {
                // 基础参数
                dpi: finalConfig.fileResolution,
                page_start: finalConfig.parseStartPage,
                page_count: finalConfig.parsePageCount,
                
                // 识别相关参数
                parse_mode: finalConfig.parseMode,
                apply_document_tree: finalConfig.recognizeTitle ? 1 : 0,
                markdown_details: finalConfig.getJsonResult ? 1 : 0,
                table_flavor: finalConfig.tableSyntax,
                get_image: finalConfig.pageImages,
                image_output_type: finalConfig.imageType,
                paratext_mode: finalConfig.nonTextMode,
                formula_level: finalConfig.formulaLevel,
                apply_merge: finalConfig.mergeParaAndTable ? 1 : 0,
                apply_image_analysis: finalConfig.applyImageAnalysis ? 1 : 0,
                page_details: finalConfig.getPageElements ? 1 : 0,
                raw_ocr: finalConfig.getTextLineDetails ? 1 : 0,
                char_details: finalConfig.getDirectory ? 1 : 0,
                catalog_details: finalConfig.getDirectory ? 1 : 0,
                get_excel: finalConfig.getExcelFile ? 1 : 0,
                crop_dewarp: finalConfig.edgeCorrection ? 1 : 0,
                remove_watermark: finalConfig.removeWatermark ? 1 : 0,
                apply_chart: finalConfig.edgeEnhancement ? 1 : 0,
                
                // PDF密码
                pdf_pwd: finalConfig.pdfPassword || undefined,
              }
            };
            
            // 调用OCR识别接口
            const apiResponse = await recognizeImage(recognizeParams);
            console.log('OCR识别成功:', apiResponse);
            
            // 检查API响应是否成功
            if (apiResponse.code !== 200 || !apiResponse.result) {
              // 标记识别失败
              console.log('准备调用状态更新函数（失败），参数:', { 
                workspaceId, 
                importConfigId: finalConfig.id, 
                recognitionStatus: '识别失败' 
              });
              updateFileRecognitionStatusByImportConfig(workspaceId, finalConfig.id, '识别失败');
              console.log('已调用状态更新函数（失败），等待文件列表刷新...');
              notification.error('识别失败', 'OCR识别失败，请检查网络连接和参数设置');
              // 刷新文件列表以显示更新后的状态
              onFileListRefresh?.();
              console.log('已调用文件列表刷新回调（失败）');
              setIsSubmitting(false);
              return;
            }
            
            // 将识别结果保存到缓存
            try {
              const recognitionResult: IOcrRecognitionResult = {
                id: recognizeParams.id,
                config: finalConfig,
                result: apiResponse.result,
                timestamp: new Date().toISOString(),
              };
              
              // 使用专用的存储工具保存结果
              saveOcrResult(recognitionResult);
              
              // 标记识别完成
              console.log('准备调用状态更新函数，参数:', { 
                workspaceId, 
                importConfigId: finalConfig.id, 
                recognitionStatus: '识别成功' 
              });
              updateFileRecognitionStatusByImportConfig(workspaceId, finalConfig.id, '识别成功');
              console.log('识别结果已保存到缓存:', recognitionResult);
              console.log('已调用状态更新函数，等待文件列表刷新...');
              notification.success('识别完成', 'OCR识别完成，结果已保存到缓存！可在字段识别页面查看结果。');
              // 刷新文件列表以显示更新后的状态
              onFileListRefresh?.();
              console.log('已调用文件列表刷新回调');
              // OCR完成后直接关闭弹框，不调用onConfirm避免重新创建文件
              onClose();
              setIsSubmitting(false);
              return;
            } catch (cacheError) {
              console.error('保存识别结果失败:', cacheError);
              notification.error('保存失败', '识别成功，但保存结果时出错');
            }
            
          } catch (error) {
            console.error('OCR识别失败:', error);
            // 标记识别失败
            console.log('准备调用状态更新函数（失败），参数:', { 
              workspaceId, 
              importConfigId: finalConfig.id, 
              recognitionStatus: '识别失败' 
            });
            updateFileRecognitionStatusByImportConfig(workspaceId, finalConfig.id, '识别失败');
            console.log('已调用状态更新函数（失败），等待文件列表刷新...');
            notification.error('识别失败', 'OCR识别失败，请检查网络连接和参数设置');
            // 刷新文件列表以显示更新后的状态
            onFileListRefresh?.();
            console.log('已调用文件列表刷新回调（失败）');
            setIsSubmitting(false);
            return;
          }
        }
      }
      
      // 只有在非OCR模式下才调用onConfirm
      if (!finalConfig.uploadedImage?.base64) {
        onConfirm(finalConfig);
      }
      onClose();
      setIsSubmitting(false);
    }
  };

  // 处理取消
  const handleCancel = () => {
    if (isSubmitting) return;
    onClose();
  };

  // 处理数字输入
  const handleNumberInput = (field: 'parseStartPage' | 'parsePageCount', value: string) => {
    if (value === '') {
      if (field === 'parseStartPage') {
        setConfig(prev => ({ ...prev, parseStartPage: null }));
      } else {
        setConfig(prev => ({ ...prev, parsePageCount: 0 }));
      }
      return;
    }
    
    const numValue = parseInt(value);
    if (!isNaN(numValue)) {
      handleInputChange(field, numValue);
    }
  };

  // 渲染提交遮罩
  const renderSubmittingMask = () => {
    if (!isSubmitting) return null;
    return (
      <div style={{ position: 'absolute', inset: 0, zIndex: 10 }}>
        <BlockLoading size={32} />
      </div>
    );
  };

  if (!visible) return null;

  return (
    <div className={styles.overlay}>
      <div className={styles.dialog}>
        {renderSubmittingMask()}
        <div className={styles.header}>
          <h2 className={styles.title}>导入配置</h2>
          <button className={styles.closeButton} onClick={handleCancel}>
            ✕
          </button>
        </div>

        <div className={styles.content}>
          <div className={styles.formContainer}>
            
            {/* 基础配置 */}
            <div className={styles.section}>
              <h3 className={styles.sectionTitle}>基础配置</h3>
              
              <div className={styles.formGrid}>
                {/* 模板标注 */}
                <div className={styles.formItem}>
                  <div className={styles.labelWithTooltip}>
                    <label className={styles.label}>模板标注</label>
                    <Tooltip content={FIELD_TOOLTIPS.templateId} placement="right" />
                  </div>
                  <SearchableSelect
                    options={templateOptions}
                    value={config.templateId}
                    onChange={(value) => setConfig(prev => ({ ...prev, templateId: value }))}
                    placeholder="请选择或搜索模板..."
                    className={styles.searchableSelect}
                  />
                </div>

                {/* 上传图片 */}
                {!viewMode && (
                  <div className={styles.formItem}>
                    <div className={styles.labelWithTooltip}>
                      <label className={styles.label}>上传图片</label>
                      <Tooltip content={FIELD_TOOLTIPS.uploadedImage} placement="right" />
                    </div>
                  <div className={styles.imageUploadContainer}>
                    {uploadedImage ? (
                      <div className={styles.uploadedImagePreview}>
                        <img 
                          src={uploadedImage.base64} 
                          alt={uploadedImage.name}
                          className={styles.previewImage}
                        />
                        <div className={styles.imageInfo}>
                          <div className={styles.imageName} title={uploadedImage.name}>
                            {uploadedImage.name}
                          </div>
                          <div className={styles.imageSize}>
                            {(uploadedImage.size / 1024).toFixed(1)} KB
                          </div>
                        </div>
                        <button
                          type="button"
                          className={styles.removeImageButton}
                          onClick={handleRemoveImage}
                          title="移除图片"
                        >
                          ✕
                        </button>
                      </div>
                    ) : (
                      <label className={styles.imageUploadLabel} htmlFor="image-upload">
                        <div className={styles.uploadPlaceholder}>
                          <div className={styles.uploadIcon}>📷</div>
                          <div className={styles.uploadText}>点击上传图片</div>
                          <div className={styles.uploadHint}>支持 JPEG、PNG、GIF、WebP 格式，最大 10MB</div>
                        </div>
                        <input
                          id="image-upload"
                          type="file"
                          accept="image/*"
                          className={styles.hiddenFileInput}
                          onChange={handleImageUpload}
                        />
                      </label>
                    )}
                  </div>
                    {errors.uploadedImage && (
                      <div className={styles.errorMessage}>{errors.uploadedImage}</div>
                    )}
                  </div>
                )}

                {/* PDF密码 */}
                <div className={styles.formItem}>
                  <div className={styles.labelWithTooltip}>
                    <label className={styles.label}>PDF密码</label>
                    <Tooltip content={FIELD_TOOLTIPS.pdfPassword} placement="right" />
                  </div>
                  <input
                    type="password"
                    className={styles.input}
                    value={config.pdfPassword}
                    onChange={(e) => handleInputChange('pdfPassword', e.target.value)}
                    placeholder="请输入PDF密码"
                  />
                </div>

                {/* 文件分辨率 */}
                <div className={styles.formItem}>
                  <div className={styles.labelWithTooltip}>
                    <label className={styles.label}>DPI</label>
                    <Tooltip content={FIELD_TOOLTIPS.fileResolution} placement="right" />
                  </div>
                  <select
                    className={styles.select}
                    value={config.fileResolution}
                    onChange={(e) => handleInputChange('fileResolution', parseInt(e.target.value) as FileResolution)}
                  >
                    <option value={72}>72 DPI</option>
                    <option value={144}>144 DPI</option>
                    <option value={216}>216 DPI</option>
                  </select>
                </div>

                {/* 解析起点页码 */}
                <div className={styles.formItem}>
                  <div className={styles.labelWithTooltip}>
                    <label className={styles.label}>起始页</label>
                    <Tooltip content={FIELD_TOOLTIPS.parseStartPage} placement="right" />
                  </div>
                  <input
                    type="number"
                    className={classNames(styles.input, {
                      [styles.error]: errors.parseStartPage
                    })}
                    value={config.parseStartPage || ''}
                    onChange={(e) => handleNumberInput('parseStartPage', e.target.value)}
                    placeholder="留空则从第一页开始"
                    min="1"
                  />
                  {errors.parseStartPage && (
                    <div className={styles.errorMessage}>{errors.parseStartPage}</div>
                  )}
                </div>

                {/* 解析的页数 */}
                <div className={styles.formItem}>
                  <div className={styles.labelWithTooltip}>
                    <label className={styles.label}>页数</label>
                    <Tooltip content={FIELD_TOOLTIPS.parsePageCount} placement="right" />
                  </div>
                  <input
                    type="number"
                    className={classNames(styles.input, {
                      [styles.error]: errors.parsePageCount
                    })}
                    value={config.parsePageCount}
                    onChange={(e) => handleNumberInput('parsePageCount', e.target.value)}
                    placeholder="默认1000页"
                    min="1"
                    max="1000"
                  />
                  {errors.parsePageCount && (
                    <div className={styles.errorMessage}>{errors.parsePageCount}</div>
                  )}
                </div>
              </div>
            </div>

            {/* 解析配置 */}
            <div className={styles.section}>
              <h3 className={styles.sectionTitle}>解析配置</h3>
              
              <div className={styles.formGrid}>
                {/* 解析模式 */}
                <div className={styles.formItem}>
                  <div className={styles.labelWithTooltip}>
                    <label className={styles.label}>解析模式</label>
                    <Tooltip content={FIELD_TOOLTIPS.parseMode} placement="right" />
                  </div>
                  <select
                    className={styles.select}
                    value={config.parseMode}
                    onChange={(e) => handleInputChange('parseMode', e.target.value as ParseMode)}
                  >
                    <option value="scan">scan - 仅按文字识别模式</option>
                    <option value="auto">auto - 综合文字识别和解析模式</option>
                  </select>
                </div>

                {/* 表格语法 */}
                <div className={styles.formItem}>
                  <div className={styles.labelWithTooltip}>
                    <label className={styles.label}>表格格式</label>
                    <Tooltip content={FIELD_TOOLTIPS.tableSyntax} placement="right" />
                  </div>
                  <select
                    className={styles.select}
                    value={config.tableSyntax}
                    onChange={(e) => handleInputChange('tableSyntax', e.target.value as TableSyntax)}
                  >
                    <option value="html">html - 按html语法输出表格</option>
                    <option value="md">md - 按md语法输出表格</option>
                    <option value="none">none - 不进行表格识别</option>
                  </select>
                </div>

                {/* 获取页面图片 */}
                <div className={styles.formItem}>
                  <div className={styles.labelWithTooltip}>
                    <label className={styles.label}>图片获取</label>
                    <Tooltip content={FIELD_TOOLTIPS.pageImages} placement="right" />
                  </div>
                  <select
                    className={styles.select}
                    value={config.pageImages}
                    onChange={(e) => handleInputChange('pageImages', e.target.value as PageImages)}
                  >
                    <option value="none">none - 不返回任何图像</option>
                    <option value="page">page - 返回每一页的整页图像</option>
                    <option value="objects">objects - 返回页面内的子图像</option>
                    <option value="both">both - 返回整页图像和图像对象</option>
                  </select>
                </div>

                {/* 图片类型 */}
                <div className={styles.formItem}>
                  <div className={styles.labelWithTooltip}>
                    <label className={styles.label}>图片输出类型</label>
                    <Tooltip content={FIELD_TOOLTIPS.imageType} placement="right" />
                  </div>
                  <select
                    className={styles.select}
                    value={config.imageType}
                    onChange={(e) => handleInputChange('imageType', e.target.value as ImageType)}
                  >
                    <option value="default">default - 返回图片url和id</option>
                    <option value="base64str">base64str - 返回base64字符串</option>
                  </select>
                </div>

                {/* 非正文展示模式 */}
                <div className={styles.formItem}>
                  <div className={styles.labelWithTooltip}>
                    <label className={styles.label}>非正文模式</label>
                    <Tooltip content={FIELD_TOOLTIPS.nonTextMode} placement="right" />
                  </div>
                  <select
                    className={styles.select}
                    value={config.nonTextMode}
                    onChange={(e) => handleInputChange('nonTextMode', e.target.value as NonTextMode)}
                  >
                    <option value="annotation">annotation - 以注释格式插入</option>
                    <option value="body">body - 以正文格式插入</option>
                    <option value="none">none - 不展示</option>
                  </select>
                </div>

                {/* 公式识别等级 */}
                <div className={styles.formItem}>
                  <div className={styles.labelWithTooltip}>
                    <label className={styles.label}>公式识别</label>
                    <Tooltip content={FIELD_TOOLTIPS.formulaLevel} placement="right" />
                  </div>
                  <select
                    className={styles.select}
                    value={config.formulaLevel}
                    onChange={(e) => handleInputChange('formulaLevel', parseInt(e.target.value) as FormulaLevel)}
                  >
                    <option value={0}>0 - 全识别</option>
                    <option value={1}>1 - 仅识别行间公式</option>
                    <option value={2}>2 - 不识别</option>
                  </select>
                </div>
              </div>
            </div>

            {/* 功能开关 */}
            <div className={styles.section}>
              <h3 className={styles.sectionTitle}>功能开关</h3>
              
              <div className={styles.checkboxGrid}>
                {[
                  { key: 'recognizeTitle', label: '识别文档标题' },
                  { key: 'getJsonResult', label: '获取JSON结果' },
                  { key: 'getDirectory', label: '目录' },
                  { key: 'getPageElements', label: '获取页面元素' },
                  { key: 'getTextLineDetails', label: '获取文本行详情' },
                  { key: 'getExcelFile', label: '获取Excel文件' },
                  { key: 'fullTextResult', label: '全文识别结果' },
                  { key: 'mergeParaAndTable', label: '合并段落和表格' },
                  { key: 'applyImageAnalysis', label: '图像分析处理' },
                  { key: 'removeWatermark', label: '去水印' },
                  { key: 'edgeEnhancement', label: '切边增强' },
                  { key: 'edgeCorrection', label: '切边矫正' },
                ].map(({ key, label }) => (
                  <div key={key} className={styles.checkboxItem}>
                    <label className={styles.checkboxLabel}>
                      <input
                        type="checkbox"
                        className={styles.checkbox}
                        checked={config[key as keyof IImportConfig] as boolean}
                        onChange={(e) => handleInputChange(key as keyof IImportConfig, e.target.checked)}
                      />
                      <span className={styles.checkboxText}>
                        {label}
                        <Tooltip 
                          content={FIELD_TOOLTIPS[key as keyof typeof FIELD_TOOLTIPS]} 
                          placement="top" 
                        />
                      </span>
                    </label>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className={styles.footer}>
          <button className={styles.cancelButton} onClick={handleCancel} disabled={isSubmitting}>
            取消
          </button>
          <button className={styles.confirmButton} onClick={handleConfirm} disabled={isSubmitting}>
            {isSubmitting ? '正在导入...' : '确认导入'}
          </button>
        </div>
      </div>
    </div>
  );
} 