import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import {
  ADMIN_SESSION_COOKIE,
  ensureDefaultAdminUsers,
  signAdminSession,
  verifyPassword,
} from '@/lib/admin-auth';
import { AdminRole } from '@/types/seo';

export async function POST(request: Request) {
  try {
    await ensureDefaultAdminUsers();
    const body = await request.json();
    const identifier = String(body.username || body.email || '').trim();
    const password = String(body.password || '');
    const remember = body.remember !== false;

    if (!identifier || !password) {
      return NextResponse.json(
        { error: 'Vui lòng nhập tên đăng nhập/email và mật khẩu.' },
        { status: 400 }
      );
    }

    const user = await prisma.adminUser.findFirst({
      where: {
        OR: [{ username: identifier }, { email: identifier }],
      },
    });

    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json(
        { error: 'Tên đăng nhập hoặc mật khẩu không đúng!' },
        { status: 401 }
      );
    }

    if (!user.isActive) {
      return NextResponse.json(
        { error: 'Tài khoản này đã bị vô hiệu hóa. Liên hệ SuperAdmin.' },
        { status: 403 }
      );
    }

    await prisma.adminUser.update({
      where: { id: user.id },
      data: { lastActive: new Date() },
    });

    const ttl = remember ? 60 * 60 * 24 * 7 : 60 * 60 * 12;
    const role = (user.role as AdminRole) || 'SEO';
    const sessionToken = signAdminSession(
      {
        userId: String(user.id),
        username: user.username,
        email: user.email,
        name: user.name,
        role,
      },
      ttl
    );

    const response = NextResponse.json({
      success: true,
      user: {
        id: String(user.id),
        username: user.username,
        email: user.email,
        name: user.name,
        role,
      },
      sessionToken,
      accessToken: process.env.NEXT_PUBLIC_ACCESS_TOKEN_SECRET || '',
    });

    response.cookies.set(ADMIN_SESSION_COOKIE, sessionToken, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: ttl,
    });

    return response;
  } catch (error: any) {
    console.error('Login error:', error);
    return NextResponse.json({ error: 'Đăng nhập thất bại' }, { status: 500 });
  }
}

