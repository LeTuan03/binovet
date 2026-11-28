"use client";

import React, { useEffect, useState, useCallback } from 'react';
import {
  Tabs, Form, Input, Switch, Button, Card, Row, Col, Select, InputNumber, Space, App, Tag, Alert,
} from 'antd';
import {
  SaveOutlined,
  GlobalOutlined,
  CodeOutlined,
  FileTextOutlined,
  LinkOutlined,
  PlusOutlined,
  DeleteOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import AdminPageHeader from '@/components/admin/AdminPageHeader';
import ImageUpload from '@/components/admin/ImageUpload';
import { adminFetch } from '@/lib/api';
import { useAdminLoading } from '@/lib/AdminLoadingContext';
import { SeoSettingsDTO } from '@/types/seo';

export default function SeoTechnicalPage() {
  const { message } = App.useApp();
  const { setLoading: setGlobalLoading } = useAdminLoading();
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<SeoSettingsDTO | null>(null);
  const [excludedInput, setExcludedInput] = useState('');

  const fetchSettings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch('/api/admin/seo/settings');
      if (!res.ok) throw new Error('Không thể tải cấu hình SEO kỹ thuật');
      const data: SeoSettingsDTO = await res.json();
      setSettings(data);
      form.setFieldsValue(data);
      setExcludedInput((data.sitemapConfig?.excludedPaths || []).join('\n'));
    } catch (e: any) {
      message.error(e.message || 'Lỗi tải dữ liệu');
    } finally {
      setLoading(false);
    }
  }, [form, message]);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      const excludedPaths = excludedInput
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);

      const payload = {
        ...values,
        sitemapConfig: {
          ...(values.sitemapConfig || {}),
          excludedPaths,
        },
      };

      setGlobalLoading(true);
      const res = await adminFetch('/api/admin/seo/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Lỗi lưu cấu hình');
      setSettings(data.settings);
      message.success('Đã lưu cấu hình Technical SEO!');
    } catch (e: any) {
      if (e?.errorFields) return;
      message.error(e.message || 'Lỗi lưu cấu hình');
    } finally {
      setGlobalLoading(false);
    }
  };

  const resetDefaultRobots = () => {
    const baseUrl = (form.getFieldValue('siteUrl') || 'https://binovet.com.vn').replace(/\/+$/, '');
    form.setFieldValue(
      'robotsTxt',
      `User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /api/\n\nSitemap: ${baseUrl}/sitemap.xml`
    );
    message.info('Đã khôi phục nội dung Robots.txt chuẩn mặc định (bấm Lưu để áp dụng)');
  };

  return (
    <div className="space-y-6 pb-8">
      <AdminPageHeader
        title="Sitemap.xml, Robots.txt, Canonical & Schema"
        breadcrumbItems={[
          { title: 'SEO & AI', href: '/admin/seo' },
          { title: 'Technical SEO' },
        ]}
        extra={
          <Space>
            <Button icon={<LinkOutlined />} onClick={() => window.open('/sitemap.xml', '_blank')}>
              Xem /sitemap.xml
            </Button>
            <Button icon={<LinkOutlined />} onClick={() => window.open('/robots.txt', '_blank')}>
              Xem /robots.txt
            </Button>
            <Button type="primary" icon={<SaveOutlined />} onClick={handleSave}>
              Lưu tất cả cấu hình
            </Button>
          </Space>
        }
      />

      <Card loading={loading} className="rounded-2xl border-[#eef1f5]">
        <Form form={form} layout="vertical">
          <Tabs
            items={[
              {
                key: 'sitemap',
                label: (
                  <span className="flex items-center gap-2 font-semibold">
                    <GlobalOutlined /> Sitemap.xml
                  </span>
                ),
                children: (
                  <div className="space-y-6 pt-2">
                    <Alert
                      type="info"
                      showIcon
                      message="Sitemap.xml tự động cập nhật theo cơ sở dữ liệu"
                      description="Các bài viết nháp (Draft) hoặc trang/sản phẩm bật chế độ NoIndex sẽ tự động bị loại khỏi Sitemap.xml."
                      className="rounded-xl"
                    />

                    <Row gutter={24}>
                      <Col xs={24} md={12}>
                        <Form.Item name={['sitemapConfig', 'enabled']} label="Bật Sitemap.xml động" valuePropName="checked">
                          <Switch checkedChildren="BẬT" unCheckedChildren="TẮT" />
                        </Form.Item>
                      </Col>
                      <Col xs={24} md={12}>
                        <Form.Item
                          name={['sitemapConfig', 'includeEnglishLocale']}
                          label="Bao gồm URL phiên bản Tiếng Anh (/en/...)"
                          valuePropName="checked"
                        >
                          <Switch checkedChildren="CÓ" unCheckedChildren="KHÔNG" />
                        </Form.Item>
                      </Col>
                    </Row>

                    <Row gutter={16}>
                      <Col xs={12} md={6}>
                        <Form.Item name={['sitemapConfig', 'includeStatic']} label="Trang tĩnh" valuePropName="checked">
                          <Switch />
                        </Form.Item>
                      </Col>
                      <Col xs={12} md={6}>
                        <Form.Item name={['sitemapConfig', 'includeCategories']} label="Danh mục sản phẩm" valuePropName="checked">
                          <Switch />
                        </Form.Item>
                      </Col>
                      <Col xs={12} md={6}>
                        <Form.Item name={['sitemapConfig', 'includeProducts']} label="Trang Sản phẩm" valuePropName="checked">
                          <Switch />
                        </Form.Item>
                      </Col>
                      <Col xs={12} md={6}>
                        <Form.Item name={['sitemapConfig', 'includeArticles']} label="Bài viết & Cẩm nang" valuePropName="checked">
                          <Switch />
                        </Form.Item>
                      </Col>
                    </Row>

                    <Form.Item
                      label="Danh sách đường dẫn loại trừ khỏi Sitemap (mỗi dòng 1 path, vd: /thu-vien)"
                    >
                      <Input.TextArea
                        rows={4}
                        value={excludedInput}
                        onChange={(e) => setExcludedInput(e.target.value)}
                        placeholder="/lien-he-noi-bo&#10;/trang-an"
                      />
                    </Form.Item>

                    <div>
                      <div className="font-semibold text-sm text-[#0c2236] mb-3">
                        URL bổ sung thủ công (Custom URLs)
                      </div>
                      <Form.List name={['sitemapConfig', 'customUrls']}>
                        {(fields, { add, remove }) => (
                          <div className="space-y-3">
                            {fields.map(({ key, name, ...restField }) => (
                              <Row key={key} gutter={12} align="middle">
                                <Col xs={24} md={11}>
                                  <Form.Item {...restField} name={[name, 'url']} className="mb-0" rules={[{ required: true, message: 'Nhập URL' }]}>
                                    <Input placeholder="/trang-khuyen-mai hoặc https://..." />
                                  </Form.Item>
                                </Col>
                                <Col xs={10} md={5}>
                                  <Form.Item {...restField} name={[name, 'changeFrequency']} className="mb-0" initialValue="weekly">
                                    <Select
                                      options={[
                                        { label: 'Daily', value: 'daily' },
                                        { label: 'Weekly', value: 'weekly' },
                                        { label: 'Monthly', value: 'monthly' },
                                      ]}
                                    />
                                  </Form.Item>
                                </Col>
                                <Col xs={10} md={5}>
                                  <Form.Item {...restField} name={[name, 'priority']} className="mb-0" initialValue={0.6}>
                                    <InputNumber min={0.1} max={1} step={0.1} className="w-full" placeholder="Priority" />
                                  </Form.Item>
                                </Col>
                                <Col xs={4} md={3}>
                                  <Button danger icon={<DeleteOutlined />} onClick={() => remove(name)} />
                                </Col>
                              </Row>
                            ))}
                            <Button type="dashed" icon={<PlusOutlined />} onClick={() => add()}>
                              Thêm URL vào Sitemap
                            </Button>
                          </div>
                        )}
                      </Form.List>
                    </div>
                  </div>
                ),
              },
              {
                key: 'robots',
                label: (
                  <span className="flex items-center gap-2 font-semibold">
                    <FileTextOutlined /> Robots.txt
                  </span>
                ),
                children: (
                  <div className="space-y-4 pt-2">
                    <div className="flex justify-between items-center flex-wrap gap-2">
                      <div className="text-xs text-[#64748b]">
                        Nội dung này được phục vụ trực tiếp tại <code>/robots.txt</code> cho Googlebot và các công cụ tìm kiếm.
                      </div>
                      <Button icon={<ReloadOutlined />} size="small" onClick={resetDefaultRobots}>
                        Khôi phục mặc định
                      </Button>
                    </div>
                    <Form.Item name="robotsTxt" label="Nội dung file Robots.txt">
                      <Input.TextArea
                        rows={10}
                        className="font-mono text-sm rounded-xl"
                        placeholder="User-agent: *&#10;Allow: /&#10;Disallow: /admin/"
                      />
                    </Form.Item>
                  </div>
                ),
              },
              {
                key: 'canonical',
                label: (
                  <span className="flex items-center gap-2 font-semibold">
                    <LinkOutlined /> Canonical &amp; Open Graph mặc định
                  </span>
                ),
                children: (
                  <div className="space-y-4 pt-2">
                    <Row gutter={24}>
                      <Col xs={24} md={12}>
                        <Form.Item
                          name="siteUrl"
                          label="Domain chính (Base Canonical URL)"
                          rules={[{ required: true, message: 'Vui lòng nhập domain chính' }]}
                        >
                          <Input placeholder="https://binovet.com.vn" />
                        </Form.Item>
                      </Col>
                      <Col xs={24} md={12}>
                        <Form.Item name="siteName" label="Tên thương hiệu (OG Site Name)">
                          <Input placeholder="BINOVET" />
                        </Form.Item>
                      </Col>
                    </Row>

                    <Form.Item name="defaultMetaTitle" label="Meta Title mặc định toàn site">
                      <Input />
                    </Form.Item>
                    <Form.Item name="defaultMetaDescription" label="Meta Description mặc định toàn site">
                      <Input.TextArea rows={3} />
                    </Form.Item>
                    <Form.Item name="defaultKeywords" label="Keywords mặc định (cách nhau bằng dấu phẩy)">
                      <Input />
                    </Form.Item>

                    <Row gutter={24}>
                      <Col xs={24} md={12}>
                        <Form.Item name="googleVerification" label="Google Search Console Verification Code">
                          <Input placeholder="Mã xác minh thẻ meta google-site-verification" />
                        </Form.Item>
                      </Col>
                      <Col xs={24} md={12}>
                        <Form.Item name="bingVerification" label="Bing Webmaster Verification Code (tùy chọn)">
                          <Input placeholder="msvalidate.01" />
                        </Form.Item>
                      </Col>
                    </Row>

                    <Form.Item name="defaultOgImage" label="Ảnh Open Graph mặc định (1200x630)">
                      <div className="max-w-sm">
                        <ImageUpload label="Tải ảnh OG mặc định" aspectRatio="16/9" />
                      </div>
                    </Form.Item>
                  </div>
                ),
              },
              {
                key: 'schema',
                label: (
                  <span className="flex items-center gap-2 font-semibold">
                    <CodeOutlined /> Schema Markup (JSON-LD)
                  </span>
                ),
                children: (
                  <div className="space-y-6 pt-2">
                    <Row gutter={24}>
                      <Col xs={24} md={8}>
                        <Form.Item name={['schemaConfig', 'organizationEnabled']} label="Bật Organization Schema" valuePropName="checked">
                          <Switch />
                        </Form.Item>
                      </Col>
                      <Col xs={24} md={8}>
                        <Form.Item name={['schemaConfig', 'localBusinessEnabled']} label="Bật LocalBusiness Schema" valuePropName="checked">
                          <Switch />
                        </Form.Item>
                      </Col>
                      <Col xs={24} md={8}>
                        <Form.Item name={['schemaConfig', 'websiteEnabled']} label="Bật WebSite SearchAction Schema" valuePropName="checked">
                          <Switch />
                        </Form.Item>
                      </Col>
                    </Row>

                    <Card size="small" title="Thông tin Organization Schema" className="bg-[#fbfcfe] rounded-xl">
                      <Row gutter={16}>
                        <Col xs={24} md={12}>
                          <Form.Item name={['schemaConfig', 'organization', 'name']} label="Tên tổ chức">
                            <Input placeholder="BINOVET" />
                          </Form.Item>
                        </Col>
                        <Col xs={24} md={12}>
                          <Form.Item name={['schemaConfig', 'organization', 'alternateName']} label="Tên pháp lý / Tên khác">
                            <Input placeholder="BIOTECHNOLOGY VETERINARY.,J.S.C" />
                          </Form.Item>
                        </Col>
                        <Col xs={24} md={12}>
                          <Form.Item name={['schemaConfig', 'organization', 'phone']} label="Hotline Schema">
                            <Input />
                          </Form.Item>
                        </Col>
                        <Col xs={24} md={12}>
                          <Form.Item name={['schemaConfig', 'organization', 'email']} label="Email Schema">
                            <Input />
                          </Form.Item>
                        </Col>
                        <Col xs={24} md={12}>
                          <Form.Item name={['schemaConfig', 'organization', 'facebook']} label="Facebook URL">
                            <Input />
                          </Form.Item>
                        </Col>
                        <Col xs={24} md={12}>
                          <Form.Item name={['schemaConfig', 'organization', 'youtube']} label="YouTube URL">
                            <Input />
                          </Form.Item>
                        </Col>
                        <Col span={24}>
                          <Form.Item name={['schemaConfig', 'organization', 'description']} label="Mô tả tổ chức">
                            <Input.TextArea rows={2} />
                          </Form.Item>
                        </Col>
                      </Row>
                    </Card>

                    <Card size="small" title="Thông tin LocalBusiness Schema" className="bg-[#fbfcfe] rounded-xl">
                      <Row gutter={16}>
                        <Col xs={24} md={12}>
                          <Form.Item name={['schemaConfig', 'localBusiness', 'name']} label="Tên cơ sở">
                            <Input />
                          </Form.Item>
                        </Col>
                        <Col xs={24} md={12}>
                          <Form.Item name={['schemaConfig', 'localBusiness', 'telephone']} label="Số điện thoại">
                            <Input />
                          </Form.Item>
                        </Col>
                        <Col xs={24} md={12}>
                          <Form.Item name={['schemaConfig', 'localBusiness', 'streetAddress']} label="Địa chỉ">
                            <Input />
                          </Form.Item>
                        </Col>
                        <Col xs={24} md={12}>
                          <Form.Item name={['schemaConfig', 'localBusiness', 'addressLocality']} label="Tỉnh / Thành phố">
                            <Input />
                          </Form.Item>
                        </Col>
                      </Row>
                    </Card>

                    {settings && (
                      <div>
                        <Tag color="blue" className="mb-2">Preview JSON-LD Organization đang xuất ra HTML</Tag>
                        <pre className="p-4 rounded-xl bg-[#072e57] text-[#e2e8f0] text-xs overflow-x-auto">
                          {JSON.stringify(settings.schemaConfig, null, 2)}
                        </pre>
                      </div>
                    )}
                  </div>
                ),
              },
            ]}
          />
        </Form>
      </Card>
    </div>
  );
}

