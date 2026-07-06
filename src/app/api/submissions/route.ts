import { NextRequest, NextResponse } from 'next/server';
import { getDb, decryptPhone, Submission } from '@/lib/db';
import { guardRequest } from '@/lib/guard';

export const runtime = 'edge';

export async function GET(request: NextRequest) {
  const check = guardRequest(request);
  if (!check.ok) {
    return NextResponse.json({ success: false, error: 'forbidden' }, { status: 403 });
  }

  const password = request.headers.get('x-admin-password');
  const adminPwd = process.env.ADMIN_PASSWORD || 'admin123';
  
  if (password !== adminPwd) {
    return NextResponse.json({ success: false, error: '未授权' }, { status: 401 });
  }

  const db = getDb();
  const result = await db.prepare('SELECT * FROM submissions ORDER BY created_at DESC LIMIT 100').all<Submission>();

  const submissions = result.results.map(row => ({
    id: row.id,
    nanoid: row.nanoid,
    name: row.name,
    gender: row.gender,
    age: row.age,
    height: row.height,
    weight: row.weight,
    phone: decryptPhone(row.phone_encrypted),
    score_json: row.score_json ? JSON.parse(row.score_json) : null,
    sms_sent: row.sms_sent,
    created_at: row.created_at,
  }));

  return NextResponse.json({ success: true, submissions });
}
