"use client";

import React, { useState, useMemo } from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { Table, Button, Space, Tag, Input, Modal, Form, Switch, Checkbox, Tooltip, Row, Col, App, DatePicker, Tabs } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, FileTextOutlined, CheckCircleOutlined, FormOutlined, StarOutlined, RobotOutlined } from '@ant-design/icons';
import AdminPageHeader from '@/components/admin/AdminPageHeader';
import AdminStatCard from '@/components/admin/AdminStatCard';
import AdminTableFilterBar from '@/components/admin/AdminTableFilterBar';
import dayjs from 'dayjs';
import 'dayjs/locale/vi';
import { motion } from 'framer-motion';
import { adminFetch } from '@/lib/api';
import { Article, ArticleSummary } from '@/types';
import CKEditor from '@/components/admin/CKEditor';
import ImageUpload from '@/components/admin/ImageUpload';
import { useAdminLoading } from '@/lib/AdminLoadingContext';
import { generateArticleFromTitleApi } from '@/lib/seo-ai-client';
import { slugifyVietnamese, stripHtmlToText } from '@/lib/seo-analyzer';

function AdminNewsPageContent() {
  const { modal, message } = App.useApp();
  const { setLoading: setGlobalLoading } = useAdminLoading();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = searchParams.get('q') || '';
  const page = parseInt(searchParams.get('page') || '1');
  const statusFilter = searchParams.get('status') || '';
  const featuredFilter = searchParams.get('featured') || '';

  const [allArticles, setAllArticles] = useState<ArticleSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingNews, setEditingNews] = useState<ArticleSummary | null>(null);
  const [form] = Form.useForm();
  const [aiGenerating, setAiGenerating] = useState(false);
  const [autoGenFromTitle, setAutoGenFromTitle] = useState(true);
  const lastAutoGenTitleRef = React.useRef('');

  // Load data from API
  const fetchData = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch('/api/data/articles?summary=1');
      const data = await res.json();
      setAllArticles(data || []);
    } catch (error) {
      message.error('Không thể tải dữ liệu');
    } finally {
      setLoading(false);
    }
  }, [message]);

  React.useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Derived news list
  const news = useMemo(() => {
    return allArticles.filter((a) => a.category === 'tin-noi-bo' || a.category === 'tin-nganh');
  }, [allArticles]);

  // Summary metrics (shown as stat cards)
  const stats = useMemo(() => ({
    total: news.length,
    published: news.filter((n) => !n.isDraft).length,
    draft: news.filter((n) => n.isDraft).length,
    featured: news.filter((n) => n.featured).length,
  }), [news]);

  // Derived filtered data
  const filteredData = useMemo(() => {
    return news.filter(item => {
      const matchesQuery =
        item.title.toLowerCase().includes(query.toLowerCase()) ||
        item.category.toLowerCase().includes(query.toLowerCase());
      const matchesStatus = !statusFilter || (statusFilter === 'draft' ? !!item.isDraft : !item.isDraft);
      const matchesFeatured = !featuredFilter || (featuredFilter === 'yes' ? !!item.featured : !item.featured);
      return matchesQuery && matchesStatus && matchesFeatured;
    });
  }, [news, query, statusFilter, featuredFilter]);

  const updateUrl = (params: Record<string, string | number | undefined>) => {
    const newSearchParams = new URLSearchParams(searchParams.toString());
    let resetPage = false;

    Object.entries(params).forEach(([key, value]) => {
      if (key === 'page') {
        newSearchParams.set('page', String(value));
      } else {
        if (value !== undefined && value !== '') newSearchParams.set(key, String(value));
        else newSearchParams.delete(key);
        resetPage = true; // Reset to page 1 on search/filter change
      }
    });
    if (resetPage) newSearchParams.set('page', '1');

    router.push(`${pathname}?${newSearchParams.toString()}`);
  };

  const columns = [
    {
      title: 'Bài viết',
      dataIndex: 'title',
      key: 'title',
      render: (text: string, record: any) => (
        <div className="flex items-center gap-4 py-1">
          <div className="w-16 h-12 bg-gray-100 rounded-lg overflow-hidden border border-gray-100 shrink-0 shadow-sm group-hover:shadow-md transition-all">
            <img src={record.thumbnail} alt={text} className="w-full h-full object-cover" />
          </div>
          <div>
            <div className="font-bold text-binovet-dark text-sm line-clamp-1">{text}</div>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">{record.publishDate}</span>
            </div>
          </div>
        </div>
      ),
    },
    {
      title: 'Nổi bật',
      key: 'featured',
      render: (_: any, record: ArticleSummary) => (
        <Switch
          checked={!!record.featured}
          size="small"
          onChange={(checked) => handleToggleFeatured(record, checked)}
        />
      ),
    },
    {
      title: 'Trạng thái',
      key: 'isDraft',
      render: (_: any, record: ArticleSummary) => (
        record.isDraft
          ? <Tag color="default" className="font-bold px-3 py-0.5 rounded-full uppercase text-[10px]">Bản nháp</Tag>
          : <Tag color="green" className="font-bold px-3 py-0.5 rounded-full uppercase text-[10px]">Đã đăng</Tag>
      ),
    },
    {
      title: 'Thao tác',
      key: 'action',
      align: 'right' as const,
      render: (_: any, record: any) => (
        <Space size="small">
          <Tooltip title="Chỉnh sửa">
            <Button
              icon={<EditOutlined />}
              type="text"
              className="text-blue-500 hover:bg-blue-50 w-9 h-9 flex items-center justify-center rounded-xl transition-all"
              onClick={() => handleEdit(record)}
            />
          </Tooltip>
          <Tooltip title="Xóa">
            <Button
              icon={<DeleteOutlined />}
              type="text"
              danger
              className="hover:bg-red-50 w-9 h-9 flex items-center justify-center rounded-xl transition-all"
              onClick={() => handleDelete(record.id)}
            />
          </Tooltip>
        </Space>
      ),
    },
  ];

  const handleToggleFeatured = async (record: ArticleSummary, checked: boolean) => {
    setAllArticles((prev) => prev.map((a) => (a.id === record.id ? { ...a, featured: checked } : a)));
    try {
      const res = await adminFetch('/api/data/articles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update',
          data: { featured: checked },
          id: record.id.toString(),
        }),
      });
      if (!res.ok) throw new Error('Lỗi khi cập nhật');
      message.success(checked ? 'Đã bật nổi bật' : 'Đã tắt nổi bật');
    } catch (error: any) {
      setAllArticles((prev) => prev.map((a) => (a.id === record.id ? { ...a, featured: !checked } : a)));
      message.error(error.message || 'Lỗi khi cập nhật');
    }
  };

  const handleEdit = async (record: ArticleSummary) => {
    setEditingNews(record);
    setIsModalOpen(true);
    form.resetFields();
    try {
      const res = await adminFetch(`/api/data/articles?id=${record.id}`);
      if (!res.ok) throw new Error('Không thể tải chi tiết bài viết');
      const full: Article = await res.json();
      form.setFieldsValue({
        ...full,
        publishDate: full.publishDate ? dayjs(full.publishDate, 'DD/MM/YYYY') : dayjs(),
      });
    } catch (error: any) {
      message.error(error.message || 'Không thể tải chi tiết bài viết');
    }
  };

  const handleDelete = (id: bigint) => {
    modal.confirm({
      title: 'Xác nhận xóa',
      content: 'Bạn có chắc chắn muốn xóa bài viết này không?',
      okText: 'Xóa',
      okType: 'danger',
      cancelText: 'Hủy',
      onOk: async () => {
        setGlobalLoading(true);
        try {
          const res = await adminFetch('/api/data/articles', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'delete',
              id: id.toString()
            }),
          });
          if (res.ok) {
            await fetchData();
            message.success('Đã xóa bài viết thành công');
          } else {
            const errorData = await res.json();
            throw new Error(errorData.error || 'Lỗi khi xóa dữ liệu');
          }
        } catch (error: any) {
          message.error(error.message || 'Lỗi khi xóa dữ liệu');
        } finally {
          setGlobalLoading(false);
        }
      },
    });
  };

  const handleAdd = () => {
    setEditingNews(null);
    lastAutoGenTitleRef.current = '';
    form.resetFields();
    form.setFieldsValue({
      publishDate: dayjs(),
    });
    setIsModalOpen(true);
  };

  const handleAiGenerateContent = async (
    titleOverride?: string,
    opts?: { silent?: boolean; forceOverwrite?: boolean }
  ) => {
    const targetTitle = (titleOverride ?? form.getFieldValue('title') ?? '').trim();
    if (!targetTitle) {
      if (!opts?.silent) message.warning('Vui lòng nhập tiêu đề bài viết trước');
      return;
    }

    lastAutoGenTitleRef.current = targetTitle;
    setAiGenerating(true);
    if (!opts?.silent) {
      message.loading({ content: 'AI đang tạo nội dung chi tiết từ tiêu đề...', key: 'news_ai_gen', duration: 0 });
    }
    try {
      const draft = await generateArticleFromTitleApi({
        title: targetTitle,
        category: form.getFieldValue('category') || 'tin-nganh',
        wordCount: 1200,
        language: 'vi',
      });
      const currentExcerpt = String(form.getFieldValue('excerpt') || '').trim();
      const currentContent = stripHtmlToText(String(form.getFieldValue('content') || ''));

      form.setFieldsValue({
        excerpt: opts?.forceOverwrite || !currentExcerpt ? draft.excerpt : currentExcerpt,
        content: opts?.forceOverwrite || !currentContent ? draft.content : form.getFieldValue('content'),
      });
      message.success({ content: 'AI đã tạo xong Nội dung chi tiết!', key: 'news_ai_gen' });
    } catch (e: any) {
      if (opts?.silent) {
        message.info({ content: e?.message || 'Không thể tự tạo nội dung AI', key: 'news_ai_gen' });
      } else {
        message.error({ content: e?.message || 'Lỗi tạo nội dung bằng AI', key: 'news_ai_gen' });
      }
    } finally {
      setAiGenerating(false);
    }
  };

  const handleModalOk = () => {
    form.validateFields().then(async (values) => {
      const formattedValues = {
        ...values,
        publishDate: values.publishDate ? values.publishDate.format('DD/MM/YYYY') : dayjs().format('DD/MM/YYYY'),
      };

      const action = editingNews ? 'update' : 'create';

      // Save to API
      setGlobalLoading(true);
      try {
        const res = await adminFetch('/api/data/articles', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action,
            data: {
              ...formattedValues,
              slug: values.slug || slugifyVietnamese(values.title || ''),
            },
            id: editingNews?.id.toString()
          }),
        });

        if (res.ok) {
          await fetchData();
          message.success(editingNews ? 'Cập nhật thành công' : 'Thêm mới thành công');
          setIsModalOpen(false);
        } else {
          const errorData = await res.json();
          throw new Error(errorData.error || 'Lỗi khi lưu dữ liệu');
        }
      } catch (error: any) {
        message.error(error.message || 'Lỗi khi lưu dữ liệu');
      } finally {
        setGlobalLoading(false);
      }
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6 pb-0"
    >
      <AdminPageHeader
        title="Quản lý Tin tức"
        breadcrumbItems={[
          { title: 'Admin', href: '/admin' },
          { title: 'Quản lý Tin tức' },
        ]}
      />

      <Row gutter={[20, 20]}>
        <Col xs={24} sm={12} lg={6}>
          <AdminStatCard
            index={0}
            label="Tổng bài viết"
            value={stats.total}
            valueColor="#0a4d8c"
            tileBg="#eaf1f9"
            icon={<FileTextOutlined />}
          />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <AdminStatCard
            index={1}
            label="Đã đăng"
            value={stats.published}
            valueColor="#16a34a"
            tileBg="#e7f6ec"
            icon={<CheckCircleOutlined />}
          />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <AdminStatCard
            index={2}
            label="Bản nháp"
            value={stats.draft}
            valueColor="#64748b"
            tileBg="#eef2f6"
            icon={<FormOutlined />}
          />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <AdminStatCard
            index={3}
            label="Nổi bật"
            value={stats.featured}
            valueColor="#d9531f"
            tileBg="#f9ece4"
            icon={<StarOutlined />}
          />
        </Col>
      </Row>

      <div className="bg-white overflow-hidden shadow-lg shadow-gray-200/50 border border-gray-100 rounded-2xl">
        <AdminTableFilterBar
          filters={[
            {
              key: 'status',
              placeholder: 'Trạng thái',
              value: statusFilter || undefined,
              options: [
                { label: 'Đã đăng', value: 'published' },
                { label: 'Bản nháp', value: 'draft' },
              ],
            },
            {
              key: 'featured',
              placeholder: 'Nổi bật',
              value: featuredFilter || undefined,
              options: [
                { label: 'Nổi bật', value: 'yes' },
                { label: 'Thường', value: 'no' },
              ],
            },
          ]}
          onChange={(patch) => updateUrl(patch)}
          search={{ defaultValue: query }}
          primaryAction={{
            label: 'Thêm tin tức mới',
            onClick: handleAdd,
            icon: <PlusOutlined />
          }}
        />
        <Table size="small" sticky
          columns={columns}
          dataSource={filteredData}
          rowKey="id"
          loading={loading}
          pagination={{
            current: page,
            pageSize: 8,
            className: "p-6 border-t border-gray-50",
            onChange: (p) => updateUrl({ page: p })
          }}
          className="admin-table"
        />
      </div>

      <Modal
        title={
          <div className="flex items-center gap-3 px-2">
            <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center text-primary">
              {editingNews ? <EditOutlined /> : <PlusOutlined />}
            </div>
            <span className="text-2xl font-semibold tracking-tight text-[#0c2236]">
              {editingNews ? 'Chỉnh sửa tin tức' : 'Thêm tin tức mới'}
            </span>
          </div>
        }
        open={isModalOpen}
        onOk={handleModalOk}
        onCancel={() => setIsModalOpen(false)}
        width={900}
        styles={{
          body: {
            maxHeight: '80vh',
            overflowY: 'auto',
            overflowX: 'hidden',
          },
        }}
        centered
        okText={editingNews ? "Cập nhật bài viết" : "Thêm mới bài viết"}
        cancelText="Hủy bỏ"
        okButtonProps={{ className: "rounded-xl h-11 px-8 font-semibold uppercase tracking-wide text-[11px] border-none shadow-lg shadow-primary/20" }}
        cancelButtonProps={{ className: "rounded-xl h-11 px-8 font-semibold uppercase tracking-wide text-[11px]" }}
      >
        <Form
          form={form}
          layout="vertical"
          className="mt-6 px-4"
        >
          {/* News is a single flat section now — no internal/industry split.
              Category is fixed so the public feed keeps picking the article up. */}
          <Form.Item name="category" initialValue="tin-noi-bo" hidden>
            <Input />
          </Form.Item>
          <Row gutter={24}>
            <Col span={16}>
              <Form.Item
                name="publishDate"
                label="Ngày đăng bài"
                rules={[{ required: true, message: 'Vui lòng chọn ngày đăng' }]}
              >
                <DatePicker className="w-full rounded-xl" format="DD/MM/YYYY" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="featured"
                label="Nổi bật"
                initialValue={false}
                valuePropName="checked"
              >
                <Switch checkedChildren="ON" unCheckedChildren="OFF" />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            name="thumbnail"
            label="Hình ảnh bài viết"
          >
            <ImageUpload label="Chọn ảnh đại diện" aspectRatio="16/9" />
          </Form.Item>

          <Tabs
            items={[
              {
                key: 'vi',
                label: '🇻🇳 Tiếng Việt',
                forceRender: true,
                children: (
                  <>
                    <Form.Item
                      name="title"
                      label={
                        <div className="flex items-center justify-between gap-2 w-full flex-wrap">
                          <span>Tiêu đề bài viết</span>
                          <Space size={8}>
                            {!editingNews && (
                              <span className="inline-flex items-center gap-1.5 text-[11px] font-normal text-gray-500">
                                <Switch
                                  size="small"
                                  checked={autoGenFromTitle}
                                  onChange={setAutoGenFromTitle}
                                />
                                Tự gen AI khi nhập xong tiêu đề
                              </span>
                            )}
                            <Button
                              size="small"
                              type="primary"
                              ghost
                              icon={<RobotOutlined />}
                              loading={aiGenerating}
                              onClick={() => handleAiGenerateContent(undefined, { forceOverwrite: true })}
                            >
                              AI viết nội dung từ tiêu đề
                            </Button>
                          </Space>
                        </div>
                      }
                      rules={[{ required: true, message: 'Vui lòng nhập tiêu đề' }]}
                    >
                      <Input
                        className="rounded-xl py-2 font-bold"
                        placeholder="Nhập tiêu đề tin tức..."
                        onBlur={(e) => {
                          const val = e.target.value.trim();
                          const related = e.relatedTarget as HTMLElement | null;
                          if (related?.closest('button[type="button"], .ant-btn')) return;
                          if (
                            !editingNews &&
                            autoGenFromTitle &&
                            !aiGenerating &&
                            val.length >= 8 &&
                            !stripHtmlToText(form.getFieldValue('content') || '') &&
                            lastAutoGenTitleRef.current !== val
                          ) {
                            handleAiGenerateContent(val, { silent: true });
                          }
                        }}
                      />
                    </Form.Item>

                    <Form.Item
                      name="excerpt"
                      label="Mô tả ngắn (Trích dẫn)"
                    >
                      <Input.TextArea autoSize={{ minRows: 6, maxRows: 12 }} className="rounded-xl p-3" placeholder="Nhập đoạn mô tả ngắn cho bài viết..." />
                    </Form.Item>

                    <Form.Item
                      name="content"
                      label={
                        <div className="flex items-center justify-between gap-2 w-full">
                          <span>Nội dung chi tiết</span>
                          {aiGenerating && (
                            <span className="text-xs text-[#0a4d8c] font-medium">
                              AI đang viết nội dung chi tiết...
                            </span>
                          )}
                        </div>
                      }
                    >
                      <CKEditor placeholder="Nhập tiêu đề ở trên để AI tự gen hoặc nhập nội dung chi tiết bài viết..." />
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
                    <Form.Item
                      name="titleEn"
                      label="Tiêu đề (EN)"
                    >
                      <Input className="rounded-xl py-2 font-bold" placeholder="English title..." />
                    </Form.Item>

                    <Form.Item
                      name="excerptEn"
                      label="Mô tả ngắn (EN)"
                    >
                      <Input.TextArea autoSize={{ minRows: 6, maxRows: 12 }} className="rounded-xl p-3" placeholder="Short English excerpt..." />
                    </Form.Item>

                    <Form.Item
                      name="contentEn"
                      label="Nội dung (EN)"
                    >
                      <CKEditor placeholder="Start writing the English content..." />
                    </Form.Item>
                  </>
                ),
              },
            ]}
          />

          <Form.Item name="isDraft" valuePropName="checked" initialValue={false}>
            <Checkbox>Lưu nháp (không hiển thị ở trang người dùng)</Checkbox>
          </Form.Item>
        </Form>
      </Modal>
    </motion.div>
  );
}


export default function AdminNewsPage() {
  return (
    <React.Suspense fallback={<div className="p-8 text-center text-gray-500">Đang tải dữ liệu...</div>}>
      <AdminNewsPageContent />
    </React.Suspense>
  );
}
