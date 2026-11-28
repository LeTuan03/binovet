"use client";

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Tabs, Card, Input, Button, Select, Row, Col, Tag, Space, Alert, Table, App, InputNumber, Divider, Form,
} from 'antd';
import {
  RobotOutlined,
  SearchOutlined,
  FileAddOutlined,
  SyncOutlined,
  SaveOutlined,
  SendOutlined,
  CheckCircleOutlined,
  ArrowRightOutlined,
  BulbOutlined,
} from '@ant-design/icons';
import { useRouter } from 'next/navigation';
import dayjs from 'dayjs';
import AdminPageHeader from '@/components/admin/AdminPageHeader';
import SeoChecklistPanel from '@/components/admin/seo/SeoChecklistPanel';
import CKEditor from '@/components/admin/CKEditor';
import ImageUpload from '@/components/admin/ImageUpload';
import { adminFetch } from '@/lib/api';
import { useAdminLoading } from '@/lib/AdminLoadingContext';
import { analyzeArticleSeo, slugifyVietnamese } from '@/lib/seo-analyzer';
import { EntitySeoData, FaqItem } from '@/types/seo';

export default function GeminiAiStudioPage() {
  const { message } = App.useApp();
  const { setLoading: setGlobalLoading } = useAdminLoading();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState('research');

  const [seedInput, setSeedInput] = useState('');
  const [targetAudience, setTargetAudience] = useState('Trang trại chăn nuôi heo, gia cầm, trâu bò tại Việt Nam');
  const [researchLang, setResearchLang] = useState<'vi' | 'en'>('vi');
  const [researchLoading, setResearchLoading] = useState(false);
  const [researchResult, setResearchResult] = useState<any>(null);

  const [genTopic, setGenTopic] = useState('');
  const [genFocusKw, setGenFocusKw] = useState('');
  const [genSecKw, setGenSecKw] = useState('');
  const [genCategory, setGenCategory] = useState('cam-nang');
  const [genWordCount, setGenWordCount] = useState(1200);
  const [genTone, setGenTone] = useState('');
  const [genLang, setGenLang] = useState<'vi' | 'en'>('vi');
  const [genLoading, setGenLoading] = useState(false);

  const [draftForm] = Form.useForm();
  const [hasDraft, setHasDraft] = useState(false);
  const [draftFaqItems, setDraftFaqItems] = useState<FaqItem[]>([]);

  const draftTitle = Form.useWatch('title', draftForm) || '';
  const draftSlug = Form.useWatch('slug', draftForm) || '';
  const draftExcerpt = Form.useWatch('excerpt', draftForm) || '';
  const draftContent = Form.useWatch('content', draftForm) || '';
  const draftThumbnail = Form.useWatch('thumbnail', draftForm) || '';
  const draftMetaTitle = Form.useWatch('metaTitle', draftForm) || '';
  const draftMetaDesc = Form.useWatch('metaDescription', draftForm) || '';
  const draftFocusKw = Form.useWatch('focusKeyword', draftForm) || '';
  const draftSecKw = Form.useWatch('secondaryKeywordsText', draftForm) || '';
  const draftThumbAlt = Form.useWatch('thumbnailAlt', draftForm) || '';
  const draftThumbFile = Form.useWatch('thumbnailFilename', draftForm) || '';

  const draftAnalysis = useMemo(
    () =>
      analyzeArticleSeo({
        title: draftTitle,
        slug: draftSlug,
        excerpt: draftExcerpt,
        content: draftContent,
        metaTitle: draftMetaTitle,
        metaDescription: draftMetaDesc,
        focusKeyword: draftFocusKw,
        secondaryKeywords: String(draftSecKw).split(',').map((s) => s.trim()).filter(Boolean),
        thumbnail: draftThumbnail,
        thumbnailAlt: draftThumbAlt,
        thumbnailFilename: draftThumbFile,
        faqItems: draftFaqItems,
      }),
    [
      draftTitle,
      draftSlug,
      draftExcerpt,
      draftContent,
      draftMetaTitle,
      draftMetaDesc,
      draftFocusKw,
      draftSecKw,
      draftThumbnail,
      draftThumbAlt,
      draftThumbFile,
      draftFaqItems,
    ]
  );

  const [existingArticles, setExistingArticles] = useState<any[]>([]);
  const [selectedArticleId, setSelectedArticleId] = useState<string | undefined>();
  const [optMode, setOptMode] = useState<'optimize' | 'rewrite' | 'expand'>('optimize');
  const [optInstructions, setOptInstructions] = useState('');
  const [optLoading, setOptLoading] = useState(false);
  const [optArticleFull, setOptArticleFull] = useState<any>(null);
  const [optEditedTitle, setOptEditedTitle] = useState('');
  const [optEditedExcerpt, setOptEditedExcerpt] = useState('');
  const [optEditedContent, setOptEditedContent] = useState('');
  const [optChanges, setOptChanges] = useState<string[]>([]);
  const [optAudit, setOptAudit] = useState<any>(null);

  const loadExistingArticles = useCallback(async () => {
    try {
      const res = await adminFetch('/api/admin/seo/entities?type=articles');
      if (res.ok) setExistingArticles(await res.json());
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadExistingArticles();
  }, [loadExistingArticles]);

  const handleResearch = async () => {
    if (!seedInput.trim()) return message.warning('Vui lòng nhập từ khóa hoặc chủ đề hạt giống');
    setResearchLoading(true);
    try {
      const res = await adminFetch('/api/admin/seo/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'keyword_research',
          seed: seedInput,
          targetAudience,
          language: researchLang,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setResearchResult(data.data);
      message.success('Đã hoàn tất nghiên cứu từ khóa bằng Gemini AI!');
    } catch (e: any) {
      message.error(e.message || 'Lỗi gọi Gemini AI');
    } finally {
      setResearchLoading(false);
    }
  };

  const sendTopicToGenerator = (topic: any) => {
    setGenTopic(topic.title || '');
    setGenFocusKw(topic.focusKeyword || '');
    setGenSecKw((topic.secondaryKeywords || []).join(', '));
    setGenWordCount(topic.estimatedWordCount || 1200);
    setActiveTab('generate');
    message.info('Đã nạp chủ đề sang trình tạo bài viết AI');
  };

  const handleGenerateArticle = async () => {
    if (!genTopic.trim() && !genFocusKw.trim()) {
      return message.warning('Vui lòng nhập chủ đề hoặc từ khóa chính');
    }
    setGenLoading(true);
    try {
      const res = await adminFetch('/api/admin/seo/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'generate_article',
          topic: genTopic,
          focusKeyword: genFocusKw,
          secondaryKeywords: genSecKw,
          category: genCategory,
          wordCount: genWordCount,
          tone: genTone,
          language: genLang,
        }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error);
      const d = payload.data;

      draftForm.setFieldsValue({
        title: d.title || genTopic,
        slug: d.slug || slugifyVietnamese(d.title || genTopic),
        excerpt: d.excerpt || '',
        content: d.content || '',
        metaTitle: d.metaTitle || d.title || '',
        metaDescription: d.metaDescription || d.excerpt || '',
        focusKeyword: d.focusKeyword || genFocusKw,
        secondaryKeywordsText: (d.secondaryKeywords || []).join(', '),
        thumbnail: '/images/default-article.svg',
        thumbnailAlt: d.imageSeo?.recommendedAlt || d.title || '',
        thumbnailFilename: d.imageSeo?.recommendedFilename || '',
        thumbnailDescription: d.imageSeo?.recommendedDescription || '',
      });
      setDraftFaqItems(Array.isArray(d.faqItems) ? d.faqItems : []);
      setHasDraft(true);
      message.success('Gemini AI đã tạo xong bản nháp chuẩn SEO! Hãy kiểm tra và chỉnh sửa trước khi lưu.');
    } catch (e: any) {
      message.error(e.message || 'Lỗi tạo bài viết bằng AI');
    } finally {
      setGenLoading(false);
    }
  };

  const handleSaveGeneratedArticle = async (asDraft: boolean) => {
    try {
      const values = await draftForm.validateFields();
      const slug = values.slug?.trim() || slugifyVietnamese(values.title);
      const seoData: EntitySeoData = {
        metaTitle: values.metaTitle,
        metaDescription: values.metaDescription,
        focusKeyword: values.focusKeyword,
        secondaryKeywords: String(values.secondaryKeywordsText || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        keywords: [values.focusKeyword, values.secondaryKeywordsText].filter(Boolean).join(', '),
        thumbnailAlt: values.thumbnailAlt,
        thumbnailFilename: values.thumbnailFilename,
        thumbnailDescription: values.thumbnailDescription,
        schemaType: 'NewsArticle',
        faqItems: draftFaqItems,
        lastAuditedAt: new Date().toISOString(),
      };

      setGlobalLoading(true);
      const res = await adminFetch('/api/data/articles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          data: {
            title: values.title,
            slug,
            category: genCategory,
            publishDate: dayjs().format('DD/MM/YYYY'),
            thumbnail: values.thumbnail || '/images/default-article.svg',
            excerpt: values.excerpt || '',
            content: values.content || '',
            featured: false,
            isDraft: asDraft,
            seoData,
            seoScore: draftAnalysis.score,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.details || data.error || 'Lỗi lưu bài viết');

      message.success(asDraft ? 'Đã lưu bài viết vào Bản nháp!' : 'Đã xuất bản bài viết lên website!');
      await loadExistingArticles();
      if (data.id) {
        router.push(`/admin/seo/articles?edit=${data.id}`);
      }
    } catch (e: any) {
      if (e?.errorFields) return;
      message.error(e.message || 'Lỗi lưu bài viết');
    } finally {
      setGlobalLoading(false);
    }
  };

  const handleSelectExistingArticle = async (id: string) => {
    setSelectedArticleId(id);
    setOptAudit(null);
    setOptChanges([]);
    try {
      const res = await adminFetch(`/api/admin/seo/entities?type=article&id=${id}`);
      if (!res.ok) throw new Error('Không tải được bài viết');
      const full = await res.json();
      setOptArticleFull(full);
      setOptEditedTitle(full.title || '');
      setOptEditedExcerpt(full.excerpt || '');
      setOptEditedContent(full.content || '');
    } catch (e: any) {
      message.error(e.message);
    }
  };

  const handleRunOptimizeExisting = async () => {
    if (!optArticleFull) return message.warning('Hãy chọn bài viết cần tối ưu');
    setOptLoading(true);
    try {
      const seo = (optArticleFull.seoData as EntitySeoData) || {};
      const [rwRes, anRes] = await Promise.all([
        adminFetch('/api/admin/seo/ai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'rewrite_article',
            mode: optMode,
            title: optEditedTitle,
            excerpt: optEditedExcerpt,
            content: optEditedContent,
            focusKeyword: seo.focusKeyword || '',
            secondaryKeywords: seo.secondaryKeywords || [],
            instructions: optInstructions,
          }),
        }),
        adminFetch('/api/admin/seo/ai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'analyze_content',
            title: optEditedTitle,
            metaTitle: seo.metaTitle || optEditedTitle,
            metaDescription: seo.metaDescription || optEditedExcerpt,
            focusKeyword: seo.focusKeyword || '',
            content: optEditedContent,
          }),
        }),
      ]);

      const rwData = await rwRes.json();
      if (!rwRes.ok) throw new Error(rwData.error);
      setOptEditedTitle(rwData.data.title || optEditedTitle);
      setOptEditedExcerpt(rwData.data.excerpt || optEditedExcerpt);
      setOptEditedContent(rwData.data.content || optEditedContent);
      setOptChanges(rwData.data.changesSummary || []);

      if (anRes.ok) {
        const anData = await anRes.json();
        setOptAudit(anData.data);
      }

      message.success('AI đã xử lý xong! Hãy chỉnh sửa trực tiếp kết quả bên dưới trước khi lưu.');
    } catch (e: any) {
      message.error(e.message || 'Lỗi gọi Gemini AI');
    } finally {
      setOptLoading(false);
    }
  };

  const handleSaveOptimizedExisting = async (publishNow?: boolean) => {
    if (!optArticleFull) return;
    setGlobalLoading(true);
    try {
      const seo = (optArticleFull.seoData as EntitySeoData) || {};
      const analysis = analyzeArticleSeo({
        title: optEditedTitle,
        slug: optArticleFull.slug,
        excerpt: optEditedExcerpt,
        content: optEditedContent,
        metaTitle: seo.metaTitle,
        metaDescription: seo.metaDescription,
        focusKeyword: seo.focusKeyword,
        secondaryKeywords: seo.secondaryKeywords,
        thumbnail: optArticleFull.thumbnail,
        thumbnailAlt: seo.thumbnailAlt,
        faqItems: seo.faqItems,
      });

      const res = await adminFetch('/api/data/articles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update',
          id: String(optArticleFull.id),
          data: {
            title: optEditedTitle,
            excerpt: optEditedExcerpt,
            content: optEditedContent,
            seoScore: analysis.score,
            ...(typeof publishNow === 'boolean' ? { isDraft: !publishNow } : {}),
          },
        }),
      });
      if (!res.ok) throw new Error('Lỗi cập nhật bài viết');
      message.success('Đã lưu nội dung tối ưu vào bài viết!');
      await loadExistingArticles();
    } catch (e: any) {
      message.error(e.message);
    } finally {
      setGlobalLoading(false);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <AdminPageHeader
        title="Gemini AI SEO Studio"
        breadcrumbItems={[
          { title: 'SEO & AI', href: '/admin/seo' },
          { title: 'Gemini AI Studio' },
        ]}
      />

      <Card className="rounded-2xl border-[#eef1f5]">
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          items={[
            {
              key: 'research',
              label: (
                <span className="flex items-center gap-2 font-semibold">
                  <SearchOutlined /> 1. Nghiên cứu Từ khóa &amp; Chủ đề
                </span>
              ),
              children: (
                <div className="space-y-6 pt-2">
                  <Row gutter={16} align="bottom">
                    <Col xs={24} md={10}>
                      <div className="text-xs font-semibold mb-1.5">Từ khóa hạt giống / Chủ đề</div>
                      <Input
                        size="large"
                        placeholder="VD: phòng bệnh hô hấp trên heo, thuốc sát trùng chuồng trại..."
                        value={seedInput}
                        onChange={(e) => setSeedInput(e.target.value)}
                        onPressEnter={handleResearch}
                      />
                    </Col>
                    <Col xs={24} md={7}>
                      <div className="text-xs font-semibold mb-1.5">Đối tượng độc giả</div>
                      <Input
                        size="large"
                        value={targetAudience}
                        onChange={(e) => setTargetAudience(e.target.value)}
                      />
                    </Col>
                    <Col xs={12} md={3}>
                      <div className="text-xs font-semibold mb-1.5">Ngôn ngữ</div>
                      <Select
                        size="large"
                        className="w-full"
                        value={researchLang}
                        onChange={setResearchLang}
                        options={[
                          { label: 'Tiếng Việt', value: 'vi' },
                          { label: 'English', value: 'en' },
                        ]}
                      />
                    </Col>
                    <Col xs={12} md={4}>
                      <Button
                        type="primary"
                        size="large"
                        block
                        icon={<RobotOutlined />}
                        loading={researchLoading}
                        onClick={handleResearch}
                      >
                        Nghiên cứu AI
                      </Button>
                    </Col>
                  </Row>

                  {researchResult && (
                    <div className="space-y-6">
                      <Row gutter={[16, 16]}>
                        <Col xs={24} lg={12}>
                          <Card size="small" title="Từ khóa chính (Primary Keywords)" className="rounded-xl h-full">
                            <Table
                              size="small"
                              pagination={false}
                              rowKey="keyword"
                              dataSource={researchResult.primaryKeywords || []}
                              columns={[
                                { title: 'Từ khóa', dataIndex: 'keyword', render: (k: string) => <strong>{k}</strong> },
                                { title: 'Intent', dataIndex: 'searchIntent', render: (v: string) => <Tag color="blue">{v}</Tag> },
                                { title: 'Cạnh tranh', dataIndex: 'competition', render: (v: string) => <Tag color="orange">{v}</Tag> },
                              ]}
                            />
                          </Card>
                        </Col>
                        <Col xs={24} lg={12}>
                          <Card size="small" title="Từ khóa phụ & Long-tail Keywords" className="rounded-xl h-full">
                            <div className="mb-3">
                              <div className="text-xs font-semibold text-[#64748b] mb-2">Từ khóa phụ (LSI):</div>
                              <div className="flex flex-wrap gap-1.5">
                                {(researchResult.secondaryKeywords || []).map((kw: string, i: number) => (
                                  <Tag key={i} color="cyan">{kw}</Tag>
                                ))}
                              </div>
                            </div>
                            <Divider className="my-3" />
                            <div>
                              <div className="text-xs font-semibold text-[#64748b] mb-2">Từ khóa đuôi dài (Long-tail):</div>
                              <div className="flex flex-wrap gap-1.5">
                                {(researchResult.longTailKeywords || []).map((kw: string, i: number) => (
                                  <Tag key={i} color="geekblue">{kw}</Tag>
                                ))}
                              </div>
                            </div>
                          </Card>
                        </Col>
                      </Row>

                      <Card
                        size="small"
                        title={
                          <span className="flex items-center gap-2">
                            <BulbOutlined className="text-[#d9531f]" /> Đề xuất chủ đề bài viết chuẩn SEO
                          </span>
                        }
                        className="rounded-xl"
                      >
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {(researchResult.topicIdeas || []).map((idea: any, idx: number) => (
                            <div key={idx} className="p-4 rounded-xl border border-[#eef1f5] bg-[#fbfcfe] flex flex-col justify-between gap-3">
                              <div>
                                <div className="font-semibold text-[#0c2236]">{idea.title}</div>
                                <div className="text-xs text-[#64748b] mt-1">{idea.targetAngle}</div>
                                <div className="flex flex-wrap gap-1 mt-2">
                                  <Tag color="blue">Chính: {idea.focusKeyword}</Tag>
                                  {(idea.secondaryKeywords || []).slice(0, 2).map((sk: string, i: number) => (
                                    <Tag key={i}>{sk}</Tag>
                                  ))}
                                </div>
                              </div>
                              <Button
                                type="primary"
                                ghost
                                size="small"
                                icon={<ArrowRightOutlined />}
                                onClick={() => sendTopicToGenerator(idea)}
                                className="self-start"
                              >
                                Tạo bài viết từ chủ đề này
                              </Button>
                            </div>
                          ))}
                        </div>
                      </Card>
                    </div>
                  )}
                </div>
              ),
            },
            {
              key: 'generate',
              label: (
                <span className="flex items-center gap-2 font-semibold">
                  <FileAddOutlined /> 2. Tạo bài viết chuẩn SEO bằng AI
                </span>
              ),
              children: (
                <div className="space-y-6 pt-2">
                  <Card size="small" className="bg-[#fbfcfe] rounded-xl">
                    <Row gutter={[16, 12]}>
                      <Col xs={24} md={12}>
                        <div className="text-xs font-semibold mb-1">Chủ đề / Tiêu đề định hướng</div>
                        <Input
                          placeholder="VD: Phác đồ phòng và điều trị bệnh CRD trên gà thịt"
                          value={genTopic}
                          onChange={(e) => setGenTopic(e.target.value)}
                        />
                      </Col>
                      <Col xs={24} md={6}>
                        <div className="text-xs font-semibold mb-1">Từ khóa chính</div>
                        <Input
                          placeholder="VD: bệnh CRD trên gà"
                          value={genFocusKw}
                          onChange={(e) => setGenFocusKw(e.target.value)}
                        />
                      </Col>
                      <Col xs={24} md={6}>
                        <div className="text-xs font-semibold mb-1">Chuyên mục</div>
                        <Select
                          className="w-full"
                          value={genCategory}
                          onChange={setGenCategory}
                          options={[
                            { label: 'Cẩm nang chăn nuôi', value: 'cam-nang' },
                            { label: 'Tin nội bộ', value: 'tin-noi-bo' },
                            { label: 'Tin ngành thú y', value: 'tin-nganh' },
                          ]}
                        />
                      </Col>
                      <Col xs={24} md={10}>
                        <div className="text-xs font-semibold mb-1">Từ khóa phụ (cách nhau dấu phẩy)</div>
                        <Input
                          placeholder="triệu chứng crd, thuốc trị hen gà, doxycycline"
                          value={genSecKw}
                          onChange={(e) => setGenSecKw(e.target.value)}
                        />
                      </Col>
                      <Col xs={12} md={4}>
                        <div className="text-xs font-semibold mb-1">Số từ mục tiêu</div>
                        <InputNumber
                          min={500}
                          max={3000}
                          step={100}
                          className="w-full"
                          value={genWordCount}
                          onChange={(v) => setGenWordCount(v || 1200)}
                        />
                      </Col>
                      <Col xs={12} md={4}>
                        <div className="text-xs font-semibold mb-1">Ngôn ngữ</div>
                        <Select
                          className="w-full"
                          value={genLang}
                          onChange={setGenLang}
                          options={[
                            { label: 'Tiếng Việt', value: 'vi' },
                            { label: 'English', value: 'en' },
                          ]}
                        />
                      </Col>
                      <Col xs={24} md={6} className="flex items-end">
                        <Button
                          type="primary"
                          block
                          icon={<RobotOutlined />}
                          loading={genLoading}
                          onClick={handleGenerateArticle}
                        >
                          Tạo nội dung bài viết AI
                        </Button>
                      </Col>
                      <Col span={24}>
                        <Input
                          placeholder="Yêu cầu giọng văn / lưu ý thêm cho AI (tùy chọn)..."
                          value={genTone}
                          onChange={(e) => setGenTone(e.target.value)}
                        />
                      </Col>
                    </Row>
                  </Card>

                  {hasDraft && (
                    <Form form={draftForm} layout="vertical">
                      <Alert
                        type="success"
                        showIcon
                        message="Bạn có thể chỉnh sửa toàn bộ nội dung AI bên dưới trước khi lưu bản nháp hoặc xuất bản!"
                        action={
                          <Space>
                            <Button size="small" icon={<SaveOutlined />} onClick={() => handleSaveGeneratedArticle(true)}>
                              Lưu bản nháp
                            </Button>
                            <Button size="small" type="primary" icon={<SendOutlined />} onClick={() => handleSaveGeneratedArticle(false)}>
                              Xuất bản ngay
                            </Button>
                          </Space>
                        }
                        className="mb-4 rounded-xl"
                      />

                      <Row gutter={[20, 20]} align="top">
                        <Col xs={24} xl={15} className="space-y-4">
                          <Form.Item name="title" label="Tiêu đề bài viết" rules={[{ required: true }]}>
                            <Input className="font-semibold" />
                          </Form.Item>
                          <Row gutter={12}>
                            <Col xs={24} md={12}>
                              <Form.Item name="slug" label="URL Slug" rules={[{ required: true }]}>
                                <Input addonBefore="/bai-viet/" />
                              </Form.Item>
                            </Col>
                            <Col xs={24} md={12}>
                              <Form.Item name="focusKeyword" label="Từ khóa chính">
                                <Input />
                              </Form.Item>
                            </Col>
                          </Row>
                          <Form.Item name="secondaryKeywordsText" label="Từ khóa phụ">
                            <Input />
                          </Form.Item>
                          <Form.Item name="metaTitle" label={`Meta Title (${draftMetaTitle.length}/65)`}>
                            <Input />
                          </Form.Item>
                          <Form.Item name="metaDescription" label={`Meta Description (${draftMetaDesc.length}/160)`}>
                            <Input.TextArea rows={2} />
                          </Form.Item>
                          <Form.Item name="excerpt" label="Mô tả ngắn (Excerpt)">
                            <Input.TextArea rows={2} />
                          </Form.Item>
                          <Form.Item name="content" label="Nội dung chi tiết (Chỉnh sửa trực tiếp trong CKEditor)">
                            <CKEditor />
                          </Form.Item>

                          <Card size="small" title="Ảnh đại diện & SEO Hình ảnh" className="rounded-xl bg-[#fbfcfe]">
                            <Row gutter={16}>
                              <Col xs={24} md={8}>
                                <Form.Item name="thumbnail" label="Ảnh đại diện">
                                  <ImageUpload label="Đổi ảnh đại diện" aspectRatio="16/9" />
                                </Form.Item>
                              </Col>
                              <Col xs={24} md={16}>
                                <Form.Item name="thumbnailAlt" label="ALT ảnh đại diện">
                                  <Input />
                                </Form.Item>
                                <Form.Item name="thumbnailFilename" label="Tên file ảnh đề xuất">
                                  <Input />
                                </Form.Item>
                                <Form.Item name="thumbnailDescription" label="Mô tả ảnh">
                                  <Input />
                                </Form.Item>
                              </Col>
                            </Row>
                          </Card>

                          {draftFaqItems.length > 0 && (
                            <Card size="small" title={`FAQ Schema đề xuất (${draftFaqItems.length})`} className="rounded-xl bg-[#fbfcfe]">
                              <div className="space-y-3">
                                {draftFaqItems.map((faq, idx) => (
                                  <div key={idx} className="p-3 bg-white rounded-xl border space-y-2">
                                    <Input
                                      value={faq.question}
                                      onChange={(e) =>
                                        setDraftFaqItems((prev) =>
                                          prev.map((it, i) => (i === idx ? { ...it, question: e.target.value } : it))
                                        )
                                      }
                                      placeholder="Câu hỏi"
                                    />
                                    <Input.TextArea
                                      rows={2}
                                      value={faq.answer}
                                      onChange={(e) =>
                                        setDraftFaqItems((prev) =>
                                          prev.map((it, i) => (i === idx ? { ...it, answer: e.target.value } : it))
                                        )
                                      }
                                      placeholder="Câu trả lời"
                                    />
                                  </div>
                                ))}
                              </div>
                            </Card>
                          )}
                        </Col>

                        <Col xs={24} xl={9}>
                          <div className="sticky top-24">
                            <SeoChecklistPanel analysis={draftAnalysis} />
                          </div>
                        </Col>
                      </Row>
                    </Form>
                  )}
                </div>
              ),
            },
            {
              key: 'optimize',
              label: (
                <span className="flex items-center gap-2 font-semibold">
                  <SyncOutlined /> 3. Viết lại, Mở rộng &amp; Phân tích bài có sẵn
                </span>
              ),
              children: (
                <div className="space-y-6 pt-2">
                  <Row gutter={16} align="bottom">
                    <Col xs={24} md={10}>
                      <div className="text-xs font-semibold mb-1.5">Chọn bài viết hiện có</div>
                      <Select
                        showSearch
                        optionFilterProp="label"
                        className="w-full"
                        size="large"
                        placeholder="Chọn bài viết để tối ưu..."
                        value={selectedArticleId}
                        onChange={handleSelectExistingArticle}
                        options={existingArticles.map((a) => ({
                          label: `${a.title} (${a.seoScore ?? 0}đ)`,
                          value: String(a.id),
                        }))}
                      />
                    </Col>
                    <Col xs={12} md={6}>
                      <div className="text-xs font-semibold mb-1.5">Chế độ xử lý AI</div>
                      <Select
                        size="large"
                        className="w-full"
                        value={optMode}
                        onChange={setOptMode}
                        options={[
                          { label: 'Tối ưu SEO giữ nội dung chính', value: 'optimize' },
                          { label: 'Mở rộng nội dung chuyên sâu', value: 'expand' },
                          { label: 'Viết lại mới mẻ & mạch lạc', value: 'rewrite' },
                        ]}
                      />
                    </Col>
                    <Col xs={12} md={8}>
                      <Space className="w-full">
                        <Button
                          type="primary"
                          size="large"
                          icon={<RobotOutlined />}
                          loading={optLoading}
                          onClick={handleRunOptimizeExisting}
                          disabled={!optArticleFull}
                        >
                          Chạy Gemini AI tối ưu &amp; phân tích
                        </Button>
                      </Space>
                    </Col>
                    <Col span={24} className="mt-3">
                      <Input
                        placeholder="Ghi chú thêm cho AI (VD: nhấn mạnh ưu điểm dây chuyền GMP-WHO của BINOVET...)"
                        value={optInstructions}
                        onChange={(e) => setOptInstructions(e.target.value)}
                      />
                    </Col>
                  </Row>

                  {optArticleFull && (
                    <Row gutter={[20, 20]}>
                      <Col xs={24} xl={15} className="space-y-4">
                        {optChanges.length > 0 && (
                          <Alert
                            type="success"
                            showIcon
                            message="Những cải thiện AI đã thực hiện (bạn có thể sửa lại trước khi lưu)"
                            description={
                              <ul className="list-disc pl-4 m-0 text-xs">
                                {optChanges.map((c, i) => (
                                  <li key={i}>{c}</li>
                                ))}
                              </ul>
                            }
                          />
                        )}
                        <div>
                          <div className="text-xs font-semibold mb-1">Tiêu đề bài viết:</div>
                          <Input value={optEditedTitle} onChange={(e) => setOptEditedTitle(e.target.value)} />
                        </div>
                        <div>
                          <div className="text-xs font-semibold mb-1">Mô tả ngắn:</div>
                          <Input.TextArea rows={2} value={optEditedExcerpt} onChange={(e) => setOptEditedExcerpt(e.target.value)} />
                        </div>
                        <div>
                          <div className="text-xs font-semibold mb-1">Nội dung HTML (Chỉnh sửa trước khi lưu):</div>
                          <CKEditor value={optEditedContent} onChange={setOptEditedContent} />
                        </div>
                        <Space>
                          <Button type="primary" icon={<SaveOutlined />} onClick={() => handleSaveOptimizedExisting()}>
                            Lưu thay đổi vào bài viết
                          </Button>
                          {optArticleFull.isDraft && (
                            <Button icon={<CheckCircleOutlined />} onClick={() => handleSaveOptimizedExisting(true)}>
                              Lưu &amp; Xuất bản
                            </Button>
                          )}
                        </Space>
                      </Col>

                      <Col xs={24} xl={9}>
                        {optAudit ? (
                          <Card title="Báo cáo phân tích SEO từ Gemini AI" className="rounded-2xl border-[#eef1f5]">
                            <div className="space-y-3 text-xs">
                              <p className="text-[#0c2236] font-medium m-0">{optAudit.overallAssessment}</p>
                              <div>
                                <div className="font-bold text-emerald-700 mb-1">Điểm mạnh:</div>
                                <ul className="list-disc pl-4 m-0 space-y-0.5">
                                  {(optAudit.strengths || []).map((s: string, i: number) => (
                                    <li key={i}>{s}</li>
                                  ))}
                                </ul>
                              </div>
                              <div>
                                <div className="font-bold text-amber-700 mb-1">Đề xuất cải thiện:</div>
                                <ul className="list-disc pl-4 m-0 space-y-1">
                                  {(optAudit.actionableImprovements || []).map((it: any, i: number) => (
                                    <li key={i}>
                                      <Tag color="orange" className="text-[10px] mr-1">{it.area}</Tag>
                                      {it.suggestion}
                                    </li>
                                  ))}
                                </ul>
                              </div>
                              {Array.isArray(optAudit.missingSubtopics) && optAudit.missingSubtopics.length > 0 && (
                                <div>
                                  <div className="font-bold text-[#0a4d8c] mb-1">Chủ đề phụ nên bổ sung:</div>
                                  <div className="flex flex-wrap gap-1">
                                    {optAudit.missingSubtopics.map((t: string, i: number) => (
                                      <Tag key={i} color="blue">{t}</Tag>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          </Card>
                        ) : (
                          <Alert
                            type="info"
                            showIcon
                            message="Chưa có phân tích AI"
                            description="Nhấn 'Chạy Gemini AI tối ưu & phân tích' để nhận báo cáo chuyên sâu và bản tối ưu."
                          />
                        )}
                      </Col>
                    </Row>
                  )}
                </div>
              ),
            },
          ]}
        />
      </Card>
    </div>
  );
}
