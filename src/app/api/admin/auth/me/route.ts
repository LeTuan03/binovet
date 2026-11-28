import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getAdminSessionFromRequest } from '@/lib/admin-auth';

export async function GET(request: Request) {
  const session = await getAdminSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (session.userId !== 'legacy-admin') {
    const dbUser = await prisma.adminUser.findUnique({
      where: { id: BigInt(session.userId) },
    });
    if (!dbUser || !dbUser.isActive) {
      return NextResponse.json({ error: 'Account disabled or missing' }, { status: 401 });
    }
    return NextResponse.json({
      user: {
        id: String(dbUser.id),
        username: dbUser.username,
        email: dbUser.email,
        name: dbUser.name,
        role: dbUser.role,
      },
    });
  }

  return NextResponse.json({
    user: {
      id: session.userId,
      username: session.username,
      email: session.email,
      name: session.name,
      role: session.role,
    },
  });
}
