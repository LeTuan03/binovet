"use client";

import React, { useState, useEffect, useCallback } from 'react';
import {
  Card, Row, Col, Button, Select, Input, InputNumber, Switch, Table, Tag, Space,
  Modal, Form, App, Alert, Tooltip, Radio, Upload, Divider,
} from 'antd';
import {
  ScheduleOutlined,
  RobotOutlined,
  PlayCircleOutlined,
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  DatabaseOutlined,
  FileTextOutlined,
  ClockCircleOutlined,
  CheckCircleOutlined,
  UploadOutlined,
  PictureOutlined,
  PaperClipOutlined,
  ClearOutlined,
} from '@ant-design/icons';
import { useRouter } from 'next/navigation';
import dayjs from 'dayjs';
import AdminPageHeader from '@/components/admin/AdminPageHeader';
import SeoScoreBadge from '@/components/admin/seo/SeoScoreBadge';
import MultiImageUpload from '@/components/admin/MultiImageUpload';
import { adminFetch } from '@/lib/api';
import { useAdminLoading } from '@/lib/AdminLoadingContext';
import { SeoAutoScheduleDTO } from '@/types/seo';

interface SourceProduct {
  id: string;
  name: string;
  slug: string;
  categoryId: string;
  featured: boolean;
}

interface SourceCategory {
  id: string;
  name: string;
  slug: string;
}

interface UploadedDocumentItem {
  id: string;
  name: string;
  size: number;
  charCount: number;
  content: string;
}

async function extractPdfTextInBrowser(file: File): Promise<string> {
  const { pdfjs } = await import('react-pdf');
  pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;
  const data = new Uint8Array(await file.arrayBuffer());
  const pdf = await pdfjs.getDocument({ data }).promise;
  const pages: string[] = [];
  const maxPages = Math.min(pdf.numPages, 40);
  for (let p = 1; p <= maxPages; p++) {
    const page = await pdf.getPage(p);
    const textContent = await page.getTextContent();
    const pageText = (textContent.items as any[])
      .map((item) => (typeof item?.str === 'string' ? item.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (pageText) pages.push(pageText);
  }
  return pages.join('\n\n').slice(0, 30_000);
}

export default function SeoAutoArticlesPage() {
  const { message, modal } = App.useApp();
  const { setLoading: setGlobalLoading } = useAdminLoading();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [schedules, setSchedules] = useState<SeoAutoScheduleDTO[]>([]);
  const [recentDrafts, setRecentDrafts] = useState<any[]>([]);
  const [products, setProducts] = useState<SourceProduct[]>([]);
  const [categories, setCategories] = useState<SourceCategory[]>([]);
  const [totalArticles, setTotalArticles] = useState(0);

  // Instant data-driven generation state
  const [sourceMode, setSourceMode] = useState<'auto' | 'product' | 'category' | 'custom'>('auto');
  const [selectedProductId, setSelectedProductId] = useState<string | undefined>();
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | undefined>();
  const [targetCategory, setTargetCategory] = useState('cam-nang');
  const [genCount, setGenCount] = useState(1);
  const [wordCount, setWordCount] = useState(1200);
  const [language, setLanguage] = useState<'vi' | 'en'>('vi');
  const [saveAsDraft, setSaveAsDraft] = useState(true);
  const [extraPrompt, setExtraPrompt] = useState('');
  const [uploadedImages, setUploadedImages] = useState<string[]>([]);
  const [imageNotes, setImageNotes] = useState<Record<string, string>>({});
  const [uploadedDocs, setUploadedDocs] = useState<UploadedDocumentItem[]>([]);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [referenceInfo, setReferenceInfo] = useState('');
  const [generatingNow, setGeneratingNow] = useState(false);

  // Schedule modal state
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState<SeoAutoScheduleDTO | null>(null);
  const [scheduleForm] = Form.useForm();
  const watchFrequency = Form.useWatch('frequency', scheduleForm);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch('/api/admin/seo/auto-articles');
      if (!res.ok) throw new Error('Không thể tải dữ liệu tự động');
      const data = await res.json();
      setSchedules(data.schedules || []);
      setRecentDrafts(data.recentDrafts || []);
      setProducts(data.sources?.products || []);
      setCategories(data.sources?.categories || []);
      setTotalArticles(data.sources?.totalArticles || 0);
    } catch (e: any) {
      message.error(e.message || 'Lỗi tải dữ liệu');
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleDocumentUpload = async (options: any) => {
    const { file, onSuccess, onError } = options;
    const rawFile: File = file.originFileObj || file;
    const ext = (rawFile.name.split('.').pop() || '').toLowerCase();

    if (rawFile.size > 10 * 1024 * 1024) {
      message.error(`Tệp "${rawFile.name}" vượt quá giới hạn 10MB.`);
      onError?.(new Error('File too large'));
      return;
    }

    setUploadingDoc(true);
    try {
      let text = '';
      if (ext === 'pdf') {
        text = await extractPdfTextInBrowser(rawFile);
        if (!text.trim()) {
          throw new Error('Không trích xuất được chữ từ PDF (có thể là file scan ảnh). Vui lòng dán nội dung vào ô thông tin liên quan.');
        }
      } else {
        const formData = new FormData();
        formData.append('file', rawFile);
        const res = await adminFetch('/api/admin/seo/parse-document', {
          method: 'POST',
          body: formData,
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Không thể đọc tệp tài liệu');
        text = data.text || '';
      }

      setUploadedDocs((prev) => [
        ...prev,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: rawFile.name,
          size: rawFile.size,
          charCount: text.length,
          content: text,
        },
      ]);
      message.success(`Đã nạp tài liệu "${rawFile.name}" (${text.length.toLocaleString('vi-VN')} ký tự)`);
      onSuccess?.('ok');
    } catch (e: any) {
      message.error(e?.message || `Không thể đọc tài liệu "${rawFile.name}"`);
      onError?.(e);
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleImagesChange = (nextUrls: string[]) => {
    setUploadedImages(nextUrls);
    setImageNotes((prev) => {
      const cleaned: Record<string, string> = {};
      for (const u of nextUrls) {
        if (prev[u] !== undefined) cleaned[u] = prev[u];
      }
      return cleaned;
    });
  };

  const handleResetCustomInputs = () => {
    setExtraPrompt('');
    setUploadedImages([]);
    setImageNotes({});
    setUploadedDocs([]);
    setReferenceInfo('');
  };

  const handleGenerateNow = async () => {
    if (sourceMode === 'product' && !selectedProductId) {
      return message.warning('Vui lòng chọn một Sản phẩm làm nguồn dữ liệu');
    }
    if (sourceMode === 'category' && !selectedCategoryId) {
      return message.warning('Vui lòng chọn một Danh mục làm nguồn dữ liệu');
    }
    if (
      sourceMode === 'custom' &&
      !extraPrompt.trim() &&
      !referenceInfo.trim() &&
      uploadedDocs.length === 0 &&
      uploadedImages.length === 0
    ) {
      return message.warning('Vui lòng nhập prompt, tải lên hình ảnh hoặc cung cấp tài liệu/thông tin liên quan.');
    }

    setGeneratingNow(true);
    try {
      const sourceTypeMap: Record<typeof sourceMode, 'mixed' | 'products' | 'categories' | 'custom'> = {
        auto: 'mixed',
        product: 'products',
        category: 'categories',
        custom: 'custom',
      };

      const res = await adminFetch('/api/admin/seo/auto-articles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'generate_now',
          sourceType: sourceTypeMap[sourceMode],
          productId: sourceMode === 'product' ? selectedProductId : undefined,
          categoryId: sourceMode === 'category' ? selectedCategoryId : undefined,
          targetCategory,
          count: sourceMode === 'auto' ? genCount : 1,
          wordCount,
          language,
          saveAsDraft,
          extraPrompt,
          uploadedImages: uploadedImages.map((url) => ({
            url,
            note: imageNotes[url]?.trim() || undefined,
          })),
          documents: uploadedDocs.map((d) => ({
            name: d.name,
            content: d.content,
          })),
          referenceInfo,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Tạo bài viết thất bại');

      const count = (data.articles || []).length;
      message.success(
        saveAsDraft
          ? `Đã phân tích dữ liệu, tạo thành công ${count} bài viết và lưu ở Bản nháp!`
          : `Đã tạo và xuất bản ${count} bài viết!`
      );
      await loadData();
    } catch (e: any) {
      message.error(e.message || 'Không thể tạo bài viết tự động');
    } finally {
      setGeneratingNow(false);
    }
  };

  const openScheduleModal = (record?: SeoAutoScheduleDTO) => {
    if (record) {
      setEditingSchedule(record);
      scheduleForm.setFieldsValue(record);
    } else {
      setEditingSchedule(null);
      scheduleForm.resetFields();
      scheduleForm.setFieldsValue({
        name: 'Tự động viết Cẩm nang từ Sản phẩm BINOVET',
        isActive: true,
        frequency: 'daily',
        intervalHours: 24,
        runTime: '08:00',
        articlesPerRun: 1,
        targetCategory: 'cam-nang',
        sourceType: 'products',
        targetProductIds: [],
        wordCount: 1200,
        language: 'vi',
        saveAsDraft: true,
        extraPrompt: '',
      });
    }
    setScheduleModalOpen(true);
  };

  const handleSaveSchedule = async () => {
    try {
      const values = await scheduleForm.validateFields();
      setGlobalLoading(true);
      const res = await adminFetch('/api/admin/seo/auto-articles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: editingSchedule ? 'update_schedule' : 'create_schedule',
          id: editingSchedule?.id,
          data: values,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Lỗi lưu lịch');
      message.success(editingSchedule ? 'Đã cập nhật lịch tự động!' : 'Đã tạo lịch tự động mới!');
      setScheduleModalOpen(false);
      await loadData();
    } catch (e: any) {
      if (e?.errorFields) return;
      message.error(e.message);
    } finally {
      setGlobalLoading(false);
    }
  };

  const handleToggleSchedule = async (record: SeoAutoScheduleDTO, isActive: boolean) => {
    try {
      const res = await adminFetch('/api/admin/seo/auto-articles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_schedule',
          id: record.id,
          data: { isActive },
        }),
      });
      if (!res.ok) throw new Error('Không thể cập nhật trạng thái lịch');
      setSchedules((prev) => prev.map((s) => (s.id === record.id ? { ...s, isActive } : s)));
      message.success(isActive ? 'Đã bật lịch tự động' : 'Đã tạm dừng lịch tự động');
      await loadData();
    } catch (e: any) {
      message.error(e.message);
    }
  };

  const handleRunScheduleNow = async (record: SeoAutoScheduleDTO) => {
    setGlobalLoading(true);
    try {
      const res = await adminFetch('/api/admin/seo/auto-articles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'run_schedule_now', id: record.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Chạy lịch thất bại');
      message.success(`Lịch "${record.name}" đã chạy xong và tạo ${data.articles?.length || 0} bài ở bản nháp!`);
      await loadData();
    } catch (e: any) {
      message.error(e.message || 'Lỗi chạy lịch');
    } finally {
      setGlobalLoading(false);
    }
  };

  const freqLabel: Record<string, string> = {
    hourly: 'Mỗi giờ',
    daily: 'Hàng ngày',
    weekly: 'Hàng tuần',
    custom_hours: 'Chu kỳ giờ',
  };

  return (
    <div className="space-y-6 pb-8">
      <AdminPageHeader
        title="Tự động tạo bài viết từ dữ liệu hệ thống & Lên lịch (Bản nháp)"
        breadcrumbItems={[
          { title: 'SEO & AI', href: '/admin/seo' },
          { title: 'Tự động & Lên lịch bài' },
        ]}
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => openScheduleModal()}>
            Tạo lịch tự động mới
          </Button>
        }
      />

      {/* System Data Summary Banner */}
      <Alert
        type="info"
        showIcon
        icon={<DatabaseOutlined />}
        message={
          <span>
            Nguồn dữ liệu thực tế hiện có: <strong>{products.length} sản phẩm</strong> ·{' '}
            <strong>{categories.length} danh mục</strong> · <strong>{totalArticles} bài viết</strong> (dùng để tránh trùng chủ đề và tự chèn Internal Link)
          </span>
        }
        description="AI sẽ tự động đọc thông số kỹ thuật, thành phần, công dụng, số đăng ký sản phẩm và danh mục để viết bài chuẩn SEO, mặc định lưu ở trạng thái Bản nháp để đội ngũ SEO duyệt trước khi xuất bản."
        className="rounded-2xl"
      />

      {/* SECTION 1: INSTANT DATA-DRIVEN GENERATION */}
      <Card
        title={
          <span className="flex items-center gap-2 text-[#0a4d8c] font-semibold">
            <RobotOutlined /> 1. Tạo bài viết chuẩn SEO từ Dữ liệu, Hình ảnh &amp; Tài liệu
          </span>
        }
        extra={
          (extraPrompt || uploadedImages.length > 0 || uploadedDocs.length > 0 || referenceInfo) && (
            <Button size="small" icon={<ClearOutlined />} onClick={handleResetCustomInputs}>
              Làm mới đầu vào
            </Button>
          )
        }
        className="rounded-2xl border-[#eef1f5]"
      >
        <Row gutter={[16, 16]}>
          <Col xs={24} lg={sourceMode === 'product' || sourceMode === 'category' ? 14 : 24}>
            <div className="text-xs font-semibold mb-1.5">Chế độ chọn dữ liệu nguồn</div>
            <Radio.Group
              value={sourceMode}
              onChange={(e) => setSourceMode(e.target.value)}
              optionType="button"
              buttonStyle="solid"
              className="w-full flex flex-wrap gap-2 [&_.ant-radio-button-wrapper]:rounded-lg [&_.ant-radio-button-wrapper]:before:hidden"
            >
              <Radio.Button value="auto">Tự động thông minh</Radio.Button>
              <Radio.Button value="product">Chọn Sản phẩm</Radio.Button>
              <Radio.Button value="category">Chọn Danh mục</Radio.Button>
              <Radio.Button value="custom">Prompt &amp; Tài liệu riêng</Radio.Button>
            </Radio.Group>
          </Col>

          {sourceMode === 'product' && (
            <Col xs={24} lg={10}>
              <div className="text-xs font-semibold mb-1.5">Chọn Sản phẩm trong hệ thống</div>
              <Select
                showSearch
                optionFilterProp="label"
                className="w-full"
                placeholder="Chọn sản phẩm..."
                value={selectedProductId}
                onChange={setSelectedProductId}
                options={products.map((p) => ({
                  label: `${p.name} (/san-pham/${p.slug})`,
                  value: p.id,
                }))}
              />
            </Col>
          )}

          {sourceMode === 'category' && (
            <Col xs={24} lg={10}>
              <div className="text-xs font-semibold mb-1.5">Chọn Danh mục sản phẩm</div>
              <Select
                showSearch
                optionFilterProp="label"
                className="w-full"
                placeholder="Chọn danh mục..."
                value={selectedCategoryId}
                onChange={setSelectedCategoryId}
                options={categories.map((c) => ({
                  label: `${c.name} (/san-pham/danh-muc/${c.slug})`,
                  value: c.id,
                }))}
              />
            </Col>
          )}

          <Col xs={24} sm={12} md={6}>
            <div className="text-xs font-semibold mb-1.5">Chuyên mục lưu bài</div>
            <Select
              className="w-full"
              value={targetCategory}
              onChange={setTargetCategory}
              options={[
                { label: 'Cẩm nang chăn nuôi', value: 'cam-nang' },
                { label: 'Tin nội bộ', value: 'tin-noi-bo' },
                { label: 'Tin ngành thú y', value: 'tin-nganh' },
              ]}
            />
          </Col>

          <Col xs={12} md={4}>
            <div className="text-xs font-semibold mb-1.5">Số bài tạo</div>
            <InputNumber
              min={1}
              max={3}
              className="w-full"
              value={sourceMode === 'auto' ? genCount : 1}
              onChange={(v) => setGenCount(v || 1)}
              disabled={sourceMode !== 'auto'}
            />
          </Col>

          <Col xs={12} md={4}>
            <div className="text-xs font-semibold mb-1.5">Số từ mục tiêu</div>
            <InputNumber
              min={600}
              max={3000}
              step={100}
              className="w-full"
              value={wordCount}
              onChange={(v) => setWordCount(v || 1200)}
            />
          </Col>

          <Col xs={12} md={4}>
            <div className="text-xs font-semibold mb-1.5">Ngôn ngữ</div>
            <Select
              className="w-full"
              value={language}
              onChange={setLanguage}
              options={[
                { label: 'Tiếng Việt', value: 'vi' },
                { label: 'English', value: 'en' },
              ]}
            />
          </Col>

          <Col xs={24} md={6}>
            <div className="text-xs font-semibold mb-1.5">Trạng thái sau khi tạo</div>
            <div className="flex items-center gap-2 h-10">
              <Switch checked={saveAsDraft} onChange={setSaveAsDraft} />
              <span className="text-xs font-medium text-[#33414f]">
                {saveAsDraft ? 'Lưu ở Bản nháp (Khuyên dùng)' : 'Xuất bản trực tiếp'}
              </span>
            </div>
          </Col>

          <Col xs={24}>
            <Divider className="my-1" />
          </Col>

          {/* PROMPT & GOAL */}
          <Col xs={24}>
            <div className="text-xs font-semibold mb-1.5 text-[#0c2236]">
              Prompt / Mục tiêu &amp; Yêu cầu chi tiết cho AI
            </div>
            <Input.TextArea
              rows={3}
              value={extraPrompt}
              onChange={(e) => setExtraPrompt(e.target.value)}
              placeholder="Nhập mục tiêu bài viết, từ khóa mong muốn, đối tượng người đọc, góc tiếp cận, nhấn mạnh điểm bán hàng hoặc phác đồ thực tế... (VD: Viết bài hướng dẫn xử lý hô hấp phức hợp trên heo thịt mùa mưa, mục tiêu chuyển đổi đại lý & chủ trang trại, lồng ghép quy trình dùng thuốc thực tế)"
            />
          </Col>

          {/* IMAGE UPLOAD + CAPTIONS */}
          <Col xs={24} lg={12}>
            <div className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-4 h-full space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-[#0c2236] flex items-center gap-1.5">
                  <PictureOutlined className="text-[#0a4d8c]" /> Hình ảnh minh họa &amp; Ảnh đại diện
                </div>
                <span className="text-[11px] text-[#64748b]">Tối đa 8 ảnh (JPG/PNG/WEBP)</span>
              </div>
              <MultiImageUpload
                value={uploadedImages}
                onChange={handleImagesChange}
                label="Tải ảnh lên"
                maxCount={8}
              />
              {uploadedImages.length > 0 && (
                <div className="space-y-2 pt-1">
                  <div className="text-[11px] text-[#475569]">
                    Ghi chú ngữ cảnh từng ảnh (tùy chọn — giúp AI chèn đúng vị trí và viết thẻ ALT chuẩn SEO; ảnh #1 ưu tiên làm ảnh đại diện):
                  </div>
                  {uploadedImages.map((url, idx) => (
                    <div key={url} className="flex items-center gap-2">
                      <Tag color={idx === 0 ? 'blue' : 'default'} className="m-0 shrink-0">
                        {idx === 0 ? 'Ảnh #1 (Thumbnail)' : `Ảnh #${idx + 1}`}
                      </Tag>
                      <Input
                        size="small"
                        value={imageNotes[url] || ''}
                        onChange={(e) =>
                          setImageNotes((prev) => ({ ...prev, [url]: e.target.value }))
                        }
                        placeholder="VD: Bao bì sản phẩm / Chuồng trại thực tế / Bảng liều dùng..."
                      />
                    </div>
                  ))}
                </div>
              )}
              {uploadedImages.length === 0 && (
                <div className="text-[11px] text-[#64748b]">
                  AI sẽ tự chèn các ảnh bạn tải lên vào đúng ngữ cảnh trong bài viết với thẻ ALT tối ưu SEO.
                </div>
              )}
            </div>
          </Col>

          {/* DOCUMENTS & REFERENCE INFO */}
          <Col xs={24} lg={12}>
            <div className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-4 h-full space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="text-xs font-semibold text-[#0c2236] flex items-center gap-1.5">
                  <PaperClipOutlined className="text-[#0a4d8c]" /> Tài liệu &amp; Thông tin liên quan
                </div>
                <Upload
                  accept=".pdf,.docx,.txt,.md,.csv,.json,.html,.htm,.xml"
                  multiple
                  showUploadList={false}
                  customRequest={handleDocumentUpload}
                >
                  <Button size="small" icon={<UploadOutlined />} loading={uploadingDoc}>
                    Tải tài liệu (PDF, DOCX, TXT...)
                  </Button>
                </Upload>
              </div>

              {uploadedDocs.length > 0 && (
                <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                  {uploadedDocs.map((doc) => (
                    <div
                      key={doc.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#e2e8f0] bg-white px-2.5 py-1.5 text-xs"
                    >
                      <div className="min-w-0 flex items-center gap-2">
                        <FileTextOutlined className="text-[#0a4d8c] shrink-0" />
                        <span className="font-medium text-[#0c2236] truncate">{doc.name}</span>
                        <Tag className="m-0 text-[10px] shrink-0">
                          {doc.charCount.toLocaleString('vi-VN')} ký tự
                        </Tag>
                      </div>
                      <Button
                        size="small"
                        type="text"
                        danger
                        icon={<DeleteOutlined />}
                        onClick={() =>
                          setUploadedDocs((prev) => prev.filter((d) => d.id !== doc.id))
                        }
                      />
                    </div>
                  ))}
                </div>
              )}

              <Input.TextArea
                rows={uploadedDocs.length > 0 ? 4 : 6}
                value={referenceInfo}
                onChange={(e) => setReferenceInfo(e.target.value)}
                placeholder="Dán trực tiếp tài liệu tham khảo, thông số kỹ thuật, kết quả thử nghiệm thực tế, ghi chú bác sĩ thú y, hoặc các thông tin liên quan cần thiết để AI phân tích và tổng hợp..."
              />
            </div>
          </Col>

          <Col xs={24} className="flex justify-end">
            <Button
              type="primary"
              size="large"
              icon={<RobotOutlined />}
              loading={generatingNow}
              onClick={handleGenerateNow}
            >
              Phân tích dữ liệu &amp; Tạo bài viết chuẩn SEO
            </Button>
          </Col>
        </Row>
      </Card>

      {/* SECTION 2: SCHEDULES */}
      <Card
        title={
          <span className="flex items-center gap-2 text-[#0a4d8c] font-semibold">
            <ScheduleOutlined /> 2. Lịch tự động tạo bài viết (Lưu ở Bản nháp)
          </span>
        }
        extra={
          <Button type="primary" ghost icon={<PlusOutlined />} onClick={() => openScheduleModal()}>
            Thêm lịch tự động
          </Button>
        }
        className="rounded-2xl border-[#eef1f5]"
      >
        <Table
          size="small"
          loading={loading}
          rowKey="id"
          dataSource={schedules}
          pagination={false}
          className="admin-table"
          columns={[
            {
              title: 'Tên lịch',
              key: 'name',
              render: (_: any, r: SeoAutoScheduleDTO) => (
                <div>
                  <div className="font-semibold text-[#0c2236]">{r.name}</div>
                  <div className="text-xs text-[#64748b]">
                    Nguồn: <strong>{r.sourceType === 'products' ? 'Sản phẩm' : r.sourceType === 'categories' ? 'Danh mục' : 'Kết hợp'}</strong> ·{' '}
                    {r.articlesPerRun} bài/lượt · {r.saveAsDraft ? <Tag color="gold" className="m-0 text-[10px]">Bản nháp</Tag> : <Tag color="green" className="m-0 text-[10px]">Xuất bản</Tag>}
                  </div>
                </div>
              ),
            },
            {
              title: 'Tần suất',
              key: 'freq',
              render: (_: any, r: SeoAutoScheduleDTO) => (
                <div className="text-xs">
                  <Tag color="blue">{freqLabel[r.frequency] || r.frequency}</Tag>
                  <div className="text-[#64748b] mt-1">
                    {r.frequency === 'custom_hours' ? `Mỗi ${r.intervalHours} giờ` : r.frequency === 'hourly' ? 'Mỗi 60 phút' : `Lúc ${r.runTime} (GMT+7)`}
                  </div>
                </div>
              ),
            },
            {
              title: 'Lịch chạy',
              key: 'timing',
              render: (_: any, r: SeoAutoScheduleDTO) => (
                <div className="text-xs space-y-0.5">
                  <div>
                    <ClockCircleOutlined className="mr-1 text-[#0a4d8c]" />
                    Kế tiếp: <strong>{r.nextRunAt ? dayjs(r.nextRunAt).format('DD/MM HH:mm') : 'Chờ chạy'}</strong>
                  </div>
                  <div className="text-[#94a3b8]">
                    Gần nhất: {r.lastRunAt ? dayjs(r.lastRunAt).format('DD/MM HH:mm') : 'Chưa chạy'} ({r.totalGenerated} bài)
                  </div>
                </div>
              ),
            },
            {
              title: 'Trạng thái',
              key: 'status',
              render: (_: any, r: SeoAutoScheduleDTO) => (
                <Space direction="vertical" size={2}>
                  <Switch
                    size="small"
                    checked={r.isActive}
                    onChange={(checked) => handleToggleSchedule(r, checked)}
                  />
                  {r.lastStatus === 'success' && <Tag color="green" className="text-[10px] m-0">Thành công</Tag>}
                  {r.lastStatus === 'error' && (
                    <Tooltip title={r.lastMessage}>
                      <Tag color="red" className="text-[10px] m-0">Lỗi lần trước</Tag>
                    </Tooltip>
                  )}
                </Space>
              ),
            },
            {
              title: 'Thao tác',
              align: 'right' as const,
              render: (_: any, r: SeoAutoScheduleDTO) => (
                <Space size="small">
                  <Tooltip title="Chạy lịch này ngay lập tức">
                    <Button
                      size="small"
                      type="primary"
                      ghost
                      icon={<PlayCircleOutlined />}
                      onClick={() => handleRunScheduleNow(r)}
                    >
                      Chạy ngay
                    </Button>
                  </Tooltip>
                  <Button size="small" icon={<EditOutlined />} onClick={() => openScheduleModal(r)} />
                  <Button
                    size="small"
                    danger
                    icon={<DeleteOutlined />}
                    onClick={() => {
                      modal.confirm({
                        title: 'Xóa lịch tự động?',
                        content: `Xác nhận xóa lịch "${r.name}"?`,
                        okType: 'danger',
                        okText: 'Xóa',
                        cancelText: 'Hủy',
                        onOk: async () => {
                          setGlobalLoading(true);
                          try {
                            const res = await adminFetch('/api/admin/seo/auto-articles', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ action: 'delete_schedule', id: r.id }),
                            });
                            if (!res.ok) throw new Error('Không thể xóa lịch');
                            message.success('Đã xóa lịch');
                            await loadData();
                          } finally {
                            setGlobalLoading(false);
                          }
                        },
                      });
                    }}
                  />
                </Space>
              ),
            },
          ]}
        />
      </Card>

      {/* SECTION 3: RECENT AUTO-GENERATED DRAFTS */}
      <Card
        title={
          <span className="flex items-center gap-2 text-[#0a4d8c] font-semibold">
            <FileTextOutlined /> 3. Bản nháp được tạo tự động gần đây (Chờ duyệt &amp; Xuất bản)
          </span>
        }
        className="rounded-2xl border-[#eef1f5]"
      >
        <Table
          size="small"
          loading={loading}
          rowKey="id"
          dataSource={recentDrafts}
          pagination={{ pageSize: 8 }}
          className="admin-table"
          columns={[
            {
              title: 'Bài viết',
              key: 'title',
              render: (_: any, r: any) => (
                <div>
                  <div className="font-semibold text-[#0c2236] line-clamp-1">{r.title}</div>
                  <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                    <code className="text-[11px] text-[#0a4d8c]">/bai-viet/{r.slug}</code>
                    {r.seoData?.sourceLabel && (
                      <Tag color="purple" className="text-[10px] m-0">{r.seoData.sourceLabel}</Tag>
                    )}
                  </div>
                </div>
              ),
            },
            {
              title: 'Trạng thái',
              dataIndex: 'isDraft',
              render: (d: boolean) => (d ? <Tag color="gold">Bản nháp</Tag> : <Tag color="green" icon={<CheckCircleOutlined />}>Đã xuất bản</Tag>),
            },
            {
              title: 'Điểm SEO',
              dataIndex: 'seoScore',
              render: (s: number) => <SeoScoreBadge score={s} />,
            },
            {
              title: 'Ngày tạo',
              dataIndex: 'createdAt',
              render: (v: string) => <span className="text-xs text-[#64748b]">{dayjs(v).format('DD/MM/YYYY HH:mm')}</span>,
            },
            {
              title: 'Thao tác',
              align: 'right' as const,
              render: (_: any, r: any) => (
                <Button
                  size="small"
                  type="primary"
                  ghost
                  icon={<EditOutlined />}
                  onClick={() => router.push(`/admin/seo/articles?edit=${r.id}`)}
                >
                  Kiểm tra &amp; Xuất bản
                </Button>
              ),
            },
          ]}
        />
      </Card>

      {/* CREATE / EDIT SCHEDULE MODAL */}
      <Modal
        title={editingSchedule ? 'Chỉnh sửa lịch tự động' : 'Tạo lịch tự động tạo bài viết SEO'}
        open={scheduleModalOpen}
        onOk={handleSaveSchedule}
        onCancel={() => setScheduleModalOpen(false)}
        width={680}
        okText={editingSchedule ? 'Cập nhật lịch' : 'Lưu lịch tự động'}
        cancelText="Hủy"
      >
        <Form form={scheduleForm} layout="vertical" className="mt-4">
          <Form.Item
            name="name"
            label="Tên lịch tự động"
            rules={[{ required: true, message: 'Vui lòng nhập tên lịch' }]}
          >
            <Input placeholder="VD: Tạo bài Cẩm nang từ sản phẩm mỗi sáng" />
          </Form.Item>

          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item name="sourceType" label="Nguồn dữ liệu hệ thống">
                <Select
                  options={[
                    { label: 'Sản phẩm (ưu tiên SP chưa có bài)', value: 'products' },
                    { label: 'Danh mục sản phẩm', value: 'categories' },
                    { label: 'Kết hợp Sản phẩm & Danh mục', value: 'mixed' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="targetCategory" label="Chuyên mục bài viết">
                <Select
                  options={[
                    { label: 'Cẩm nang chăn nuôi', value: 'cam-nang' },
                    { label: 'Tin nội bộ', value: 'tin-noi-bo' },
                    { label: 'Tin ngành thú y', value: 'tin-nganh' },
                  ]}
                />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            name="targetProductIds"
            label="Giới hạn sản phẩm cụ thể (để trống = tự động xoay vòng tất cả sản phẩm)"
          >
            <Select
              mode="multiple"
              allowClear
              placeholder="Chọn các sản phẩm (tùy chọn)..."
              options={products.map((p) => ({ label: p.name, value: p.id }))}
            />
          </Form.Item>

          <Row gutter={16}>
            <Col xs={12} md={8}>
              <Form.Item name="frequency" label="Tần suất chạy">
                <Select
                  options={[
                    { label: 'Hàng ngày', value: 'daily' },
                    { label: 'Hàng tuần', value: 'weekly' },
                    { label: 'Mỗi giờ', value: 'hourly' },
                    { label: 'Tùy chỉnh (giờ)', value: 'custom_hours' },
                  ]}
                />
              </Form.Item>
            </Col>
            {watchFrequency === 'custom_hours' ? (
              <Col xs={12} md={8}>
                <Form.Item name="intervalHours" label="Mỗi bao nhiêu giờ">
                  <InputNumber min={1} max={720} className="w-full" />
                </Form.Item>
              </Col>
            ) : (
              <Col xs={12} md={8}>
                <Form.Item name="runTime" label="Giờ chạy (HH:mm)">
                  <Input placeholder="08:00" disabled={watchFrequency === 'hourly'} />
                </Form.Item>
              </Col>
            )}
            <Col xs={24} md={8}>
              <Form.Item name="articlesPerRun" label="Số bài mỗi lượt (1–5)">
                <InputNumber min={1} max={5} className="w-full" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col xs={12} md={8}>
              <Form.Item name="wordCount" label="Độ dài (từ)">
                <InputNumber min={600} max={3000} step={100} className="w-full" />
              </Form.Item>
            </Col>
            <Col xs={12} md={8}>
              <Form.Item name="language" label="Ngôn ngữ">
                <Select
                  options={[
                    { label: 'Tiếng Việt', value: 'vi' },
                    { label: 'English', value: 'en' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item name="saveAsDraft" label="Lưu ở Bản nháp (Draft)" valuePropName="checked">
                <Switch checkedChildren="Bản nháp" unCheckedChildren="Xuất bản" />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item name="extraPrompt" label="Yêu cầu bổ sung cho AI">
            <Input.TextArea rows={2} placeholder="VD: Tập trung hướng dẫn phòng bệnh thực tế cho trang trại..." />
          </Form.Item>

          <Form.Item name="isActive" label="Kích hoạt lịch ngay" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
