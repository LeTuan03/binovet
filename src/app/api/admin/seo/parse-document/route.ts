import { NextResponse } from 'next/server';
import { requireAdminAuth } from '@/lib/admin-auth';
import { extractDocumentText } from '@/lib/document-parser';

export const runtime = 'nodejs';

const MAX_DOC_BYTES = 10 * 1024 * 1024; // 10MB

export async function POST(request: Request) {
  const auth = await requireAdminAuth(request, ['SuperAdmin', 'SEO', 'Editor']);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    if (!file) {
      return NextResponse.json({ error: 'Chưa chọn tệp tài liệu để tải lên.' }, { status: 400 });
    }

    if (file.size > MAX_DOC_BYTES) {
      return NextResponse.json({ error: 'Kích thước tài liệu vượt quá giới hạn 10MB.' }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const text = extractDocumentText(file.name, buffer);

    if (!text) {
      return NextResponse.json(
        { error: 'Không tìm thấy nội dung văn bản trong tệp này.' },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      name: file.name,
      size: file.size,
      charCount: text.length,
      text,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Không thể đọc nội dung tài liệu.' },
      { status: 400 }
    );
  }
}
