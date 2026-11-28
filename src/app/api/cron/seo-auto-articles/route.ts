import { NextResponse } from 'next/server';
import { requireAdminAuth } from '@/lib/admin-auth';
import { runDueSchedules } from '@/lib/seo-auto-generator';

async function handleCron(request: Request) {
  const cronSecret = process.env.CRON_SECRET || process.env.ADMIN_SECRET_TOKEN;
  const headerSecret = request.headers.get('x-cron-secret');
  const authHeader = request.headers.get('authorization');

  const secretOk =
    Boolean(cronSecret) &&
    (headerSecret === cronSecret || authHeader === `Bearer ${cronSecret}`);

  if (!secretOk) {
    const auth = await requireAdminAuth(request, ['SuperAdmin', 'SEO']);
    if (!auth.ok) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
  }

  const results = await runDueSchedules();
  return NextResponse.json({
    success: true,
    executedAt: new Date().toISOString(),
    results,
  });
}

export async function GET(request: Request) {
  return handleCron(request);
}

export async function POST(request: Request) {
  return handleCron(request);
}
