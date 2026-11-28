"use client";

import React, { useEffect, useState, useCallback } from 'react';
import { Card, Col, Row, Table, Tag, Button, Progress, Alert, App } from 'antd';
import {
  LineChartOutlined,
  CheckCircleOutlined,
  WarningOutlined,
  RobotOutlined,
  GlobalOutlined,
  FileSearchOutlined,
  CodeOutlined,
  ArrowRightOutlined,
  ApiOutlined,
  ScheduleOutlined,
} from '@ant-design/icons';
import { useRouter } from 'next/navigation';
import AdminPageHeader from '@/components/admin/AdminPageHeader';
import AdminStatCard from '@/components/admin/AdminStatCard';
import SeoScoreBadge from '@/components/admin/seo/SeoScoreBadge';
import { adminFetch } from '@/lib/api';

interface OverviewData {
  summary: {
    totalTracked: number;
    avgScore: number;
    optimizedCount: number;
    warningCount: number;
    poorCount: number;
    pagesCount: number;
    categoriesCount: number;
    productsCount: number;
    articlesCount: number;
    articlesOptimized: number;
    hasGeminiKey: boolean;
    aiProvider?: string;
    geminiModel: string;
  };
  needsAttention: Array<{
    id: string;
    type: 'page' | 'article' | 'product' | 'category';
    title: string;
    slug: string;
    score: number;
    focusKeyword?: string;
    issues: string[];
  }>;
}

export default function SeoOverviewPage() {
  const { message } = App.useApp();
  const router = useRouter();
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch('/api/admin/seo/overview');
      if (!res.ok) throw new Error('Không thể tải tổng quan SEO');
      setData(await res.json());
    } catch (e: any) {
      message.error(e.message || 'Lỗi tải dữ liệu SEO');
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const typeLabel: Record<string, { label: string; color: string }> = {
    page: { label: 'Trang tĩnh', color: 'blue' },
    category: { label: 'Danh mục', color: 'purple' },
    product: { label: 'Sản phẩm', color: 'cyan' },
    article: { label: 'Bài viết', color: 'orange' },
  };

  const handleOptimizeClick = (record: OverviewData['needsAttention'][number]) => {
    if (record.type === 'article') {
      router.push(`/admin/seo/articles?edit=${record.id}`);
    } else {
      router.push(`/admin/seo/pages?tab=${record.type}&id=${record.id}`);
    }
  };

  const summary = data?.summary;

  return (
    <div className="space-y-6 pb-8">
      <AdminPageHeader
        title="Tổng quan Phân hệ SEO & Gemini AI"
        breadcrumbItems={[{ title: 'SEO & AI', href: '/admin/seo' }, { title: 'Tổng quan' }]}
        extra={
          <div className="flex gap-2 flex-wrap">
            <Button
              icon={<ScheduleOutlined />}
              onClick={() => router.push('/admin/seo/auto-articles')}
            >
              Tự động &amp; Lên lịch bài
            </Button>
            <Button
              icon={<RobotOutlined />}
              onClick={() => router.push('/admin/seo/ai-assistant')}
            >
              Mở AI Studio
            </Button>
            <Button
              type="primary"
              icon={<FileSearchOutlined />}
              onClick={() => router.push('/admin/seo/articles?new=1')}
            >
              Viết bài chuẩn SEO
            </Button>
          </div>
        }
      />

      {!loading && summary && !summary.hasGeminiKey && (
        <Alert
          type="warning"
          showIcon
          message="Chưa cấu hình API Key AI (Groq / OpenRouter / Gemini)"
          description="Hãy nhập API Key Groq hoặc OpenRouter (miễn phí, không cần thẻ) để kích hoạt nghiên cứu từ khóa, tạo bài viết chuẩn SEO và tối ưu nội dung tự động."
          action={
            <Button size="small" type="primary" onClick={() => router.push('/admin/seo/settings')}>
              Cấu hình ngay
            </Button>
          }
          className="rounded-2xl"
        />
      )}

      <Row gutter={[20, 20]}>
        <Col xs={24} sm={12} lg={6}>
          <AdminStatCard
            index={0}
            label="Điểm SEO trung bình"
            value={`${summary?.avgScore ?? 0}/100`}
            valueColor="#0a4d8c"
            tileBg="#eaf1f9"
            icon={<LineChartOutlined />}
          />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <AdminStatCard
            index={1}
            label="Trang đạt chuẩn (≥80đ)"
            value={`${summary?.optimizedCount ?? 0}/${summary?.totalTracked ?? 0}`}
            valueColor="#16a34a"
            tileBg="#e7f6ec"
            icon={<CheckCircleOutlined />}
          />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <AdminStatCard
            index={2}
            label="Cần cải thiện (<80đ)"
            value={(summary?.warningCount ?? 0) + (summary?.poorCount ?? 0)}
            valueColor="#d9531f"
            tileBg="#f9ece4"
            icon={<WarningOutlined />}
          />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <AdminStatCard
            index={3}
            label={`Trợ lý AI (${(summary?.aiProvider || 'groq').toUpperCase()})`}
            value={summary?.hasGeminiKey ? 'Sẵn sàng' : 'Chưa kích hoạt'}
            valueColor={summary?.hasGeminiKey ? '#16a34a' : '#dc2626'}
            tileBg={summary?.hasGeminiKey ? '#e7f6ec' : '#fee2e2'}
            icon={<ApiOutlined />}
          />
        </Col>
      </Row>

      <Row gutter={[20, 20]}>
        <Col xs={24} md={8}>
          <Card
            hoverable
            onClick={() => router.push('/admin/seo/pages')}
            className="rounded-2xl border-[#eef1f5] h-full"
          >
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 rounded-xl bg-[#eaf1f9] text-[#0a4d8c] flex items-center justify-center text-lg shrink-0">
                <GlobalOutlined />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-[#0c2236] text-base m-0">SEO Website &amp; Danh mục</h3>
                <p className="text-xs text-[#64748b] mt-1 mb-3">
                  Quản lý Meta Title, Meta Description, Keywords, Slug, Canonical &amp; OG cho {summary?.pagesCount ?? 0} trang tĩnh,{' '}
                  {summary?.categoriesCount ?? 0} danh mục và {summary?.productsCount ?? 0} sản phẩm.
                </p>
                <span className="text-xs font-semibold text-[#0a4d8c] inline-flex items-center gap-1">
                  Quản lý ngay <ArrowRightOutlined />
                </span>
              </div>
            </div>
          </Card>
        </Col>
        <Col xs={24} md={8}>
          <Card
            hoverable
            onClick={() => router.push('/admin/seo/articles')}
            className="rounded-2xl border-[#eef1f5] h-full"
          >
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 rounded-xl bg-[#f9ece4] text-[#d9531f] flex items-center justify-center text-lg shrink-0">
                <FileSearchOutlined />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-[#0c2236] text-base m-0">Quản lý Bài viết SEO</h3>
                <p className="text-xs text-[#64748b] mt-1 mb-3">
                  Phân tích mật độ từ khóa, cấu trúc Heading, ALT hình ảnh, FAQ Schema cho {summary?.articlesCount ?? 0} bài viết.
                </p>
                <span className="text-xs font-semibold text-[#d9531f] inline-flex items-center gap-1">
                  Tối ưu bài viết <ArrowRightOutlined />
                </span>
              </div>
            </div>
          </Card>
        </Col>
        <Col xs={24} md={8}>
          <Card
            hoverable
            onClick={() => router.push('/admin/seo/technical')}
            className="rounded-2xl border-[#eef1f5] h-full"
          >
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 rounded-xl bg-[#e7f6ec] text-[#16a34a] flex items-center justify-center text-lg shrink-0">
                <CodeOutlined />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-[#0c2236] text-base m-0">Sitemap, Robots &amp; Schema</h3>
                <p className="text-xs text-[#64748b] mt-1 mb-3">
                  Cấu hình Sitemap.xml động, Robots.txt, Canonical mặc định, Open Graph &amp; JSON-LD Schema toàn site.
                </p>
                <span className="text-xs font-semibold text-[#16a34a] inline-flex items-center gap-1">
                  Thiết lập kỹ thuật <ArrowRightOutlined />
                </span>
              </div>
            </div>
          </Card>
        </Col>
      </Row>

      <Card
        title="Trang & Bài viết cần ưu tiên tối ưu SEO"
        extra={
          <div className="flex items-center gap-3">
            <span className="text-xs text-[#64748b]">Tỷ lệ đạt chuẩn:</span>
            <Progress
              percent={
                summary && summary.totalTracked > 0
                  ? Math.round((summary.optimizedCount / summary.totalTracked) * 100)
                  : 0
              }
              size="small"
              style={{ width: 140 }}
            />
          </div>
        }
        className="rounded-2xl border-[#eef1f5]"
      >
        <Table
          size="small"
          loading={loading}
          dataSource={data?.needsAttention || []}
          rowKey={(r) => `${r.type}-${r.id}`}
          pagination={{ pageSize: 8 }}
          className="admin-table"
          columns={[
            {
              title: 'Loại',
              dataIndex: 'type',
              key: 'type',
              width: 110,
              render: (t: string) => {
                const cfg = typeLabel[t] || { label: t, color: 'default' };
                return <Tag color={cfg.color}>{cfg.label}</Tag>;
              },
            },
            {
              title: 'Trang / Bài viết / Sản phẩm',
              key: 'title',
              render: (_: any, r) => (
                <div>
                  <div className="font-semibold text-[#0c2236]">{r.title}</div>
                  <div className="text-xs text-[#94a3b8]">{r.slug}</div>
                </div>
              ),
            },
            {
              title: 'Từ khóa chính',
              dataIndex: 'focusKeyword',
              key: 'focusKeyword',
              render: (kw: string) =>
                kw ? <Tag color="blue">{kw}</Tag> : <span className="text-xs text-[#94a3b8] italic">Chưa đặt</span>,
            },
            {
              title: 'Điểm SEO',
              dataIndex: 'score',
              key: 'score',
              width: 160,
              render: (score: number) => <SeoScoreBadge score={score} />,
            },
            {
              title: 'Vấn đề cần cải thiện',
              dataIndex: 'issues',
              key: 'issues',
              render: (issues: string[]) => (
                <div className="flex flex-wrap gap-1">
                  {(issues || []).slice(0, 2).map((issue, idx) => (
                    <Tag key={idx} className="text-[11px] m-0">
                      {issue}
                    </Tag>
                  ))}
                  {issues && issues.length > 2 && (
                    <Tag className="text-[11px] m-0">+{issues.length - 2}</Tag>
                  )}
                </div>
              ),
            },
            {
              title: 'Thao tác',
              key: 'action',
              align: 'right' as const,
              render: (_: any, r) => (
                <Button size="small" type="primary" ghost onClick={() => handleOptimizeClick(r)}>
                  Tối ưu ngay
                </Button>
              ),
            },
          ]}
        />
      </Card>
    </div>
  );
}
