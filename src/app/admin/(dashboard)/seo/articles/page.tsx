"use client";

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  Table, Button, Space, Tag, Input, Modal, Form, Switch, Select, DatePicker,
  Tabs, Row, Col, Card, Alert, App, Tooltip, Divider,
} from 'antd';
import {
  PlusOutlined, EditOutlined, DeleteOutlined, RobotOutlined, PictureOutlined,
  QuestionCircleOutlined, EyeOutlined, CheckCircleOutlined, SyncOutlined,
  SaveOutlined, SendOutlined, ArrowLeftOutlined,
} from '@ant-design/icons';
import { useRouter, useSearchParams } from 'next/navigation';
import dayjs from 'dayjs';
import AdminPageHeader from '@/components/admin/AdminPageHeader';
import AdminTableFilterBar from '@/components/admin/AdminTableFilterBar';
import SeoScoreBadge from '@/components/admin/seo/SeoScoreBadge';
import SeoChecklistPanel from '@/components/admin/seo/SeoChecklistPanel';
import SerpPreview from '@/components/admin/seo/SerpPreview';
import CKEditor from '@/components/admin/CKEditor';
import ImageUpload from '@/components/admin/ImageUpload';
import { adminFetch } from '@/lib/api';
import { useAdminLoading } from '@/lib/AdminLoadingContext';
import {
  analyzeArticleSeo,
  extractContentImages,
  extractFilename,
  isSeoFriendlyFilename,
  slugifyVietnamese,
  stripHtmlToText,
  updateContentImageAttributes,
} from '@/lib/seo-analyzer';
import { generateArticleFromTitleApi } from '@/lib/seo-ai-client';
import { ContentImageMeta, EntitySeoData, FaqItem } from '@/types/seo';

function SeoArticlesContent() {
  const { message, modal } = App.useApp();
  const { setLoading: setGlobalLoading } = useAdminLoading();
  const router = useRouter();
  const searchParams = useSearchParams();
  const editParam = searchParams.get('edit');
  const newParam = searchParams.get('new');

  const [articles, setArticles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchText, setSearchText] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string | undefined>();
  const [scoreFilter, setScoreFilter] = useState<string | undefined>();

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form] = Form.useForm();
  const [inlineImages, setInlineImages] = useState<ContentImageMeta[]>([]);

  const [aiBusy, setAiBusy] = useState(false);
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [autoGenFromTitle, setAutoGenFromTitle] = useState(true);
  const lastAutoGenTitleRef = React.useRef('');
  const [aiRewriteModal, setAiRewriteModal] = useState<{
    title: string;
    excerpt: string;
    content: string;
    changesSummary?: string[];
    isEnglish?: boolean;
  } | null>(null);
  const [aiAnalysisResult, setAiAnalysisResult] = useState<any>(null);

  const watchTitle = Form.useWatch('title', form) || '';
  const watchSlug = Form.useWatch('slug', form) || '';
  const watchExcerpt = Form.useWatch('excerpt', form) || '';
  const watchContent = Form.useWatch('content', form) || '';
  const watchThumbnail = Form.useWatch('thumbnail', form) || '';
  const watchMetaTitle = Form.useWatch(['seoData', 'metaTitle'], form) || '';
  const watchMetaDesc = Form.useWatch(['seoData', 'metaDescription'], form) || '';
  const watchFocusKw = Form.useWatch(['seoData', 'focusKeyword'], form) || '';
  const watchSecKwText = Form.useWatch('secondaryKeywordsText', form) || '';
  const watchThumbAlt = Form.useWatch(['seoData', 'thumbnailAlt'], form) || '';
  const watchThumbFile = Form.useWatch(['seoData', 'thumbnailFilename'], form) || '';
  const watchThumbDesc = Form.useWatch(['seoData', 'thumbnailDescription'], form) || '';
  const watchCanonical = Form.useWatch(['seoData', 'canonicalUrl'], form) || '';
  const watchOgTitle = Form.useWatch(['seoData', 'ogTitle'], form) || '';
  const watchOgDesc = Form.useWatch(['seoData', 'ogDescription'], form) || '';
  const watchOgImage = Form.useWatch(['seoData', 'ogImage'], form) || '';
  const watchFaqItems: FaqItem[] = Form.useWatch(['seoData', 'faqItems'], form) || [];

  const secondaryKeywordsList = useMemo(
    () =>
      String(watchSecKwText)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    [watchSecKwText]
  );

  const liveAnalysis = useMemo(
    () =>
      analyzeArticleSeo({
        title: watchTitle,
        slug: watchSlug,
        excerpt: watchExcerpt,
        content: watchContent,
        metaTitle: watchMetaTitle,
        metaDescription: watchMetaDesc,
        focusKeyword: watchFocusKw,
        secondaryKeywords: secondaryKeywordsList,
        thumbnail: watchThumbnail,
        thumbnailAlt: watchThumbAlt,
        thumbnailFilename: watchThumbFile,
        thumbnailDescription: watchThumbDesc,
        canonicalUrl: watchCanonical,
        faqItems: watchFaqItems,
      }),
    [
      watchTitle,
      watchSlug,
      watchExcerpt,
      watchContent,
      watchMetaTitle,
      watchMetaDesc,
      watchFocusKw,
      secondaryKeywordsList,
      watchThumbnail,
      watchThumbAlt,
      watchThumbFile,
      watchThumbDesc,
      watchCanonical,
      watchFaqItems,
    ]
  );

  useEffect(() => {
    setInlineImages(extractContentImages(watchContent));
  }, [watchContent]);

  const fetchArticles = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch('/api/admin/seo/entities?type=articles');
      if (!res.ok) throw new Error('Không thể tải danh sách bài viết');
      const data = await res.json();
      setArticles(Array.isArray(data) ? data : []);
    } catch (e: any) {
      message.error(e.message || 'Lỗi tải dữ liệu');
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    fetchArticles();
  }, [fetchArticles]);

  const openEditorForNew = useCallback(() => {
    setEditingId(null);
    setAiAnalysisResult(null);
    setSlugManuallyEdited(false);
    lastAutoGenTitleRef.current = '';
    form.resetFields();
    form.setFieldsValue({
      category: 'cam-nang',
      publishDate: dayjs(),
      featured: false,
      isDraft: true,
      seoData: {
        schemaType: 'NewsArticle',
        noIndex: false,
        faqItems: [],
      },
      secondaryKeywordsText: '',
    });
    setEditorOpen(true);
  }, [form]);

  const openEditorForEdit = useCallback(
    async (id: string) => {
      setGlobalLoading(true);
      setAiAnalysisResult(null);
      setSlugManuallyEdited(true);
      lastAutoGenTitleRef.current = '';
      try {
        const res = await adminFetch(`/api/admin/seo/entities?type=article&id=${id}`);
        if (!res.ok) throw new Error('Không thể tải chi tiết bài viết');
        const full = await res.json();
        const seo = (full.seoData as EntitySeoData) || {};
        setEditingId(String(full.id));
        form.setFieldsValue({
          ...full,
          publishDate: full.publishDate ? dayjs(full.publishDate, 'DD/MM/YYYY') : dayjs(),
          secondaryKeywordsText: (seo.secondaryKeywords || []).join(', '),
          seoData: {
            ...seo,
            schemaType: seo.schemaType || 'NewsArticle',
            thumbnailFilename: seo.thumbnailFilename || extractFilename(full.thumbnail || ''),
            faqItems: Array.isArray(seo.faqItems) ? seo.faqItems : [],
          },
        });
        setEditorOpen(true);
      } catch (e: any) {
        message.error(e.message || 'Lỗi tải bài viết');
      } finally {
        setGlobalLoading(false);
      }
    },
    [form, message, setGlobalLoading]
  );

  useEffect(() => {
    if (editParam) {
      openEditorForEdit(editParam);
    } else if (newParam === '1') {
      openEditorForNew();
    }
  }, [editParam, newParam, openEditorForEdit, openEditorForNew]);

  const closeEditor = () => {
    setEditorOpen(false);
    if (editParam || newParam) {
      router.replace('/admin/seo/articles');
    }
  };

  const handleSave = async (asDraft: boolean) => {
    try {
      const values = await form.validateFields();
      const finalSlug = values.slug?.trim() || slugifyVietnamese(values.title || '');
      if (!finalSlug) {
        message.error('Vui lòng nhập tiêu đề hoặc URL Slug');
        return;
      }

      const seoData: EntitySeoData = {
        ...(values.seoData || {}),
        secondaryKeywords: String(values.secondaryKeywordsText || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        lastAuditedAt: new Date().toISOString(),
      };

      const finalAnalysis = analyzeArticleSeo({
        title: values.title,
        slug: finalSlug,
        excerpt: values.excerpt,
        content: values.content,
        metaTitle: seoData.metaTitle,
        metaDescription: seoData.metaDescription,
        focusKeyword: seoData.focusKeyword,
        secondaryKeywords: seoData.secondaryKeywords,
        thumbnail: values.thumbnail,
        thumbnailAlt: seoData.thumbnailAlt,
        thumbnailFilename: seoData.thumbnailFilename,
        thumbnailDescription: seoData.thumbnailDescription,
        canonicalUrl: seoData.canonicalUrl,
        faqItems: seoData.faqItems,
      });

      if (!asDraft && finalAnalysis.score < 50) {
        const confirmed = await new Promise<boolean>((resolve) => {
          modal.confirm({
            title: `Điểm SEO hiện tại thấp (${finalAnalysis.score}/100)`,
            content: 'Bài viết chưa tối ưu nhiều tiêu chí SEO. Bạn vẫn muốn xuất bản ngay hay lưu nháp để tối ưu tiếp?',
            okText: 'Vẫn xuất bản',
            cancelText: 'Quay lại tối ưu',
            onOk: () => resolve(true),
            onCancel: () => resolve(false),
          });
        });
        if (!confirmed) return;
      }

      setGlobalLoading(true);
      const payload = {
        category: values.category,
        publishDate: values.publishDate ? values.publishDate.format('DD/MM/YYYY') : dayjs().format('DD/MM/YYYY'),
        featured: Boolean(values.featured),
        thumbnail: values.thumbnail || '',
        title: values.title,
        titleEn: values.titleEn || null,
        slug: finalSlug,
        excerpt: values.excerpt || '',
        excerptEn: values.excerptEn || null,
        content: values.content || '',
        contentEn: values.contentEn || null,
        isDraft: asDraft,
        seoData,
        seoScore: finalAnalysis.score,
      };

      const res = await adminFetch('/api/data/articles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: editingId ? 'update' : 'create',
          id: editingId,
          data: payload,
        }),
      });
      const resData = await res.json();
      if (!res.ok) throw new Error(resData.details || resData.error || 'Lỗi lưu bài viết');

      message.success(asDraft ? 'Đã lưu bản nháp SEO!' : 'Đã xuất bản bài viết chuẩn SEO!');
      closeEditor();
      await fetchArticles();
    } catch (e: any) {
      if (e?.errorFields) return;
      message.error(e.message || 'Lỗi lưu bài viết');
    } finally {
      setGlobalLoading(false);
    }
  };

  const handleRenameThumbnail = async () => {
    const currentUrl = form.getFieldValue('thumbnail');
    const desiredName = form.getFieldValue(['seoData', 'thumbnailFilename']) || watchTitle;
    if (!currentUrl) return message.warning('Chưa có ảnh đại diện');
    if (!currentUrl.startsWith('/uploads/')) {
      return message.info('Ảnh này không nằm trong /uploads/ nên chỉ cập nhật được tên gợi ý.');
    }
    setGlobalLoading(true);
    try {
      const res = await adminFetch('/api/admin/seo/rename-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentUrl, desiredName }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      form.setFieldValue('thumbnail', data.url);
      form.setFieldValue(['seoData', 'thumbnailFilename'], data.filename);
      message.success(`Đã đổi tên file ảnh thành ${data.filename}`);
    } catch (e: any) {
      message.error(e.message || 'Không thể đổi tên file');
    } finally {
      setGlobalLoading(false);
    }
  };

  const handleApplyInlineImagesSeo = () => {
    const updatedHtml = updateContentImageAttributes(
      watchContent,
      inlineImages.map((img) => ({
        src: img.src,
        alt: img.alt,
        title: img.title,
      }))
    );
    form.setFieldValue('content', updatedHtml);
    message.success('Đã cập nhật ALT & mô tả cho hình ảnh trong nội dung bài viết!');
  };

  const handleAiSuggestMeta = async () => {
    setAiBusy(true);
    try {
      const res = await adminFetch('/api/admin/seo/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'suggest_meta',
          entityType: 'article',
          title: watchTitle,
          content: watchContent || watchExcerpt,
          focusKeyword: watchFocusKw,
        }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error);
      const d = payload.data;

      const currentSeo = form.getFieldValue('seoData') || {};
      form.setFieldsValue({
        secondaryKeywordsText: (d.secondaryKeywords || []).join(', '),
        seoData: {
          ...currentSeo,
          focusKeyword: currentSeo.focusKeyword || d.focusKeywordSuggestion,
          keywords: [d.focusKeywordSuggestion, ...(d.secondaryKeywords || [])].filter(Boolean).join(', '),
          metaTitle: d.metaTitles?.[0] || currentSeo.metaTitle,
          metaDescription: d.metaDescriptions?.[0] || currentSeo.metaDescription,
          ogTitle: d.metaTitles?.[0] || currentSeo.ogTitle,
          ogDescription: d.metaDescriptions?.[0] || currentSeo.ogDescription,
          thumbnailAlt: d.imageSeo?.alt || currentSeo.thumbnailAlt,
          thumbnailFilename: d.imageSeo?.filename || currentSeo.thumbnailFilename,
          thumbnailDescription: d.imageSeo?.description || currentSeo.thumbnailDescription,
          faqItems: Array.isArray(d.faqItems) && d.faqItems.length ? d.faqItems : currentSeo.faqItems,
        },
      });
      message.success('Gemini AI đã điền đề xuất Meta, Từ khóa, ALT & FAQ. Hãy rà soát trước khi lưu!');
    } catch (e: any) {
      message.error(e.message || 'Lỗi gọi Gemini AI');
    } finally {
      setAiBusy(false);
    }
  };

  const handleAiGenerateFromTitle = async (
    titleOverride?: string,
    opts?: { silent?: boolean; forceOverwrite?: boolean }
  ) => {
    const targetTitle = (titleOverride ?? form.getFieldValue('title') ?? '').trim();
    if (!targetTitle) {
      if (!opts?.silent) message.warning('Vui lòng nhập tiêu đề bài viết trước');
      return;
    }

    lastAutoGenTitleRef.current = targetTitle;
    setAiBusy(true);
    if (!opts?.silent) {
      message.loading({ content: 'AI đang viết nội dung chi tiết & tối ưu SEO từ tiêu đề...', key: 'ai_gen_title', duration: 0 });
    }
    try {
      const currentSeo = form.getFieldValue('seoData') || {};
      const draft = await generateArticleFromTitleApi({
        title: targetTitle,
        category: form.getFieldValue('category') || 'cam-nang',
        focusKeyword: currentSeo.focusKeyword || '',
        secondaryKeywords: form.getFieldValue('secondaryKeywordsText') || '',
        wordCount: 1200,
        language: 'vi',
      });

      const currentExcerpt = String(form.getFieldValue('excerpt') || '').trim();
      const currentContent = stripHtmlToText(String(form.getFieldValue('content') || ''));
      const currentSlug = String(form.getFieldValue('slug') || '').trim();

      form.setFieldsValue({
        slug: !slugManuallyEdited || !currentSlug ? draft.slug : currentSlug,
        excerpt: opts?.forceOverwrite || !currentExcerpt ? draft.excerpt : currentExcerpt,
        content: opts?.forceOverwrite || !currentContent ? draft.content : form.getFieldValue('content'),
        secondaryKeywordsText:
          form.getFieldValue('secondaryKeywordsText') || draft.secondaryKeywords.join(', '),
        seoData: {
          ...currentSeo,
          focusKeyword: currentSeo.focusKeyword || draft.focusKeyword,
          keywords:
            currentSeo.keywords ||
            [draft.focusKeyword, ...draft.secondaryKeywords].filter(Boolean).join(', '),
          metaTitle: currentSeo.metaTitle || draft.metaTitle,
          metaDescription: currentSeo.metaDescription || draft.metaDescription,
          ogTitle: currentSeo.ogTitle || draft.metaTitle,
          ogDescription: currentSeo.ogDescription || draft.metaDescription,
          thumbnailAlt: currentSeo.thumbnailAlt || draft.thumbnailAlt,
          thumbnailFilename: currentSeo.thumbnailFilename || draft.thumbnailFilename,
          thumbnailDescription: currentSeo.thumbnailDescription || draft.thumbnailDescription,
          faqItems:
            Array.isArray(currentSeo.faqItems) && currentSeo.faqItems.length > 0
              ? currentSeo.faqItems
              : draft.faqItems,
        },
      });

      message.success({
        content: 'AI đã tự tạo xong Nội dung chi tiết, Mô tả ngắn & Meta SEO từ tiêu đề!',
        key: 'ai_gen_title',
      });
    } catch (e: any) {
      if (opts?.silent) {
        message.info({ content: e?.message || 'Không thể tự tạo nội dung AI', key: 'ai_gen_title' });
      } else {
        message.error({ content: e?.message || 'Lỗi tạo nội dung từ tiêu đề bằng AI', key: 'ai_gen_title' });
      }
    } finally {
      setAiBusy(false);
    }
  };

  const handleAiRewrite = async (mode: 'rewrite' | 'expand' | 'optimize' | 'translate_en') => {
    const currentText = stripHtmlToText(watchContent);
    if (!currentText && mode !== 'translate_en') {
      if (!watchTitle.trim()) {
        message.warning('Vui lòng nhập tiêu đề hoặc nội dung bài viết trước');
        return;
      }
      await handleAiGenerateFromTitle(watchTitle, { forceOverwrite: true });
      return;
    }

    setAiBusy(true);
    try {
      const res = await adminFetch('/api/admin/seo/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'rewrite_article',
          mode,
          title: watchTitle,
          excerpt: watchExcerpt,
          content: watchContent,
          focusKeyword: watchFocusKw,
          secondaryKeywords: secondaryKeywordsList,
        }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error);
      setAiRewriteModal({
        ...payload.data,
        isEnglish: mode === 'translate_en',
      });
    } catch (e: any) {
      message.error(e.message || 'Lỗi xử lý nội dung bằng AI');
    } finally {
      setAiBusy(false);
    }
  };

  const handleAiDeepAnalyze = async () => {
    setAiBusy(true);
    try {
      const res = await adminFetch('/api/admin/seo/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'analyze_content',
          title: watchTitle,
          metaTitle: watchMetaTitle,
          metaDescription: watchMetaDesc,
          focusKeyword: watchFocusKw,
          content: watchContent,
        }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error);
      setAiAnalysisResult(payload.data);
      message.success('Đã hoàn tất phân tích SEO chuyên sâu bằng Gemini AI');
    } catch (e: any) {
      message.error(e.message || 'Lỗi phân tích AI');
    } finally {
      setAiBusy(false);
    }
  };

  const filteredArticles = useMemo(() => {
    return articles.filter((a) => {
      const qOk =
        !searchText ||
        a.title.toLowerCase().includes(searchText.toLowerCase()) ||
        a.slug.toLowerCase().includes(searchText.toLowerCase());
      const catOk = !categoryFilter || a.category === categoryFilter;
      const score = a.seoScore ?? 0;
      const scoreOk =
        !scoreFilter ||
        (scoreFilter === 'good' && score >= 80) ||
        (scoreFilter === 'fair' && score >= 50 && score < 80) ||
        (scoreFilter === 'poor' && score < 50);
      return qOk && catOk && scoreOk;
    });
  }, [articles, searchText, categoryFilter, scoreFilter]);

  if (editorOpen) {
    return (
      <div className="space-y-5 pb-10">
        <div className="bg-white rounded-2xl border border-[#eef1f5] px-6 py-4 flex items-center justify-between gap-4 flex-wrap sticky top-16 z-10 shadow-sm">
          <div className="flex items-center gap-3">
            <Button icon={<ArrowLeftOutlined />} onClick={closeEditor}>
              Danh sách
            </Button>
            <div>
              <h1 className="font-display text-lg font-semibold text-[#0c2236] m-0">
                {editingId ? 'Tối ưu Bài viết SEO' : 'Soạn thảo Bài viết chuẩn SEO mới'}
              </h1>
              <div className="text-xs text-[#64748b]">
                Điểm SEO hiện tại: <strong>{liveAnalysis.score}/100</strong> · {liveAnalysis.wordCount} từ
              </div>
            </div>
          </div>
          <Space wrap>
            <Button
              icon={<RobotOutlined />}
              loading={aiBusy}
              onClick={handleAiSuggestMeta}
            >
              AI Gợi ý Meta &amp; FAQ
            </Button>
            <Button icon={<SaveOutlined />} onClick={() => handleSave(true)}>
              Lưu bản nháp
            </Button>
            <Button type="primary" icon={<SendOutlined />} onClick={() => handleSave(false)}>
              Lưu &amp; Xuất bản
            </Button>
          </Space>
        </div>

        <Form form={form} layout="vertical">
          <Row gutter={[20, 20]} align="top">
            <Col xs={24} xl={15}>
              <Card className="rounded-2xl border-[#eef1f5]">
                <Row gutter={16}>
                  <Col xs={24} md={10}>
                    <Form.Item name="category" label="Chuyên mục" rules={[{ required: true }]}>
                      <Select
                        options={[
                          { label: 'Cẩm nang chăn nuôi', value: 'cam-nang' },
                          { label: 'Tin nội bộ', value: 'tin-noi-bo' },
                          { label: 'Tin ngành thú y', value: 'tin-nganh' },
                        ]}
                      />
                    </Form.Item>
                  </Col>
                  <Col xs={14} md={8}>
                    <Form.Item name="publishDate" label="Ngày đăng">
                      <DatePicker format="DD/MM/YYYY" className="w-full" />
                    </Form.Item>
                  </Col>
                  <Col xs={10} md={6}>
                    <Form.Item name="featured" label="Nổi bật" valuePropName="checked">
                      <Switch checkedChildren="ON" unCheckedChildren="OFF" />
                    </Form.Item>
                  </Col>
                </Row>

                <Tabs
                  items={[
                    {
                      key: 'content-vi',
                      label: '1. Nội dung (Tiếng Việt)',
                      forceRender: true,
                      children: (
                        <div className="space-y-2">
                          <Form.Item
                            name="title"
                            label={
                              <div className="flex items-center justify-between gap-2 w-full flex-wrap">
                                <span>Tiêu đề bài viết (H1)</span>
                                <Space size={8}>
                                  {!editingId && (
                                    <span className="inline-flex items-center gap-1.5 text-[11px] font-normal text-[#64748b]">
                                      <Switch
                                        size="small"
                                        checked={autoGenFromTitle}
                                        onChange={setAutoGenFromTitle}
                                      />
                                      Tự viết nội dung AI khi nhập xong tiêu đề
                                    </span>
                                  )}
                                  <Button
                                    size="small"
                                    type="primary"
                                    ghost
                                    icon={<RobotOutlined />}
                                    loading={aiBusy}
                                    onClick={() =>
                                      handleAiGenerateFromTitle(undefined, { forceOverwrite: true })
                                    }
                                  >
                                    AI viết bài từ tiêu đề
                                  </Button>
                                </Space>
                              </div>
                            }
                            rules={[{ required: true, message: 'Vui lòng nhập tiêu đề bài viết' }]}
                          >
                            <Input
                              placeholder="Nhập tiêu đề thu hút & chứa từ khóa chính..."
                              className="font-semibold"
                              onChange={(e) => {
                                if (!editingId && !slugManuallyEdited) {
                                  form.setFieldValue('slug', slugifyVietnamese(e.target.value));
                                }
                              }}
                              onBlur={(e) => {
                                const val = e.target.value.trim();
                                const related = e.relatedTarget as HTMLElement | null;
                                if (related?.closest('button[type="button"], .ant-btn')) {
                                  return;
                                }
                                if (
                                  !editingId &&
                                  autoGenFromTitle &&
                                  !aiBusy &&
                                  val.length >= 8 &&
                                  !stripHtmlToText(form.getFieldValue('content') || '') &&
                                  lastAutoGenTitleRef.current !== val
                                ) {
                                  handleAiGenerateFromTitle(val, { silent: true });
                                }
                              }}
                            />
                          </Form.Item>

                          <Form.Item
                            name="slug"
                            label="URL Slug chuẩn SEO"
                            rules={[{ required: true, message: 'Vui lòng nhập URL Slug' }]}
                          >
                            <Input
                              addonBefore="/bai-viet/"
                              onChange={() => setSlugManuallyEdited(true)}
                              addonAfter={
                                <span
                                  className="cursor-pointer text-xs text-[#0a4d8c] font-semibold"
                                  onClick={() => {
                                    setSlugManuallyEdited(false);
                                    form.setFieldValue('slug', slugifyVietnamese(watchTitle));
                                  }}
                                >
                                  Tạo từ tiêu đề
                                </span>
                              }
                            />
                          </Form.Item>

                          <Form.Item name="excerpt" label="Đoạn trích dẫn ngắn (Excerpt)">
                            <Input.TextArea rows={3} placeholder="Tóm tắt ngắn gọn nội dung chính của bài viết..." />
                          </Form.Item>

                          <Form.Item
                            name="content"
                            label={
                              <div className="flex items-center justify-between gap-2 w-full">
                                <span>Nội dung chi tiết (H2, H3, HTML chuẩn SEO)</span>
                                {aiBusy && (
                                  <span className="text-xs text-[#0a4d8c] font-medium">
                                    AI đang tạo nội dung chi tiết...
                                  </span>
                                )}
                              </div>
                            }
                          >
                            <CKEditor placeholder="Nhập tiêu đề ở trên để AI tự viết hoặc bắt đầu soạn bài chuẩn SEO..." />
                          </Form.Item>
                        </div>
                      ),
                    },
                    {
                      key: 'seo-meta',
                      label: '2. Từ khóa, Meta & Open Graph',
                      forceRender: true,
                      children: (
                        <div className="space-y-4">
                          <SerpPreview
                            title={watchMetaTitle || watchTitle}
                            description={watchMetaDesc || watchExcerpt}
                            url={watchCanonical || `https://binovet.com.vn/bai-viet/${watchSlug}`}
                            ogTitle={watchOgTitle || watchMetaTitle || watchTitle}
                            ogDescription={watchOgDesc || watchMetaDesc || watchExcerpt}
                            ogImage={watchOgImage || watchThumbnail}
                          />

                          <Row gutter={16}>
                            <Col xs={24} md={12}>
                              <Form.Item
                                name={['seoData', 'focusKeyword']}
                                label="Từ khóa chính (Focus Keyword)"
                              >
                                <Input placeholder="VD: phòng bệnh tụ huyết trùng trâu bò" />
                              </Form.Item>
                            </Col>
                            <Col xs={24} md={12}>
                              <Form.Item
                                name="secondaryKeywordsText"
                                label="Từ khóa phụ (cách nhau dấu phẩy)"
                              >
                                <Input placeholder="vắc xin tụ huyết trùng, triệu chứng tụ huyết trùng" />
                              </Form.Item>
                            </Col>
                          </Row>

                          <Form.Item
                            name={['seoData', 'metaTitle']}
                            label={`Meta Title (${watchMetaTitle.length}/65 ký tự)`}
                          >
                            <Input placeholder="Tiêu đề SEO hiển thị trên Google..." />
                          </Form.Item>

                          <Form.Item
                            name={['seoData', 'metaDescription']}
                            label={`Meta Description (${watchMetaDesc.length}/160 ký tự)`}
                          >
                            <Input.TextArea rows={3} placeholder="Mô tả SEO chuẩn 120–160 ký tự..." />
                          </Form.Item>

                          <Row gutter={16}>
                            <Col xs={24} md={12}>
                              <Form.Item name={['seoData', 'keywords']} label="Meta Keywords">
                                <Input placeholder="từ khóa 1, từ khóa 2..." />
                              </Form.Item>
                            </Col>
                            <Col xs={24} md={12}>
                              <Form.Item name={['seoData', 'canonicalUrl']} label="Canonical URL (tùy chọn)">
                                <Input placeholder="https://binovet.com.vn/bai-viet/..." />
                              </Form.Item>
                            </Col>
                          </Row>

                          <Divider>Open Graph &amp; Schema</Divider>
                          <Row gutter={16}>
                            <Col xs={24} md={14}>
                              <Form.Item name={['seoData', 'ogTitle']} label="Open Graph Title">
                                <Input />
                              </Form.Item>
                              <Form.Item name={['seoData', 'ogDescription']} label="Open Graph Description">
                                <Input.TextArea rows={2} />
                              </Form.Item>
                            </Col>
                            <Col xs={24} md={10}>
                              <Form.Item name={['seoData', 'ogImage']} label="Ảnh Open Graph (nếu khác thumbnail)">
                                <ImageUpload label="Tải ảnh OG" aspectRatio="16/9" />
                              </Form.Item>
                            </Col>
                          </Row>
                          <Row gutter={16}>
                            <Col xs={24} md={12}>
                              <Form.Item name={['seoData', 'schemaType']} label="Loại Schema Markup">
                                <Select
                                  options={[
                                    { label: 'NewsArticle', value: 'NewsArticle' },
                                    { label: 'Article', value: 'Article' },
                                    { label: 'BlogPosting', value: 'BlogPosting' },
                                    { label: 'HowTo (Hướng dẫn kỹ thuật)', value: 'HowTo' },
                                  ]}
                                />
                              </Form.Item>
                            </Col>
                            <Col xs={24} md={12}>
                              <Form.Item name={['seoData', 'noIndex']} label="Chặn lập chỉ mục (NoIndex)" valuePropName="checked">
                                <Switch checkedChildren="NoIndex" unCheckedChildren="Index" />
                              </Form.Item>
                            </Col>
                          </Row>
                        </div>
                      ),
                    },
                    {
                      key: 'image-seo',
                      label: (
                        <span>
                          <PictureOutlined /> 3. Tối ưu Hình ảnh ({inlineImages.length + (watchThumbnail ? 1 : 0)})
                        </span>
                      ),
                      forceRender: true,
                      children: (
                        <div className="space-y-6">
                          <Card size="small" title="Ảnh đại diện (Thumbnail)" className="bg-[#fbfcfe] rounded-xl">
                            <Row gutter={16}>
                              <Col xs={24} md={9}>
                                <Form.Item name="thumbnail" label="File ảnh đại diện">
                                  <ImageUpload label="Tải ảnh đại diện" aspectRatio="16/9" />
                                </Form.Item>
                              </Col>
                              <Col xs={24} md={15}>
                                <Form.Item
                                  name={['seoData', 'thumbnailAlt']}
                                  label="Thẻ ALT ảnh đại diện (Quan trọng)"
                                >
                                  <Input placeholder="Mô tả nội dung ảnh chứa từ khóa chính..." />
                                </Form.Item>
                                <Form.Item
                                  name={['seoData', 'thumbnailFilename']}
                                  label={
                                    <span className="flex items-center gap-2">
                                      Tên file ảnh chuẩn SEO
                                      {isSeoFriendlyFilename(watchThumbFile || watchThumbnail) ? (
                                        <Tag color="green" className="text-[10px]">Chuẩn SEO</Tag>
                                      ) : (
                                        <Tag color="orange" className="text-[10px]">Nên đặt tên không dấu</Tag>
                                      )}
                                    </span>
                                  }
                                >
                                  <Input
                                    placeholder="phong-tri-benh-tu-huyet-trung.webp"
                                    addonAfter={
                                      <span
                                        className="cursor-pointer text-xs text-[#0a4d8c] font-semibold"
                                        onClick={handleRenameThumbnail}
                                      >
                                        Đổi tên file
                                      </span>
                                    }
                                  />
                                </Form.Item>
                                <Form.Item name={['seoData', 'thumbnailDescription']} label="Mô tả chi tiết ảnh (Caption)">
                                  <Input.TextArea rows={2} placeholder="Mô tả ngữ cảnh bức ảnh..." />
                                </Form.Item>
                              </Col>
                            </Row>
                          </Card>

                          <Card
                            size="small"
                            title={`Hình ảnh bên trong nội dung bài viết (${inlineImages.length})`}
                            extra={
                              inlineImages.length > 0 && (
                                <Button size="small" type="primary" ghost onClick={handleApplyInlineImagesSeo}>
                                  Áp dụng ALT vào bài viết
                                </Button>
                              )
                            }
                            className="bg-[#fbfcfe] rounded-xl"
                          >
                            {inlineImages.length === 0 ? (
                              <div className="text-xs text-[#94a3b8]">
                                Chưa có thẻ &lt;img&gt; nào trong nội dung CKEditor.
                              </div>
                            ) : (
                              <div className="space-y-3">
                                {inlineImages.map((img, idx) => (
                                  <div key={`${img.src}-${idx}`} className="p-3 bg-white rounded-xl border border-[#eef1f5] flex gap-3 items-start">
                                    <img src={img.src} alt={img.alt} className="w-16 h-16 rounded-lg object-cover border shrink-0" />
                                    <div className="flex-1 space-y-2">
                                      <div className="flex items-center gap-2 flex-wrap">
                                        <code className="text-[11px] text-[#0a4d8c]">{img.filename}</code>
                                        <Tag color={img.hasAlt ? 'green' : 'red'} className="text-[10px]">
                                          {img.hasAlt ? 'Có ALT' : 'Thiếu ALT'}
                                        </Tag>
                                        <Tag color={img.isSeoFilename ? 'green' : 'orange'} className="text-[10px]">
                                          {img.isSeoFilename ? 'Tên file tốt' : 'Tên file chưa SEO'}
                                        </Tag>
                                      </div>
                                      <Input
                                        size="small"
                                        placeholder="Nhập thuộc tính ALT cho ảnh..."
                                        value={img.alt}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          setInlineImages((prev) =>
                                            prev.map((it, i) => (i === idx ? { ...it, alt: val, hasAlt: val.trim().length > 0 } : it))
                                          );
                                        }}
                                      />
                                      <Input
                                        size="small"
                                        placeholder="Mô tả / Title ảnh (tùy chọn)..."
                                        value={img.title || ''}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          setInlineImages((prev) =>
                                            prev.map((it, i) => (i === idx ? { ...it, title: val } : it))
                                          );
                                        }}
                                      />
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </Card>
                        </div>
                      ),
                    },
                    {
                      key: 'faq',
                      label: (
                        <span>
                          <QuestionCircleOutlined /> 4. FAQ Schema ({watchFaqItems.length})
                        </span>
                      ),
                      forceRender: true,
                      children: (
                        <div className="space-y-4">
                          <Alert
                            type="info"
                            showIcon
                            message="Dữ liệu cấu trúc FAQPage (JSON-LD)"
                            description="Các câu hỏi thường gặp sẽ tự động hiển thị trên trang bài viết và xuất ra FAQPage Schema giúp tăng khả năng hiển thị Rich Snippets trên Google."
                            className="rounded-xl"
                          />
                          <Form.List name={['seoData', 'faqItems']}>
                            {(fields, { add, remove }) => (
                              <div className="space-y-3">
                                {fields.map(({ key, name, ...restField }) => (
                                  <Card key={key} size="small" className="bg-[#fbfcfe] rounded-xl relative">
                                    <Form.Item
                                      {...restField}
                                      name={[name, 'question']}
                                      label={`Câu hỏi #${name + 1}`}
                                      rules={[{ required: true, message: 'Nhập câu hỏi' }]}
                                    >
                                      <Input placeholder="VD: Khi nào nên tiêm phòng tụ huyết trùng cho bò?" />
                                    </Form.Item>
                                    <Form.Item
                                      {...restField}
                                      name={[name, 'answer']}
                                      label="Câu trả lời"
                                      rules={[{ required: true, message: 'Nhập câu trả lời' }]}
                                      className="mb-0"
                                    >
                                      <Input.TextArea rows={2} placeholder="Trả lời ngắn gọn, chính xác..." />
                                    </Form.Item>
                                    <Button
                                      danger
                                      size="small"
                                      type="text"
                                      icon={<DeleteOutlined />}
                                      onClick={() => remove(name)}
                                      className="absolute top-2 right-2"
                                    />
                                  </Card>
                                ))}
                                <Button type="dashed" block icon={<PlusOutlined />} onClick={() => add()}>
                                  Thêm câu hỏi FAQ
                                </Button>
                              </div>
                            )}
                          </Form.List>
                        </div>
                      ),
                    },
                    {
                      key: 'en',
                      label: '5. English (Đa ngôn ngữ)',
                      forceRender: true,
                      children: (
                        <div className="space-y-3">
                          <div className="flex justify-end">
                            <Button
                              size="small"
                              icon={<RobotOutlined />}
                              loading={aiBusy}
                              onClick={() => handleAiRewrite('translate_en')}
                            >
                              Dịch chuẩn SEO sang Tiếng Anh bằng AI
                            </Button>
                          </div>
                          <Form.Item name="titleEn" label="Title (EN)">
                            <Input />
                          </Form.Item>
                          <Form.Item name={['seoData', 'metaTitleEn']} label="Meta Title (EN)">
                            <Input />
                          </Form.Item>
                          <Form.Item name={['seoData', 'metaDescriptionEn']} label="Meta Description (EN)">
                            <Input.TextArea rows={2} />
                          </Form.Item>
                          <Form.Item name="excerptEn" label="Excerpt (EN)">
                            <Input.TextArea rows={3} />
                          </Form.Item>
                          <Form.Item name="contentEn" label="Content (EN)">
                            <CKEditor placeholder="English content..." />
                          </Form.Item>
                        </div>
                      ),
                    },
                  ]}
                />
              </Card>
            </Col>

            <Col xs={24} xl={9}>
              <div className="space-y-4 sticky top-36">
                <Card
                  size="small"
                  title={
                    <span className="flex items-center gap-2 text-[#0a4d8c] font-bold">
                      <RobotOutlined /> Trợ lý Gemini AI
                    </span>
                  }
                  className="rounded-2xl border-[#eef1f5]"
                >
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      size="small"
                      type="primary"
                      loading={aiBusy}
                      icon={<RobotOutlined />}
                      onClick={() => handleAiGenerateFromTitle(undefined, { forceOverwrite: true })}
                      className="col-span-2"
                    >
                      AI viết nội dung chi tiết từ tiêu đề
                    </Button>
                    <Button
                      size="small"
                      loading={aiBusy}
                      icon={<SyncOutlined />}
                      onClick={() => handleAiRewrite('optimize')}
                    >
                      Tối ưu SEO bài viết
                    </Button>
                    <Button
                      size="small"
                      loading={aiBusy}
                      icon={<PlusOutlined />}
                      onClick={() => handleAiRewrite('expand')}
                    >
                      Mở rộng nội dung
                    </Button>
                    <Button
                      size="small"
                      loading={aiBusy}
                      icon={<EditOutlined />}
                      onClick={() => handleAiRewrite('rewrite')}
                    >
                      Viết lại mạch lạc
                    </Button>
                    <Button
                      size="small"
                      type="primary"
                      ghost
                      loading={aiBusy}
                      icon={<CheckCircleOutlined />}
                      onClick={handleAiDeepAnalyze}
                    >
                      Phân tích AI sâu
                    </Button>
                  </div>

                  {aiAnalysisResult && (
                    <div className="mt-4 p-3 rounded-xl bg-[#f8fafc] border border-[#eef1f5] space-y-2 text-xs">
                      <div className="font-bold text-[#0c2236]">Nhận xét từ Gemini AI:</div>
                      <p className="text-[#4a5a6a] m-0">{aiAnalysisResult.overallAssessment}</p>
                      {Array.isArray(aiAnalysisResult.actionableImprovements) && (
                        <ul className="list-disc pl-4 space-y-1 text-[#33414f] m-0">
                          {aiAnalysisResult.actionableImprovements.slice(0, 4).map((it: any, idx: number) => (
                            <li key={idx}>
                              <strong>[{it.priority}]</strong> {it.suggestion}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </Card>

                <SeoChecklistPanel analysis={liveAnalysis} />
              </div>
            </Col>
          </Row>
        </Form>

        <Modal
          title={
            aiRewriteModal?.isEnglish
              ? 'Xem trước & Chỉnh sửa bản dịch Tiếng Anh từ Gemini AI'
              : 'Xem trước & Chỉnh sửa nội dung từ Gemini AI trước khi áp dụng'
          }
          open={Boolean(aiRewriteModal)}
          onCancel={() => setAiRewriteModal(null)}
          width={920}
          okText={aiRewriteModal?.isEnglish ? 'Áp dụng vào tab Tiếng Anh' : 'Áp dụng vào bài viết'}
          cancelText="Hủy bỏ"
          onOk={() => {
            if (!aiRewriteModal) return;
            if (aiRewriteModal.isEnglish) {
              form.setFieldsValue({
                titleEn: aiRewriteModal.title,
                excerptEn: aiRewriteModal.excerpt,
                contentEn: aiRewriteModal.content,
              });
            } else {
              form.setFieldsValue({
                title: aiRewriteModal.title || watchTitle,
                excerpt: aiRewriteModal.excerpt || watchExcerpt,
                content: aiRewriteModal.content,
              });
            }
            setAiRewriteModal(null);
            message.success('Đã áp dụng nội dung vào trình soạn thảo! Bạn có thể chỉnh sửa thêm trước khi lưu.');
          }}
        >
          {aiRewriteModal && (
            <div className="space-y-4 mt-4 max-h-[70vh] overflow-y-auto pr-1">
              {aiRewriteModal.changesSummary && aiRewriteModal.changesSummary.length > 0 && (
                <Alert
                  type="success"
                  message="Những điểm AI đã cải thiện"
                  description={
                    <ul className="list-disc pl-4 m-0 text-xs">
                      {aiRewriteModal.changesSummary.map((c, i) => (
                        <li key={i}>{c}</li>
                      ))}
                    </ul>
                  }
                />
              )}
              <div>
                <div className="text-xs font-semibold mb-1">Tiêu đề (có thể chỉnh sửa):</div>
                <Input
                  value={aiRewriteModal.title}
                  onChange={(e) => setAiRewriteModal({ ...aiRewriteModal, title: e.target.value })}
                />
              </div>
              <div>
                <div className="text-xs font-semibold mb-1">Tóm tắt (có thể chỉnh sửa):</div>
                <Input.TextArea
                  rows={2}
                  value={aiRewriteModal.excerpt}
                  onChange={(e) => setAiRewriteModal({ ...aiRewriteModal, excerpt: e.target.value })}
                />
              </div>
              <div>
                <div className="text-xs font-semibold mb-1">Nội dung HTML (có thể chỉnh sửa trước khi áp dụng):</div>
                <CKEditor
                  value={aiRewriteModal.content}
                  onChange={(val) => setAiRewriteModal({ ...aiRewriteModal, content: val })}
                />
              </div>
            </div>
          )}
        </Modal>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8">
      <AdminPageHeader
        title="Quản lý & Tối ưu Bài viết chuẩn SEO"
        breadcrumbItems={[
          { title: 'SEO & AI', href: '/admin/seo' },
          { title: 'Bài viết chuẩn SEO' },
        ]}
        extra={
          <Button icon={<RobotOutlined />} onClick={() => router.push('/admin/seo/ai-assistant')}>
            Tạo bài bằng Gemini AI
          </Button>
        }
      />

      <Card className="rounded-2xl border-[#eef1f5]">
        <AdminTableFilterBar
          className="border border-[#eef1f5] rounded-xl mb-4"
          filters={[
            {
              key: 'category',
              placeholder: 'Chuyên mục',
              value: categoryFilter,
              options: [
                { label: 'Cẩm nang chăn nuôi', value: 'cam-nang' },
                { label: 'Tin nội bộ', value: 'tin-noi-bo' },
                { label: 'Tin ngành', value: 'tin-nganh' },
              ],
            },
            {
              key: 'score',
              placeholder: 'Mức độ SEO',
              value: scoreFilter,
              options: [
                { label: 'Chuẩn SEO (≥80đ)', value: 'good' },
                { label: 'Trung bình (50–79đ)', value: 'fair' },
                { label: 'Cần tối ưu (<50đ)', value: 'poor' },
              ],
            },
          ]}
          onChange={(patch) => {
            if ('q' in patch) setSearchText(patch.q || '');
            if ('category' in patch) setCategoryFilter(patch.category);
            if ('score' in patch) setScoreFilter(patch.score);
          }}
          search={{ placeholder: 'Tìm bài viết theo tiêu đề, slug...', defaultValue: searchText }}
          primaryAction={{
            label: 'Viết bài chuẩn SEO mới',
            onClick: openEditorForNew,
            icon: <PlusOutlined />,
          }}
        />

        <Table
          size="small"
          loading={loading}
          rowKey="id"
          dataSource={filteredArticles}
          className="admin-table"
          pagination={{ pageSize: 10 }}
          columns={[
            {
              title: 'Bài viết',
              key: 'title',
              render: (_: any, r: any) => (
                <div className="flex items-center gap-3">
                  <img
                    src={r.thumbnail || '/images/default-article.svg'}
                    alt={r.seoData?.thumbnailAlt || r.title}
                    className="w-14 h-10 rounded-lg object-cover border shrink-0"
                  />
                  <div>
                    <div className="font-semibold text-[#0c2236] line-clamp-1">{r.title}</div>
                    <code className="text-[11px] text-[#0a4d8c]">/bai-viet/{r.slug}</code>
                  </div>
                </div>
              ),
            },
            {
              title: 'Từ khóa chính',
              key: 'fk',
              render: (_: any, r: any) =>
                r.seoData?.focusKeyword ? (
                  <Tag color="blue">{r.seoData.focusKeyword}</Tag>
                ) : (
                  <span className="text-xs text-[#94a3b8] italic">Chưa đặt</span>
                ),
            },
            {
              title: 'Trạng thái',
              dataIndex: 'isDraft',
              render: (d: boolean) => (d ? <Tag>Bản nháp</Tag> : <Tag color="green">Đã đăng</Tag>),
            },
            {
              title: 'Điểm SEO',
              dataIndex: 'seoScore',
              render: (s: number) => <SeoScoreBadge score={s} />,
            },
            {
              title: 'Thao tác',
              align: 'right' as const,
              render: (_: any, r: any) => (
                <Space size="small">
                  {!r.isDraft && (
                    <Tooltip title="Xem bài viết">
                      <Button size="small" icon={<EyeOutlined />} onClick={() => window.open(`/bai-viet/${r.slug}`, '_blank')} />
                    </Tooltip>
                  )}
                  <Button
                    size="small"
                    type="primary"
                    ghost
                    icon={<EditOutlined />}
                    onClick={() => openEditorForEdit(String(r.id))}
                  >
                    Tối ưu SEO
                  </Button>
                  <Button
                    size="small"
                    danger
                    icon={<DeleteOutlined />}
                    onClick={() => {
                      modal.confirm({
                        title: 'Xóa bài viết?',
                        content: `Xác nhận xóa bài viết "${r.title}"?`,
                        okType: 'danger',
                        okText: 'Xóa',
                        cancelText: 'Hủy',
                        onOk: async () => {
                          setGlobalLoading(true);
                          try {
                            const res = await adminFetch('/api/data/articles', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ action: 'delete', id: String(r.id) }),
                            });
                            if (!res.ok) throw new Error('Lỗi xóa bài viết');
                            message.success('Đã xóa bài viết');
                            await fetchArticles();
                          } catch (e: any) {
                            message.error(e.message);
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
    </div>
  );
}

export default function SeoArticlesPage() {
  return (
    <React.Suspense fallback={<div className="p-8 text-center text-gray-500">Đang tải dữ liệu...</div>}>
      <SeoArticlesContent />
    </React.Suspense>
  );
}
