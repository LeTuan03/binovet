"use client";

import React, { useEffect, useState, useCallback } from 'react';
import {
  Card, Form, Input, AutoComplete, Button, Space, Tag, Alert, Table, App, Row, Col, Select, Switch, Tabs,
} from 'antd';
import {
  ApiOutlined,
  CheckCircleOutlined,
  KeyOutlined,
  SaveOutlined,
  ThunderboltOutlined,
  DeleteOutlined,
  ReloadOutlined,
  RobotOutlined,
} from '@ant-design/icons';
import AdminPageHeader from '@/components/admin/AdminPageHeader';
import { adminFetch } from '@/lib/api';
import { useAdminLoading } from '@/lib/AdminLoadingContext';
import { AiProvider, SeoSettingsDTO } from '@/types/seo';
import dayjs from 'dayjs';

const GROQ_PRESETS = [
  { label: 'openai/gpt-oss-120b (Mạnh nhất trên Groq Free Tier)', value: 'openai/gpt-oss-120b' },
  { label: 'openai/gpt-oss-20b (Siêu nhanh, nhẹ)', value: 'openai/gpt-oss-20b' },
  { label: 'qwen/qwen3.8-27b (Viết tiếng Việt & JSON rất tốt)', value: 'qwen/qwen3.8-27b' },
];

const OPENROUTER_PRESETS = [
  { label: 'openrouter/free (Tự động chọn model miễn phí khả dụng)', value: 'openrouter/free' },
  { label: 'google/gemma-4-31b-it:free (Miễn phí)', value: 'google/gemma-4-31b-it:free' },
  { label: 'qwen/qwen3.8-27b:free (Miễn phí)', value: 'qwen/qwen3.8-27b:free' },
  { label: 'meta-llama/llama-3.3-70b-instruct:free (Miễn phí)', value: 'meta-llama/llama-3.3-70b-instruct:free' },
];

const GEMINI_PRESETS = [
  { label: 'gemini-3.8-flash', value: 'gemini-3.8-flash' },
  { label: 'gemini-3.8-pro', value: 'gemini-3.8-pro' },
  { label: 'gemini-3.0-flash', value: 'gemini-3.0-flash' },
];

export default function AiSettingsPage() {
  const { message, modal } = App.useApp();
  const { setLoading: setGlobalLoading } = useAdminLoading();
  const [form] = Form.useForm();
  const [settings, setSettings] = useState<SeoSettingsDTO | null>(null);
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [testingProvider, setTestingProvider] = useState<AiProvider | null>(null);
  const [fetchingProvider, setFetchingProvider] = useState<AiProvider | null>(null);

  const [groqOptions, setGroqOptions] = useState(GROQ_PRESETS);
  const [orOptions, setOrOptions] = useState(OPENROUTER_PRESETS);
  const [geminiOptions, setGeminiOptions] = useState(GEMINI_PRESETS);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [sRes, lRes] = await Promise.all([
        adminFetch('/api/admin/seo/settings'),
        adminFetch('/api/admin/seo/ai'),
      ]);
      if (sRes.ok) {
        const sData: SeoSettingsDTO = await sRes.json();
        setSettings(sData);
        form.setFieldsValue({
          aiProvider: sData.aiProvider || 'groq',
          aiAutoFallback: sData.aiAutoFallback ?? true,
          groqModel: sData.groqModel || 'openai/gpt-oss-120b',
          openrouterModel: sData.openrouterModel || 'openrouter/free',
          geminiModel: sData.geminiModel || 'gemini-3.8-flash',
          geminiDefaultTone: sData.geminiDefaultTone,
          groqApiKey: '',
          openrouterApiKey: '',
          geminiApiKey: '',
        });
      }
      if (lRes.ok) {
        setLogs(await lRes.json());
      }
    } catch (e: any) {
      message.error(e.message || 'Lỗi tải cấu hình AI');
    } finally {
      setLoading(false);
    }
  }, [form, message]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      setGlobalLoading(true);
      const res = await adminFetch('/api/admin/seo/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          aiProvider: values.aiProvider,
          aiAutoFallback: Boolean(values.aiAutoFallback),
          groqModel: (values.groqModel || 'openai/gpt-oss-120b').trim(),
          openrouterModel: (values.openrouterModel || 'openrouter/free').trim(),
          geminiModel: (values.geminiModel || 'gemini-3.8-flash').trim().replace(/^models\//, ''),
          geminiDefaultTone: values.geminiDefaultTone,
          ...(values.groqApiKey?.trim() ? { groqApiKey: values.groqApiKey.trim() } : {}),
          ...(values.openrouterApiKey?.trim() ? { openrouterApiKey: values.openrouterApiKey.trim() } : {}),
          ...(values.geminiApiKey?.trim() ? { geminiApiKey: values.geminiApiKey.trim() } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Lỗi lưu cấu hình');
      setSettings(data.settings);
      form.setFieldsValue({ groqApiKey: '', openrouterApiKey: '', geminiApiKey: '' });
      message.success('Đã lưu cấu hình AI (Groq / OpenRouter / Gemini)!');
    } catch (e: any) {
      message.error(e.message || 'Không thể lưu cấu hình');
    } finally {
      setGlobalLoading(false);
    }
  };

  const handleFetchModels = async (provider: AiProvider) => {
    setFetchingProvider(provider);
    try {
      const keyField =
        provider === 'groq' ? 'groqApiKey' : provider === 'openrouter' ? 'openrouterApiKey' : 'geminiApiKey';
      const apiKey = form.getFieldValue(keyField);
      const res = await adminFetch('/api/admin/seo/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'list_models',
          provider,
          apiKey: apiKey?.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể tải danh sách model');

      const mapped = (data.models || []).map((m: { id: string; displayName: string }) => ({
        label: m.displayName && m.displayName !== m.id ? `${m.id} (${m.displayName})` : m.id,
        value: m.id,
      }));
      if (mapped.length === 0) {
        message.info('Không tìm thấy model phù hợp');
        return;
      }
      if (provider === 'groq') setGroqOptions(mapped);
      else if (provider === 'openrouter') setOrOptions(mapped);
      else setGeminiOptions(mapped);
      message.success(`Đã tải ${mapped.length} model khả dụng từ ${provider.toUpperCase()}!`);
    } catch (e: any) {
      message.error(e.message || 'Lỗi tải danh sách model');
    } finally {
      setFetchingProvider(null);
    }
  };

  const handleTestKey = async (provider: AiProvider) => {
    setTestingProvider(provider);
    try {
      const keyField =
        provider === 'groq' ? 'groqApiKey' : provider === 'openrouter' ? 'openrouterApiKey' : 'geminiApiKey';
      const modelField =
        provider === 'groq' ? 'groqModel' : provider === 'openrouter' ? 'openrouterModel' : 'geminiModel';
      const apiKey = form.getFieldValue(keyField);
      const model = form.getFieldValue(modelField);

      const res = await adminFetch('/api/admin/seo/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'test_connection',
          provider,
          apiKey: apiKey?.trim() || undefined,
          model,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Kết nối thất bại');
      message.success(`Kết nối ${provider.toUpperCase()} thành công (${data.model})!`);
    } catch (e: any) {
      message.error(e.message || `Kiểm tra kết nối ${provider.toUpperCase()} thất bại`);
    } finally {
      setTestingProvider(null);
    }
  };

  const handleClearKey = (provider: AiProvider) => {
    const label = provider === 'groq' ? 'Groq' : provider === 'openrouter' ? 'OpenRouter' : 'Gemini';
    const clearBody =
      provider === 'groq'
        ? { clearGroqApiKey: true }
        : provider === 'openrouter'
        ? { clearOpenrouterApiKey: true }
        : { clearGeminiApiKey: true };

    modal.confirm({
      title: `Xóa ${label} API Key đã lưu?`,
      content: `Hệ thống sẽ xóa API Key của ${label} khỏi cơ sở dữ liệu.`,
      okText: 'Xóa Key',
      okType: 'danger',
      cancelText: 'Hủy',
      onOk: async () => {
        setGlobalLoading(true);
        try {
          const res = await adminFetch('/api/admin/seo/settings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(clearBody),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error);
          setSettings(data.settings);
          message.success(`Đã xóa ${label} API Key`);
        } catch (e: any) {
          message.error(e.message);
        } finally {
          setGlobalLoading(false);
        }
      },
    });
  };

  return (
    <div className="space-y-6 pb-8">
      <AdminPageHeader
        title="Cấu hình AI (Groq, OpenRouter & Gemini)"
        breadcrumbItems={[
          { title: 'SEO & AI', href: '/admin/seo' },
          { title: 'Cấu hình AI' },
        ]}
        extra={
          <Button type="primary" icon={<SaveOutlined />} onClick={handleSave}>
            Lưu cấu hình AI
          </Button>
        }
      />

      <Row gutter={[20, 20]}>
        <Col xs={24} lg={15}>
          <Card loading={loading} className="rounded-2xl border-[#eef1f5]">
            <Form form={form} layout="vertical">
              <div className="flex items-center justify-between gap-3 mb-5 flex-wrap">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#eaf1f9] text-[#0a4d8c] flex items-center justify-center text-lg">
                    <RobotOutlined />
                  </div>
                  <div>
                    <h2 className="font-semibold text-lg text-[#0c2236] m-0">Nhà cung cấp AI đang hoạt động</h2>
                    <p className="text-xs text-[#64748b] m-0">
                      Hỗ trợ Groq &amp; OpenRouter miễn phí (không cần thẻ) kèm cơ chế tự động dự phòng.
                    </p>
                  </div>
                </div>
                <Space>
                  {settings?.hasGroqApiKey && <Tag color="green">Groq: Sẵn sàng</Tag>}
                  {settings?.hasOpenrouterApiKey && <Tag color="blue">OpenRouter: Sẵn sàng</Tag>}
                  {settings?.hasGeminiApiKey && <Tag color="purple">Gemini: Sẵn sàng</Tag>}
                </Space>
              </div>

              <Row gutter={16}>
                <Col xs={24} md={15}>
                  <Form.Item name="aiProvider" label="Nhà cung cấp AI ưu tiên (Primary)" initialValue="groq">
                    <Select
                      options={[
                        { label: 'Groq (console.groq.com — Siêu nhanh, Free Tier không cần thẻ)', value: 'groq' },
                        { label: 'OpenRouter (openrouter.ai — Nhiều model :free, không cần thẻ)', value: 'openrouter' },
                        { label: 'Google Gemini (aistudio.google.com)', value: 'gemini' },
                      ]}
                    />
                  </Form.Item>
                </Col>
                <Col xs={24} md={9}>
                  <Form.Item
                    name="aiAutoFallback"
                    label="Tự chuyển dự phòng khi quá tải/lỗi"
                    valuePropName="checked"
                    tooltip="Nếu Groq hoặc OpenRouter gặp giới hạn 429, hệ thống tự động gọi sang nhà cung cấp còn lại nếu đã nhập Key."
                  >
                    <Switch checkedChildren="BẬT" unCheckedChildren="TẮT" />
                  </Form.Item>
                </Col>
              </Row>

              <Tabs
                defaultActiveKey="groq"
                items={[
                  {
                    key: 'groq',
                    label: (
                      <span className="font-semibold flex items-center gap-1.5">
                        <ApiOutlined /> Groq {settings?.hasGroqApiKey && <CheckCircleOutlined className="text-emerald-600" />}
                      </span>
                    ),
                    forceRender: true,
                    children: (
                      <div className="space-y-3 pt-2">
                        <Alert
                          type="success"
                          showIcon
                          message="Lấy Groq API Key miễn phí tại console.groq.com/keys (không cần thẻ thanh toán)"
                          className="rounded-xl"
                        />
                        <Form.Item
                          name="groqApiKey"
                          label="Groq API Key (bắt đầu bằng gsk_...)"
                        >
                          <Input.Password
                            prefix={<KeyOutlined className="text-[#94a3b8]" />}
                            placeholder={settings?.hasGroqApiKey ? `Key hiện tại: ${settings.groqApiKeyMasked}` : 'gsk_...'}
                            autoComplete="off"
                          />
                        </Form.Item>
                        <Form.Item
                          name="groqModel"
                          label={
                            <div className="flex items-center justify-between gap-3 w-full">
                              <span>Model Groq</span>
                              <Button
                                type="link"
                                size="small"
                                icon={<ReloadOutlined />}
                                loading={fetchingProvider === 'groq'}
                                onClick={() => handleFetchModels('groq')}
                                className="p-0 h-auto text-xs"
                              >
                                Tải model từ Groq Key
                              </Button>
                            </div>
                          }
                        >
                          <AutoComplete options={groqOptions} placeholder="openai/gpt-oss-120b" />
                        </Form.Item>
                        <Space>
                          <Button
                            icon={<ThunderboltOutlined />}
                            loading={testingProvider === 'groq'}
                            onClick={() => handleTestKey('groq')}
                          >
                            Test Groq Key
                          </Button>
                          {settings?.groqKeySource === 'database' && (
                            <Button danger icon={<DeleteOutlined />} onClick={() => handleClearKey('groq')}>
                              Xóa Groq Key
                            </Button>
                          )}
                        </Space>
                      </div>
                    ),
                  },
                  {
                    key: 'openrouter',
                    label: (
                      <span className="font-semibold flex items-center gap-1.5">
                        <ApiOutlined /> OpenRouter {settings?.hasOpenrouterApiKey && <CheckCircleOutlined className="text-emerald-600" />}
                      </span>
                    ),
                    forceRender: true,
                    children: (
                      <div className="space-y-3 pt-2">
                        <Alert
                          type="info"
                          showIcon
                          message="Lấy OpenRouter API Key miễn phí tại openrouter.ai/settings/keys — dùng với model openrouter/free hoặc các model :free"
                          className="rounded-xl"
                        />
                        <Form.Item
                          name="openrouterApiKey"
                          label="OpenRouter API Key (bắt đầu bằng sk-or-v1-...)"
                        >
                          <Input.Password
                            prefix={<KeyOutlined className="text-[#94a3b8]" />}
                            placeholder={
                              settings?.hasOpenrouterApiKey
                                ? `Key hiện tại: ${settings.openrouterApiKeyMasked}`
                                : 'sk-or-v1-...'
                            }
                            autoComplete="off"
                          />
                        </Form.Item>
                        <Form.Item
                          name="openrouterModel"
                          label={
                            <div className="flex items-center justify-between gap-3 w-full">
                              <span>Model OpenRouter</span>
                              <Button
                                type="link"
                                size="small"
                                icon={<ReloadOutlined />}
                                loading={fetchingProvider === 'openrouter'}
                                onClick={() => handleFetchModels('openrouter')}
                                className="p-0 h-auto text-xs"
                              >
                                Tải danh sách model OpenRouter
                              </Button>
                            </div>
                          }
                        >
                          <AutoComplete options={orOptions} placeholder="openrouter/free" />
                        </Form.Item>
                        <Space>
                          <Button
                            icon={<ThunderboltOutlined />}
                            loading={testingProvider === 'openrouter'}
                            onClick={() => handleTestKey('openrouter')}
                          >
                            Test OpenRouter Key
                          </Button>
                          {settings?.openrouterKeySource === 'database' && (
                            <Button danger icon={<DeleteOutlined />} onClick={() => handleClearKey('openrouter')}>
                              Xóa OpenRouter Key
                            </Button>
                          )}
                        </Space>
                      </div>
                    ),
                  },
                  {
                    key: 'gemini',
                    label: (
                      <span className="font-semibold flex items-center gap-1.5">
                        <ApiOutlined /> Google Gemini {settings?.hasGeminiApiKey && <CheckCircleOutlined className="text-emerald-600" />}
                      </span>
                    ),
                    forceRender: true,
                    children: (
                      <div className="space-y-3 pt-2">
                        <Form.Item name="geminiApiKey" label="Gemini API Key (tùy chọn)">
                          <Input.Password
                            prefix={<KeyOutlined className="text-[#94a3b8]" />}
                            placeholder={settings?.hasGeminiApiKey ? `Key hiện tại: ${settings.geminiApiKeyMasked}` : 'AIzaSy...'}
                            autoComplete="off"
                          />
                        </Form.Item>
                        <Form.Item
                          name="geminiModel"
                          label={
                            <div className="flex items-center justify-between gap-3 w-full">
                              <span>Model Gemini</span>
                              <Button
                                type="link"
                                size="small"
                                icon={<ReloadOutlined />}
                                loading={fetchingProvider === 'gemini'}
                                onClick={() => handleFetchModels('gemini')}
                                className="p-0 h-auto text-xs"
                              >
                                Tải model từ Gemini Key
                              </Button>
                            </div>
                          }
                        >
                          <AutoComplete options={geminiOptions} placeholder="gemini-3.8-flash" />
                        </Form.Item>
                        <Space>
                          <Button
                            icon={<ThunderboltOutlined />}
                            loading={testingProvider === 'gemini'}
                            onClick={() => handleTestKey('gemini')}
                          >
                            Test Gemini Key
                          </Button>
                          {settings?.geminiKeySource === 'database' && (
                            <Button danger icon={<DeleteOutlined />} onClick={() => handleClearKey('gemini')}>
                              Xóa Gemini Key
                            </Button>
                          )}
                        </Space>
                      </div>
                    ),
                  },
                ]}
              />

              <Form.Item
                name="geminiDefaultTone"
                label="Giọng văn & Định hướng nội dung BINOVET mặc định"
                className="mt-4"
              >
                <Input.TextArea
                  rows={2}
                  placeholder="Chuyên nghiệp, chuẩn khoa học thú y, dễ hiểu với người chăn nuôi..."
                />
              </Form.Item>

              <Button type="primary" icon={<SaveOutlined />} onClick={handleSave}>
                Lưu tất cả cấu hình AI
              </Button>
            </Form>
          </Card>
        </Col>

        <Col xs={24} lg={9}>
          <Card title="Hướng dẫn lấy Key miễn phí nhanh" className="rounded-2xl border-[#eef1f5] h-full">
            <div className="space-y-4">
              <Alert
                type="info"
                showIcon
                message="1. Groq (Khuyên dùng làm AI chính)"
                description={
                  <div className="text-xs space-y-1 mt-1">
                    <div>• Truy cập <code className="break-all">https://console.groq.com/keys</code> → đăng nhập Google/GitHub.</div>
                    <div>• Bấm <strong>Create API Key</strong> (bắt đầu bằng <code>gsk_...</code>).</div>
                    <div>• Dán vào tab <strong>Groq</strong>, chọn <code>openai/gpt-oss-120b</code> hoặc <code>qwen/qwen3.8-27b</code> → bấm <strong>Lưu</strong> &amp; <strong>Test Groq Key</strong>.</div>
                  </div>
                }
                className="rounded-xl"
              />
              <Alert
                type="success"
                showIcon
                message="2. OpenRouter (Khuyên dùng làm AI phụ / dự phòng)"
                description={
                  <div className="text-xs space-y-1 mt-1">
                    <div>• Truy cập <code className="break-all">https://openrouter.ai/settings/keys</code> → tạo key (<code>sk-or-v1-...</code>).</div>
                    <div>• Dán vào tab <strong>OpenRouter</strong>, để mặc định model <code>openrouter/free</code> (hoặc chọn model <code>:free</code> bất kỳ).</div>
                    <div>• Khi bật <strong>Tự chuyển dự phòng</strong>, nếu Groq hết hạn mức trong ngày, hệ thống sẽ tự chuyển sang OpenRouter.</div>
                  </div>
                }
                className="rounded-xl"
              />
            </div>
          </Card>
        </Col>
      </Row>

      <Card title="Lịch sử tác vụ AI gần đây" className="rounded-2xl border-[#eef1f5]">
        <Table
          size="small"
          dataSource={logs}
          rowKey="id"
          pagination={{ pageSize: 6 }}
          className="admin-table"
          columns={[
            {
              title: 'Thời gian',
              dataIndex: 'createdAt',
              width: 150,
              render: (v: string) => dayjs(v).format('DD/MM/YYYY HH:mm'),
            },
            {
              title: 'Tác vụ',
              dataIndex: 'action',
              width: 170,
              render: (a: string) => <Tag color="blue">{a}</Tag>,
            },
            {
              title: 'Đầu vào / Chủ đề',
              dataIndex: 'prompt',
              render: (p: string) => <span className="line-clamp-1">{p}</span>,
            },
            {
              title: 'Provider : Model',
              dataIndex: 'model',
              width: 210,
              render: (m: string) => <code className="text-xs">{m}</code>,
            },
            {
              title: 'Người thực hiện',
              dataIndex: 'createdBy',
              width: 130,
            },
          ]}
        />
      </Card>
    </div>
  );
}
