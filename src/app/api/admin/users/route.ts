import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import {
  ensureDefaultAdminUsers,
  hashPassword,
  requireAdminAuth,
} from '@/lib/admin-auth';

export async function GET(request: Request) {
  const auth = await requireAdminAuth(request, ['SuperAdmin']);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  await ensureDefaultAdminUsers();
  const users = await prisma.adminUser.findMany({
    orderBy: { id: 'asc' },
    select: {
      id: true,
      username: true,
      email: true,
      name: true,
      role: true,
      isActive: true,
      lastActive: true,
      createdAt: true,
    },
  });

  return NextResponse.json(
    users.map((u) => ({
      ...u,
      id: String(u.id),
      lastActive: u.lastActive ? u.lastActive.toISOString() : null,
      createdAt: u.createdAt.toISOString(),
    }))
  );
}

export async function POST(request: Request) {
  const auth = await requireAdminAuth(request, ['SuperAdmin']);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    await ensureDefaultAdminUsers();
    const body = await request.json();
    const action = body.action as 'create' | 'update' | 'changePassword' | 'delete';

    if (action === 'create') {
      const { username, email, name, password, role, isActive } = body.data || {};
      if (!username || !email || !name || !password) {
        return NextResponse.json({ error: 'Thiếu thông tin bắt buộc' }, { status: 400 });
      }
      const created = await prisma.adminUser.create({
        data: {
          username: String(username).trim(),
          email: String(email).trim(),
          name: String(name).trim(),
          passwordHash: hashPassword(String(password)),
          role: ['SuperAdmin', 'Editor', 'SEO'].includes(role) ? role : 'SEO',
          isActive: isActive !== false,
        },
      });
      return NextResponse.json({ success: true, id: String(created.id) });
    }

    if (action === 'update') {
      const id = body.id ? BigInt(body.id) : null;
      if (!id) return NextResponse.json({ error: 'Thiếu ID tài khoản' }, { status: 400 });
      const { username, email, name, role, isActive } = body.data || {};
      await prisma.adminUser.update({
        where: { id },
        data: {
          ...(username ? { username: String(username).trim() } : {}),
          ...(email ? { email: String(email).trim() } : {}),
          ...(name ? { name: String(name).trim() } : {}),
          ...(role && ['SuperAdmin', 'Editor', 'SEO'].includes(role) ? { role } : {}),
          ...(typeof isActive === 'boolean' ? { isActive } : {}),
        },
      });
      return NextResponse.json({ success: true });
    }

    if (action === 'changePassword') {
      const id = body.id ? BigInt(body.id) : null;
      const newPassword = String(body.newPassword || '');
      if (!id || newPassword.length < 6) {
        return NextResponse.json({ error: 'Mật khẩu tối thiểu 6 ký tự' }, { status: 400 });
      }
      await prisma.adminUser.update({
        where: { id },
        data: { passwordHash: hashPassword(newPassword) },
      });
      return NextResponse.json({ success: true });
    }

    if (action === 'delete') {
      const id = body.id ? BigInt(body.id) : null;
      if (!id) return NextResponse.json({ error: 'Thiếu ID tài khoản' }, { status: 400 });
      const target = await prisma.adminUser.findUnique({ where: { id } });
      if (target?.role === 'SuperAdmin') {
        const superCount = await prisma.adminUser.count({ where: { role: 'SuperAdmin' } });
        if (superCount <= 1) {
          return NextResponse.json(
            { error: 'Không thể xóa SuperAdmin duy nhất của hệ thống' },
            { status: 400 }
          );
        }
      }
      await prisma.adminUser.delete({ where: { id } });
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error: any) {
    console.error('User API error:', error);
    if (error?.code === 'P2002') {
      return NextResponse.json(
        { error: 'Tên đăng nhập hoặc email đã tồn tại' },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: error.message || 'Lỗi xử lý tài khoản' }, { status: 500 });
  }
}

