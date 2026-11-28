import { NextResponse } from 'next/server';
import path from 'node:path';
import fs from 'node:fs';
import { requireAdminAuth } from '@/lib/admin-auth';
import { slugifyVietnamese } from '@/lib/seo-analyzer';

export const runtime = 'nodejs';

const UPLOAD_DIR = path.join(process.cwd(), 'public', 'uploads');

export async function POST(request: Request) {
  const auth = await requireAdminAuth(request, ['SuperAdmin', 'SEO', 'Editor']);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const currentUrl = String(body.currentUrl || '').trim();
    const desiredName = String(body.desiredName || '').trim();

    if (!currentUrl || !desiredName) {
      return NextResponse.json({ error: 'Thiếu URL ảnh hoặc tên file mới' }, { status: 400 });
    }

    if (!currentUrl.startsWith('/uploads/')) {
      return NextResponse.json(
        { error: 'Chỉ hỗ trợ đổi tên file cho ảnh lưu tại thư mục /uploads/ nội bộ.' },
        { status: 400 }
      );
    }

    const relPath = decodeURIComponent(currentUrl.slice('/uploads/'.length).split('?')[0]);
    const oldAbsPath = path.normalize(path.join(UPLOAD_DIR, relPath));
    const safeRoot = path.normalize(UPLOAD_DIR + path.sep);

    if (!oldAbsPath.startsWith(safeRoot) || !fs.existsSync(oldAbsPath)) {
      return NextResponse.json({ error: 'Không tìm thấy file ảnh gốc trên máy chủ' }, { status: 404 });
    }

    const ext = path.extname(oldAbsPath) || '.webp';
    const cleanBase = slugifyVietnamese(desiredName.replace(/\.[^.]+$/, '')) || 'binovet-image';
    const dir = path.dirname(oldAbsPath);
    let targetName = `${cleanBase}${ext}`;
    let newAbsPath = path.join(dir, targetName);

    if (newAbsPath !== oldAbsPath && fs.existsSync(newAbsPath)) {
      targetName = `${cleanBase}-${Date.now().toString().slice(-5)}${ext}`;
      newAbsPath = path.join(dir, targetName);
    }

    if (newAbsPath !== oldAbsPath) {
      fs.renameSync(oldAbsPath, newAbsPath);
    }

    const newRel = path.relative(UPLOAD_DIR, newAbsPath).split(path.sep).join('/');
    const newUrl = `/uploads/${newRel}`;

    return NextResponse.json({
      success: true,
      url: newUrl,
      filename: targetName,
    });
  } catch (error: any) {
    console.error('Rename image error:', error);
    return NextResponse.json({ error: error.message || 'Lỗi đổi tên file ảnh' }, { status: 500 });
  }
}

