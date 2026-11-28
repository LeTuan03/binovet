"use client";

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import {
  Table, Button, Space, Tag, Modal, Form, Input, Select, Breadcrumb, Avatar, Tooltip, App, Switch,
} from 'antd';
import {
  PlusOutlined, EditOutlined, DeleteOutlined, UserOutlined, LockOutlined, SafetyCertificateOutlined,
} from '@ant-design/icons';
import AdminTableFilterBar from '@/components/admin/AdminTableFilterBar';
import { useAdminLoading } from '@/lib/AdminLoadingContext';
import { adminFetch } from '@/lib/api';
import { AdminUserProfile } from '@/types/seo';
import dayjs from 'dayjs';

function AdminUsersPageContent() {
  const { message: msg, modal } = App.useApp();
  const { setLoading: setGlobalLoading } = useAdminLoading();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = searchParams.get('q') || '';
  const page = parseInt(searchParams.get('page') || '1');
  const roleFilter = searchParams.get('role') || '';

  const [users, setUsers] = useState<AdminUserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isPassModalOpen, setIsPassModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<AdminUserProfile | null>(null);
  const [form] = Form.useForm();
  const [passForm] = Form.useForm();

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch('/api/admin/users');
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Không thể tải danh sách tài khoản');
      }
      const data = await res.json();
      setUsers(Array.isArray(data) ? data : []);
    } catch (e: any) {
      msg.error(e.message || 'Lỗi tải dữ liệu');
    } finally {
      setLoading(false);
    }
  }, [msg]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const filteredData = useMemo(() => {
    return users.filter((item) => {
      const q = query.toLowerCase();
      const matchesQuery =
        item.name.toLowerCase().includes(q) ||
        item.username.toLowerCase().includes(q) ||
        item.email.toLowerCase().includes(q) ||
        item.role.toLowerCase().includes(q);
      const matchesRole = !roleFilter || item.role === roleFilter;
      return matchesQuery && matchesRole;
    });
  }, [users, query, roleFilter]);

  const updateUrl = (params: Record<string, string | number | undefined>) => {
    const newSearchParams = new URLSearchParams(searchParams.toString());
    let resetPage = false;

    Object.entries(params).forEach(([key, value]) => {
      if (key === 'page') {
        newSearchParams.set('page', String(value));
      } else {
        if (value !== undefined && value !== '') newSearchParams.set(key, String(value));
        else newSearchParams.delete(key);
        resetPage = true;
      }
    });
    if (resetPage) newSearchParams.set('page', '1');

    router.push(`${pathname}?${newSearchParams.toString()}`);
  };

  const showModal = (record?: AdminUserProfile) => {
    if (record) {
      setSelectedUser(record);
      form.setFieldsValue(record);
    } else {
      setSelectedUser(null);
      form.resetFields();
      form.setFieldsValue({ role: 'SEO', isActive: true });
    }
    setIsModalOpen(true);
  };

  const handleOk = () => {
    form.validateFields().then(async (values) => {
      setGlobalLoading(true);
      try {
        const res = await adminFetch('/api/admin/users', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: selectedUser ? 'update' : 'create',
            id: selectedUser?.id,
            data: values,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Lỗi lưu tài khoản');

        msg.success(selectedUser ? 'Cập nhật tài khoản thành công' : 'Thêm tài khoản mới thành công');
        setIsModalOpen(false);
        await fetchUsers();
      } catch (e: any) {
        msg.error(e.message || 'Thao tác thất bại');
      } finally {
        setGlobalLoading(false);
      }
    });
  };

  const handleOpenPassModal = (record: AdminUserProfile) => {
    setSelectedUser(record);
    passForm.resetFields();
    setIsPassModalOpen(true);
  };

  const handleChangePassword = () => {
    passForm.validateFields().then(async (values) => {
      if (!selectedUser) return;
      setGlobalLoading(true);
      try {
        const res = await adminFetch('/api/admin/users', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'changePassword',
            id: selectedUser.id,
            newPassword: values.newPassword,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Lỗi đổi mật khẩu');
        msg.success(`Đã đổi mật khẩu cho tài khoản ${selectedUser.username}`);
        setIsPassModalOpen(false);
      } catch (e: any) {
        msg.error(e.message || 'Lỗi đổi mật khẩu');
      } finally {
        setGlobalLoading(false);
      }
    });
  };

  const handleToggleActive = async (record: AdminUserProfile, isActive: boolean) => {
    try {
      const res = await adminFetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update',
          id: record.id,
          data: { isActive },
        }),
      });
      if (!res.ok) throw new Error('Không thể cập nhật trạng thái');
      setUsers((prev) => prev.map((u) => (u.id === record.id ? { ...u, isActive } : u)));
      msg.success(isActive ? 'Đã kích hoạt tài khoản' : 'Đã tạm khóa tài khoản');
    } catch (e: any) {
      msg.error(e.message);
    }
  };

  const columns = [
    {
      title: 'Tài khoản',
      key: 'user',
      render: (_: any, record: AdminUserProfile) => (
        <Space size="middle">
          <Avatar
            icon={<UserOutlined />}
            style={{
              backgroundColor:
                record.role === 'SuperAdmin' ? '#0a4d8c' : record.role === 'SEO' ? '#d9531f' : '#16a34a',
            }}
          />
          <div>
            <div className="font-semibold text-[#0c2236]">
              {record.name}{' '}
              <span className="text-xs font-normal text-[#64748b]">(@{record.username})</span>
            </div>
            <div className="text-xs text-[#94a3b8]">{record.email}</div>
          </div>
        </Space>
      ),
    },
    {
      title: 'Phân quyền',
      dataIndex: 'role',
      key: 'role',
      render: (role: string) => {
        const color = role === 'SuperAdmin' ? 'blue' : role === 'SEO' ? 'orange' : 'green';
        const desc =
          role === 'SEO'
            ? 'SEO (Phân hệ SEO & Gemini AI)'
            : role === 'SuperAdmin'
            ? 'SuperAdmin (Toàn quyền)'
            : 'Editor (Nội dung)';
        return (
          <Tag color={color} className="font-semibold text-[11px]">
            {desc}
          </Tag>
        );
      },
    },
    {
      title: 'Trạng thái',
      key: 'isActive',
      render: (_: any, record: AdminUserProfile) => (
        <Switch
          size="small"
          checked={record.isActive}
          disabled={record.role === 'SuperAdmin'}
          onChange={(checked) => handleToggleActive(record, checked)}
        />
      ),
    },
    {
      title: 'Hoạt động gần nhất',
      dataIndex: 'lastActive',
      key: 'lastActive',
      render: (val: string | null) =>
        val ? dayjs(val).format('DD/MM/YYYY HH:mm') : <span className="text-[#94a3b8]">Chưa đăng nhập</span>,
    },
    {
      title: 'Thao tác',
      key: 'action',
      align: 'right' as const,
      render: (_: any, record: AdminUserProfile) => (
        <Space size="small">
          <Tooltip title="Đổi mật khẩu">
            <Button icon={<LockOutlined />} onClick={() => handleOpenPassModal(record)} />
          </Tooltip>
          <Tooltip title="Chỉnh sửa">
            <Button type="primary" ghost icon={<EditOutlined />} onClick={() => showModal(record)} />
          </Tooltip>
          <Tooltip title="Xóa">
            <Button
              danger
              icon={<DeleteOutlined />}
              disabled={record.role === 'SuperAdmin'}
              onClick={() => {
                modal.confirm({
                  title: 'Xác nhận xóa tài khoản?',
                  content: `Bạn có chắc muốn xóa tài khoản ${record.name} (@${record.username})?`,
                  okText: 'Xóa ngay',
                  cancelText: 'Hủy',
                  okType: 'danger',
                  onOk: async () => {
                    setGlobalLoading(true);
                    try {
                      const res = await adminFetch('/api/admin/users', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ action: 'delete', id: record.id }),
                      });
                      const data = await res.json();
                      if (!res.ok) throw new Error(data.error || 'Lỗi xóa tài khoản');
                      msg.success('Đã xóa tài khoản');
                      await fetchUsers();
                    } catch (e: any) {
                      msg.error(e.message);
                    } finally {
                      setGlobalLoading(false);
                    }
                  },
                });
              }}
            />
          </Tooltip>
        </Space>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center gap-4 flex-wrap">
        <div className="flex flex-col gap-1.5">
          <Breadcrumb
            items={[{ title: 'Admin', href: '/admin' }, { title: 'Quản lý Người dùng & Phân quyền' }]}
            className="text-[11px] text-[#94a3b8]"
          />
          <h1 className="font-display text-2xl font-semibold text-[#0c2236] tracking-tight">
            Tài khoản Quản trị &amp; Chuyên viên SEO
          </h1>
        </div>
      </div>

      <div className="bg-white p-8 rounded-2xl shadow-[0_1px_2px_rgba(12,34,54,0.04),0_8px_24px_rgba(12,34,54,0.05)] border border-[#eef1f5]">
        <div
          className="flex items-start gap-3 mb-6 p-4 rounded-xl text-[#0a4d8c]"
          style={{ background: '#eaf1f9', border: '1px solid #d4e3f4' }}
        >
          <SafetyCertificateOutlined className="mt-1" />
          <div className="text-sm">
            <div className="font-semibold">Phân quyền tài khoản chuyên biệt:</div>
            <div className="text-xs text-[#33414f] mt-1">
              • <strong>SEO</strong>: Chỉ truy cập Phân hệ SEO &amp; Gemini AI (Meta, Slug, Sitemap, Robots, Schema, Bài viết SEO).<br />
              • <strong>Editor</strong>: Quản lý tin tức, cẩm nang, sản phẩm thông thường.<br />
              • <strong>SuperAdmin</strong>: Toàn quyền hệ thống và quản lý tài khoản.
            </div>
          </div>
        </div>

        <AdminTableFilterBar
          className="border border-[#eef1f5] rounded-xl mb-4"
          filters={[
            {
              key: 'role',
              placeholder: 'Phân quyền',
              value: roleFilter || undefined,
              options: [
                { label: 'SEO (Chuyên biệt SEO)', value: 'SEO' },
                { label: 'Editor', value: 'Editor' },
                { label: 'SuperAdmin', value: 'SuperAdmin' },
              ],
            },
          ]}
          onChange={(patch) => updateUrl(patch)}
          search={{
            placeholder: 'Tìm theo tên, username, email...',
            defaultValue: query,
          }}
          primaryAction={{
            label: 'Cấp tài khoản mới',
            onClick: () => showModal(),
            icon: <PlusOutlined />,
          }}
        />
        <Table
          size="small"
          sticky
          loading={loading}
          columns={columns}
          dataSource={filteredData}
          rowKey="id"
          pagination={{
            current: page,
            pageSize: 10,
            onChange: (p) => updateUrl({ page: p }),
          }}
          className="admin-table border border-[#eef1f5] rounded-xl overflow-hidden"
        />
      </div>

      <Modal
        title={selectedUser ? 'Cập nhật tài khoản' : 'Cấp mới tài khoản truy cập'}
        open={isModalOpen}
        onOk={handleOk}
        onCancel={() => setIsModalOpen(false)}
        okText={selectedUser ? 'Cập nhật' : 'Tạo tài khoản'}
        cancelText="Hủy"
      >
        <Form form={form} layout="vertical" className="mt-6">
          <Form.Item label="Tên đăng nhập (Username)" name="username" rules={[{ required: true, message: 'Vui lòng nhập username' }]}>
            <Input placeholder="VD: seo_binovet" />
          </Form.Item>
          <Form.Item label="Họ và tên" name="name" rules={[{ required: true, message: 'Vui lòng nhập họ tên' }]}>
            <Input placeholder="VD: Nguyễn Văn A - SEO" />
          </Form.Item>
          <Form.Item label="Email đăng nhập" name="email" rules={[{ required: true, type: 'email', message: 'Vui lòng nhập email hợp lệ' }]}>
            <Input placeholder="seo@binovet.com.vn" />
          </Form.Item>
          {!selectedUser && (
            <Form.Item label="Mật khẩu" name="password" rules={[{ required: true, min: 6, message: 'Mật khẩu tối thiểu 6 ký tự' }]}>
              <Input.Password prefix={<LockOutlined className="text-gray-300" />} />
            </Form.Item>
          )}
          <Form.Item label="Vai trò / Phân quyền" name="role" initialValue="SEO">
            <Select>
              <Select.Option value="SEO">SEO (Chuyên quyền phân hệ SEO &amp; AI)</Select.Option>
              <Select.Option value="Editor">Editor (Biên tập nội dung)</Select.Option>
              <Select.Option value="SuperAdmin">SuperAdmin (Toàn quyền hệ thống)</Select.Option>
            </Select>
          </Form.Item>
          <Form.Item label="Kích hoạt tài khoản" name="isActive" valuePropName="checked" initialValue={true}>
            <Switch />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={<span>Đổi mật khẩu cho <b>{selectedUser?.name}</b></span>}
        open={isPassModalOpen}
        onOk={handleChangePassword}
        onCancel={() => setIsPassModalOpen(false)}
        okText="Cập nhật mật khẩu"
        cancelText="Bỏ qua"
      >
        <Form form={passForm} layout="vertical" className="mt-6">
          <Form.Item label="Mật khẩu mới" name="newPassword" rules={[{ required: true, min: 6, message: 'Mật khẩu tối thiểu 6 ký tự' }]}>
            <Input.Password prefix={<LockOutlined className="text-gray-300" />} />
          </Form.Item>
          <Form.Item
            label="Xác nhận mật khẩu"
            name="confirmPassword"
            dependencies={['newPassword']}
            rules={[
              { required: true, message: 'Vui lòng xác nhận mật khẩu' },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue('newPassword') === value) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error('Mật khẩu không khớp!'));
                },
              }),
            ]}
          >
            <Input.Password prefix={<LockOutlined className="text-gray-300" />} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

export default function AdminUsersPage() {
  return (
    <React.Suspense fallback={<div className="p-8 text-center text-gray-500">Đang tải dữ liệu...</div>}>
      <AdminUsersPageContent />
    </React.Suspense>
  );
}
