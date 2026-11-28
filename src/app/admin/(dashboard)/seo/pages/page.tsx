"use client";

import React, { useEffect, useState, useMemo, useCallback } from 'react';
import {
  Tabs, Table, Button, Modal, Form, Input, Switch, Select, Row, Col, Tag, Space, App, Card,
} from 'antd';
import {
  EditOutlined,
  EyeOutlined,
  RobotOutlined,
  GlobalOutlined,
  AppstoreOutlined,
  ShoppingOutlined,
  FileTextOutlined,
} from '@ant-design/icons';
import { useRouter, useSearchParams } from 'next/navigation';
import AdminPageHeader from '@/components/admin/AdminPageHeader';
import AdminTableFilterBar from '@/components/admin/AdminTableFilterBar';
import SeoScoreBadge from '@/components/admin/seo/SeoScoreBadge';
import SerpPreview from '@/components/admin/seo/SerpPreview';
import ImageUpload from '@/components/admin/ImageUpload';
import { adminFetch } from '@/lib/api';
import { useAdminLoading } from '@/lib/AdminLoadingContext';
import { EntitySeoData, SeoPageDTO } from '@/types/seo';
import { slugifyVietnamese } from '@/lib/seo-analyzer';

type ModalTarget =
  | { kind: 'page'; record: SeoPageDTO }
  | { kind: 'category'; record: any }
  | { kind: 'product'; record: any };

function SeoPagesContent() {
  const { message } = App.useApp();
  const { setLoading: setGlobalLoading } = useAdminLoading();
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab = searchParams.get('tab') || 'page';

  const [activeTab, setActiveTab] = useState<string>(initialTab);
  const [searchText, setSearchText] = useState('');
  const [scoreFilter, setScoreFilter] = useState<string | undefined>();

  const [pages, setPages] = useState<SeoPageDTO[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [articles, setArticles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalTarget, setModalTarget] = useState<ModalTarget | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [form] = Form.useForm();

  const watchMetaTitle = Form.useWatch('metaTitle', form) || '';
  const watchMetaDesc = Form.useWatch('metaDescription', form) || '';
  const watchSlug = Form.useWatch('slug', form) || '';
  const watchCanonical = Form.useWatch('canonicalUrl', form) || '';
  const watchOgTitle = Form.useWatch('ogTitle', form) || '';
  const watchOgDesc = Form.useWatch('ogDescription', form) || '';
  const watchOgImage = Form.useWatch('ogImage', form) || '';

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [pRes, eRes] = await Promise.all([
        adminFetch('/api/admin/seo/pages'),
        adminFetch('/api/admin/seo/entities?type=all'),
      ]);
      if (pRes.ok) setPages(await pRes.json());
      if (eRes.ok) {
        const eData = await eRes.json();
        setCategories(eData.categories || []);
        setProducts(eData.products || []);
        setArticles(eData.articles || []);
      }
    } catch (e: any) {
      message.error(e.message || 'Không thể tải dữ liệu SEO');
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const filterByQueryAndScore = useCallback(
    <T extends { seoScore?: number }>(list: T[], getTitle: (item: T) => string) => {
      return list.filter((item) => {
        const titleOk = !searchText || getTitle(item).toLowerCase().includes(searchText.toLowerCase());
        const score = item.seoScore ?? 0;
        const scoreOk =
          !scoreFilter ||
          (scoreFilter === 'good' && score >= 80) ||
          (scoreFilter === 'fair' && score >= 50 && score < 80) ||
          (scoreFilter === 'poor' && score < 50);
        return titleOk && scoreOk;
      });
    },
    [searchText, scoreFilter]
  );

  const openPageModal = (record: SeoPageDTO) => {
    setModalTarget({ kind: 'page', record });
    form.setFieldsValue({
      ...record,
      slug: record.path,
      secondaryKeywordsText: (record.secondaryKeywords || []).join(', '),
      customSchemaJson: record.customSchema ? JSON.stringify(record.customSchema, null, 2) : '',
    });
  };

  const openEntityModal = (kind: 'category' | 'product', record: any) => {
    const seo = (record.seoData as EntitySeoData) || {};
    setModalTarget({ kind, record });
    form.setFieldsValue({
      slug: record.slug,
      metaTitle: seo.metaTitle || record.name || '',
      metaTitleEn: seo.metaTitleEn || record.nameEn || '',
      metaDescription: seo.metaDescription || record.description || '',
      metaDescriptionEn: seo.metaDescriptionEn || record.descriptionEn || '',
      focusKeyword: seo.focusKeyword || '',
      secondaryKeywordsText: (seo.secondaryKeywords || []).join(', '),
      keywords: seo.keywords || '',
      keywordsEn: seo.keywordsEn || '',
      canonicalUrl: seo.canonicalUrl || '',
      ogTitle: seo.ogTitle || seo.metaTitle || record.name || '',
      ogDescription: seo.ogDescription || seo.metaDescription || record.description || '',
      ogImage: seo.ogImage || record.image || '',
      noIndex: Boolean(seo.noIndex),
      schemaType: seo.schemaType || (kind === 'category' ? 'CollectionPage' : 'Product'),
      thumbnailAlt: seo.thumbnailAlt || record.name || '',
      thumbnailDescription: seo.thumbnailDescription || '',
      customSchemaJson: seo.customSchemaJson || '',
    });
  };

  const handleSaveModal = async () => {
    if (!modalTarget) return;
    try {
      const values = await form.validateFields();
      const secondaryKeywords = String(values.secondaryKeywordsText || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      setGlobalLoading(true);
      if (modalTarget.kind === 'page') {
        let parsedCustomSchema: any = null;
        if (values.customSchemaJson?.trim()) {
          parsedCustomSchema = JSON.parse(values.customSchemaJson);
        }
        const res = await adminFetch('/api/admin/seo/pages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            pageKey: modalTarget.record.pageKey,
            path: values.slug || modalTarget.record.path,
            metaTitle: values.metaTitle,
            metaTitleEn: values.metaTitleEn,
            metaDescription: values.metaDescription,
            metaDescriptionEn: values.metaDescriptionEn,
            focusKeyword: values.focusKeyword,
            secondaryKeywords,
            keywords: values.keywords,
            keywordsEn: values.keywordsEn,
            canonicalUrl: values.canonicalUrl,
            ogTitle: values.ogTitle,
            ogDescription: values.ogDescription,
            ogImage: values.ogImage,
            noIndex: values.noIndex,
            schemaType: values.schemaType,
            customSchema: parsedCustomSchema,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Không thể lưu SEO trang');
      } else {
        const seoData: EntitySeoData = {
          metaTitle: values.metaTitle,
          metaTitleEn: values.metaTitleEn,
          metaDescription: values.metaDescription,
          metaDescriptionEn: values.metaDescriptionEn,
          focusKeyword: values.focusKeyword,
          secondaryKeywords,
          keywords: values.keywords,
          keywordsEn: values.keywordsEn,
          canonicalUrl: values.canonicalUrl,
          ogTitle: values.ogTitle,
          ogDescription: values.ogDescription,
          ogImage: values.ogImage,
          noIndex: Boolean(values.noIndex),
          schemaType: values.schemaType,
          thumbnailAlt: values.thumbnailAlt,
          thumbnailDescription: values.thumbnailDescription,
          customSchemaJson: values.customSchemaJson,
        };
        const res = await adminFetch('/api/admin/seo/entities', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            entityType: modalTarget.kind,
            id: modalTarget.record.id,
            slug: values.slug,
            seoData,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Không thể lưu SEO');
      }

      message.success('Đã cập nhật cấu hình SEO!');
      setModalTarget(null);
      await loadAll();
    } catch (e: any) {
      if (e?.errorFields) return;
      message.error(e.message || 'Lỗi lưu dữ liệu SEO');
    } finally {
      setGlobalLoading(false);
    }
  };

  const handleAiSuggest = async () => {
    if (!modalTarget) return;
    setAiLoading(true);
    try {
      const title =
        modalTarget.kind === 'page'
          ? modalTarget.record.pageName
          : modalTarget.record.name;
      const content =
        modalTarget.kind === 'page'
          ? form.getFieldValue('metaDescription') || modalTarget.record.pageName
          : modalTarget.record.description || modalTarget.record.name;

      const res = await adminFetch('/api/admin/seo/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'suggest_meta',
          entityType: modalTarget.kind,
          title,
          content,
          focusKeyword: form.getFieldValue('focusKeyword'),
        }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Gemini AI thất bại');

      const d = payload.data;
      form.setFieldsValue({
        focusKeyword: form.getFieldValue('focusKeyword') || d.focusKeywordSuggestion,
        secondaryKeywordsText: (d.secondaryKeywords || []).join(', '),
        keywords: [d.focusKeywordSuggestion, ...(d.secondaryKeywords || [])].filter(Boolean).join(', '),
        metaTitle: d.metaTitles?.[0] || form.getFieldValue('metaTitle'),
        metaDescription: d.metaDescriptions?.[0] || form.getFieldValue('metaDescription'),
        ogTitle: d.metaTitles?.[0] || form.getFieldValue('ogTitle'),
        ogDescription: d.metaDescriptions?.[0] || form.getFieldValue('ogDescription'),
        thumbnailAlt: d.imageSeo?.alt || form.getFieldValue('thumbnailAlt'),
      });
      message.success('Gemini AI đã gợi ý Meta, Keywords & ALT! Hãy kiểm tra và chỉnh sửa trước khi lưu.');
    } catch (e: any) {
      message.error(e.message || 'Không thể gọi Gemini AI');
    } finally {
      setAiLoading(false);
    }
  };

  const filteredPages = useMemo(
    () => filterByQueryAndScore(pages, (p) => `${p.pageName} ${p.path} ${p.metaTitle}`),
    [pages, filterByQueryAndScore]
  );
  const filteredCategories = useMemo(
    () => filterByQueryAndScore(categories, (c) => `${c.name} ${c.slug}`),
    [categories, filterByQueryAndScore]
  );
  const filteredProducts = useMemo(
    () => filterByQueryAndScore(products, (p) => `${p.name} ${p.slug}`),
    [products, filterByQueryAndScore]
  );
  const filteredArticles = useMemo(
    () => filterByQueryAndScore(articles, (a) => `${a.title} ${a.slug}`),
    [articles, filterByQueryAndScore]
  );

  const previewUrl =
    watchCanonical ||
    `https://binovet.com.vn${
      modalTarget?.kind === 'category'
        ? `/san-pham/danh-muc/${watchSlug}`
        : modalTarget?.kind === 'product'
        ? `/san-pham/${watchSlug}`
        : watchSlug === '/'
        ? ''
        : watchSlug
    }`;

  return (
    <div className="space-y-6 pb-8">
      <AdminPageHeader
        title="Quản lý SEO Website (Trang tĩnh, Danh mục, Sản phẩm & Bài viết)"
        breadcrumbItems={[
          { title: 'SEO & AI', href: '/admin/seo' },
          { title: 'SEO Website' },
        ]}
      />

      <Card className="rounded-2xl border-[#eef1f5]">
        <AdminTableFilterBar
          className="border border-[#eef1f5] rounded-xl mb-4"
          filters={[
            {
              key: 'score',
              placeholder: 'Trạng thái SEO',
              value: scoreFilter,
              options: [
                { label: 'Đạt chuẩn (≥80đ)', value: 'good' },
                { label: 'Trung bình (50–79đ)', value: 'fair' },
                { label: 'Cần tối ưu (<50đ)', value: 'poor' },
              ],
            },
          ]}
          onChange={(patch) => {
            if ('q' in patch) setSearchText(patch.q || '');
            if ('score' in patch) setScoreFilter(patch.score);
          }}
          search={{ placeholder: 'Tìm theo tên, slug, meta title...', defaultValue: searchText }}
        />

        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          items={[
            {
              key: 'page',
              label: (
                <span className="flex items-center gap-1.5 font-semibold">
                  <GlobalOutlined /> Trang tĩnh ({pages.length})
                </span>
              ),
              children: (
                <Table
                  size="small"
                  loading={loading}
                  rowKey="pageKey"
                  dataSource={filteredPages}
                  className="admin-table"
                  pagination={false}
                  columns={[
                    {
                      title: 'Trang',
                      key: 'pageName',
                      render: (_: any, r: SeoPageDTO) => (
                        <div>
                          <div className="font-semibold text-[#0c2236]">{r.pageName}</div>
                          <code className="text-xs text-[#0a4d8c]">{r.path}</code>
                        </div>
                      ),
                    },
                    {
                      title: 'Meta Title',
                      dataIndex: 'metaTitle',
                      render: (t: string) => <span className="line-clamp-1 text-xs">{t || '—'}</span>,
                    },
                    {
                      title: 'Từ khóa chính',
                      dataIndex: 'focusKeyword',
                      render: (k: string) => (k ? <Tag color="blue">{k}</Tag> : <span className="text-xs text-[#94a3b8]">—</span>),
                    },
                    {
                      title: 'Schema / Index',
                      key: 'tech',
                      render: (_: any, r: SeoPageDTO) => (
                        <Space size={4}>
                          <Tag>{r.schemaType}</Tag>
                          {r.noIndex ? <Tag color="red">NoIndex</Tag> : <Tag color="green">Index</Tag>}
                        </Space>
                      ),
                    },
                    {
                      title: 'Trạng thái SEO',
                      dataIndex: 'seoScore',
                      render: (s: number) => <SeoScoreBadge score={s} />,
                    },
                    {
                      title: 'Thao tác',
                      align: 'right' as const,
                      render: (_: any, r: SeoPageDTO) => (
                        <Space>
                          <Button size="small" icon={<EyeOutlined />} onClick={() => window.open(r.path, '_blank')} />
                          <Button size="small" type="primary" ghost icon={<EditOutlined />} onClick={() => openPageModal(r)}>
                            Cấu hình SEO
                          </Button>
                        </Space>
                      ),
                    },
                  ]}
                />
              ),
            },
            {
              key: 'category',
              label: (
                <span className="flex items-center gap-1.5 font-semibold">
                  <AppstoreOutlined /> Danh mục ({categories.length})
                </span>
              ),
              children: (
                <Table
                  size="small"
                  loading={loading}
                  rowKey="id"
                  dataSource={filteredCategories}
                  className="admin-table"
                  pagination={{ pageSize: 10 }}
                  columns={[
                    {
                      title: 'Danh mục',
                      key: 'name',
                      render: (_: any, r: any) => (
                        <div>
                          <div className="font-semibold text-[#0c2236]">{r.name}</div>
                          <code className="text-xs text-[#0a4d8c]">/san-pham/danh-muc/{r.slug}</code>
                        </div>
                      ),
                    },
                    {
                      title: 'Meta Title',
                      key: 'mt',
                      render: (_: any, r: any) => (
                        <span className="text-xs line-clamp-1">{r.seoData?.metaTitle || r.name}</span>
                      ),
                    },
                    {
                      title: 'Từ khóa chính',
                      key: 'fk',
                      render: (_: any, r: any) =>
                        r.seoData?.focusKeyword ? (
                          <Tag color="blue">{r.seoData.focusKeyword}</Tag>
                        ) : (
                          <span className="text-xs text-[#94a3b8]">Chưa đặt</span>
                        ),
                    },
                    {
                      title: 'Trạng thái SEO',
                      dataIndex: 'seoScore',
                      render: (s: number) => <SeoScoreBadge score={s} />,
                    },
                    {
                      title: 'Thao tác',
                      align: 'right' as const,
                      render: (_: any, r: any) => (
                        <Space>
                          <Button
                            size="small"
                            icon={<EyeOutlined />}
                            onClick={() => window.open(`/san-pham/danh-muc/${r.slug}`, '_blank')}
                          />
                          <Button
                            size="small"
                            type="primary"
                            ghost
                            icon={<EditOutlined />}
                            onClick={() => openEntityModal('category', r)}
                          >
                            Tối ưu SEO
                          </Button>
                        </Space>
                      ),
                    },
                  ]}
                />
              ),
            },
            {
              key: 'product',
              label: (
                <span className="flex items-center gap-1.5 font-semibold">
                  <ShoppingOutlined /> Sản phẩm ({products.length})
                </span>
              ),
              children: (
                <Table
                  size="small"
                  loading={loading}
                  rowKey="id"
                  dataSource={filteredProducts}
                  className="admin-table"
                  pagination={{ pageSize: 10 }}
                  columns={[
                    {
                      title: 'Sản phẩm',
                      key: 'name',
                      render: (_: any, r: any) => (
                        <div className="flex items-center gap-3">
                          <img src={r.image || '/images/default-product.svg'} alt={r.name} className="w-10 h-10 rounded-lg object-contain bg-[#f8fafc] border" />
                          <div>
                            <div className="font-semibold text-[#0c2236]">{r.name}</div>
                            <code className="text-xs text-[#0a4d8c]">/san-pham/{r.slug}</code>
                          </div>
                        </div>
                      ),
                    },
                    {
                      title: 'Meta Title',
                      key: 'mt',
                      render: (_: any, r: any) => (
                        <span className="text-xs line-clamp-1">{r.seoData?.metaTitle || r.name}</span>
                      ),
                    },
                    {
                      title: 'Từ khóa chính',
                      key: 'fk',
                      render: (_: any, r: any) =>
                        r.seoData?.focusKeyword ? (
                          <Tag color="blue">{r.seoData.focusKeyword}</Tag>
                        ) : (
                          <span className="text-xs text-[#94a3b8]">Chưa đặt</span>
                        ),
                    },
                    {
                      title: 'Trạng thái SEO',
                      dataIndex: 'seoScore',
                      render: (s: number) => <SeoScoreBadge score={s} />,
                    },
                    {
                      title: 'Thao tác',
                      align: 'right' as const,
                      render: (_: any, r: any) => (
                        <Space>
                          <Button
                            size="small"
                            icon={<EyeOutlined />}
                            onClick={() => window.open(`/san-pham/${r.slug}`, '_blank')}
                          />
                          <Button
                            size="small"
                            type="primary"
                            ghost
                            icon={<EditOutlined />}
                            onClick={() => openEntityModal('product', r)}
                          >
                            Tối ưu SEO
                          </Button>
                        </Space>
                      ),
                    },
                  ]}
                />
              ),
            },
            {
              key: 'article',
              label: (
                <span className="flex items-center gap-1.5 font-semibold">
                  <FileTextOutlined /> Bài viết ({articles.length})
                </span>
              ),
              children: (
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
                        <div>
                          <div className="font-semibold text-[#0c2236] line-clamp-1">{r.title}</div>
                          <code className="text-xs text-[#0a4d8c]">/bai-viet/{r.slug}</code>
                        </div>
                      ),
                    },
                    {
                      title: 'Chuyên mục',
                      dataIndex: 'category',
                      render: (c: string) => <Tag>{c}</Tag>,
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
                        <Button
                          size="small"
                          type="primary"
                          ghost
                          icon={<EditOutlined />}
                          onClick={() => router.push(`/admin/seo/articles?edit=${r.id}`)}
                        >
                          Mở trình tối ưu SEO
                        </Button>
                      ),
                    },
                  ]}
                />
              ),
            },
          ]}
        />
      </Card>

      <Modal
        title={
          <div className="flex items-center justify-between pr-8 flex-wrap gap-2">
            <span className="font-semibold text-lg text-[#0c2236]">
              Cấu hình SEO:{' '}
              {modalTarget?.kind === 'page'
                ? modalTarget.record.pageName
                : modalTarget?.record.name}
            </span>
            <Button
              type="primary"
              ghost
              size="small"
              icon={<RobotOutlined />}
              loading={aiLoading}
              onClick={handleAiSuggest}
            >
              Gợi ý bằng Gemini AI
            </Button>
          </div>
        }
        open={Boolean(modalTarget)}
        onOk={handleSaveModal}
        onCancel={() => setModalTarget(null)}
        width={960}
        centered
        okText="Lưu cấu hình SEO"
        cancelText="Đóng"
        styles={{ body: { maxHeight: '78vh', overflowY: 'auto' } }}
      >
        <Form form={form} layout="vertical" className="mt-4 space-y-2">
          <SerpPreview
            title={watchMetaTitle}
            description={watchMetaDesc}
            url={previewUrl}
            ogTitle={watchOgTitle}
            ogDescription={watchOgDesc}
            ogImage={watchOgImage}
          />

          <Row gutter={16} className="mt-4">
            <Col xs={24} md={12}>
              <Form.Item name="focusKeyword" label="Từ khóa chính (Focus Keyword)">
                <Input placeholder="VD: thuốc tiêm thú y binovet" />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="secondaryKeywordsText" label="Từ khóa phụ (cách nhau dấu phẩy)">
                <Input placeholder="thuốc kháng sinh heo, dược thú y gmp-who" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item
                name="slug"
                label={modalTarget?.kind === 'page' ? 'Đường dẫn trang (Path)' : 'URL Slug'}
                rules={[{ required: true }]}
              >
                <Input
                  disabled={modalTarget?.kind === 'page'}
                  addonAfter={
                    modalTarget?.kind !== 'page' ? (
                      <span
                        className="cursor-pointer text-xs text-[#0a4d8c] font-semibold"
                        onClick={() =>
                          form.setFieldValue('slug', slugifyVietnamese(form.getFieldValue('metaTitle') || ''))
                        }
                      >
                        Tự tạo Slug
                      </span>
                    ) : undefined
                  }
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="canonicalUrl" label="Canonical URL (để trống nếu dùng URL mặc định)">
                <Input placeholder="https://binovet.com.vn/..." />
              </Form.Item>
            </Col>
          </Row>

          <Tabs
            items={[
              {
                key: 'vi',
                label: '🇻🇳 Tiếng Việt',
                forceRender: true,
                children: (
                  <>
                    <Form.Item
                      name="metaTitle"
                      label={`Meta Title (${watchMetaTitle.length}/65 ký tự)`}
                      rules={[{ required: true, message: 'Vui lòng nhập Meta Title' }]}
                    >
                      <Input placeholder="Tiêu đề hiển thị trên Google..." />
                    </Form.Item>
                    <Form.Item
                      name="metaDescription"
                      label={`Meta Description (${watchMetaDesc.length}/160 ký tự)`}
                    >
                      <Input.TextArea rows={3} placeholder="Mô tả ngắn hấp dẫn trên kết quả tìm kiếm..." />
                    </Form.Item>
                    <Form.Item name="keywords" label="Meta Keywords (VI)">
                      <Input placeholder="từ khóa 1, từ khóa 2..." />
                    </Form.Item>
                  </>
                ),
              },
              {
                key: 'en',
                label: '🇬🇧 English',
                forceRender: true,
                children: (
                  <>
                    <Form.Item name="metaTitleEn" label="Meta Title (EN)">
                      <Input placeholder="English SEO title..." />
                    </Form.Item>
                    <Form.Item name="metaDescriptionEn" label="Meta Description (EN)">
                      <Input.TextArea rows={3} placeholder="English meta description..." />
                    </Form.Item>
                    <Form.Item name="keywordsEn" label="Meta Keywords (EN)">
                      <Input placeholder="keyword 1, keyword 2..." />
                    </Form.Item>
                  </>
                ),
              },
              {
                key: 'og-schema',
                label: 'Open Graph & Schema Markup',
                forceRender: true,
                children: (
                  <>
                    <Row gutter={16}>
                      <Col xs={24} md={14}>
                        <Form.Item name="ogTitle" label="Open Graph Title (Facebook/Zalo)">
                          <Input />
                        </Form.Item>
                        <Form.Item name="ogDescription" label="Open Graph Description">
                          <Input.TextArea rows={3} />
                        </Form.Item>
                        {modalTarget?.kind !== 'page' && (
                          <Form.Item name="thumbnailAlt" label="ALT hình ảnh đại diện">
                            <Input placeholder="Mô tả hình ảnh chuẩn SEO..." />
                          </Form.Item>
                        )}
                      </Col>
                      <Col xs={24} md={10}>
                        <Form.Item name="ogImage" label="Ảnh Open Graph (1200x630)">
                          <ImageUpload label="Tải ảnh OG" aspectRatio="16/9" />
                        </Form.Item>
                      </Col>
                    </Row>
                    <Row gutter={16}>
                      <Col xs={24} md={12}>
                        <Form.Item name="schemaType" label="Loại Schema.org">
                          <Select
                            options={[
                              { label: 'WebPage', value: 'WebPage' },
                              { label: 'AboutPage', value: 'AboutPage' },
                              { label: 'ContactPage', value: 'ContactPage' },
                              { label: 'CollectionPage', value: 'CollectionPage' },
                              { label: 'Product', value: 'Product' },
                            ]}
                          />
                        </Form.Item>
                      </Col>
                      <Col xs={24} md={12}>
                        <Form.Item name="noIndex" label="Chặn lập chỉ mục (NoIndex)" valuePropName="checked">
                          <Switch checkedChildren="NoIndex" unCheckedChildren="Index" />
                        </Form.Item>
                      </Col>
                    </Row>
                    <Form.Item name="customSchemaJson" label="JSON-LD Schema tùy chỉnh (tùy chọn)">
                      <Input.TextArea rows={4} className="font-mono text-xs" placeholder='{"@context":"https://schema.org", ...}' />
                    </Form.Item>
                  </>
                ),
              },
            ]}
          />
        </Form>
      </Modal>
    </div>
  );
}

export default function SeoPagesPage() {
  return (
    <React.Suspense fallback={<div className="p-8 text-center text-gray-500">Đang tải dữ liệu...</div>}>
      <SeoPagesContent />
    </React.Suspense>
  );
}
