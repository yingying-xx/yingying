import { NextRequest, NextResponse } from 'next/server';
import { getDb, decryptPhone, Submission, ScoreResult } from '@/lib/db';
import { sendSms } from '@/lib/sms';
import { guardRequest } from '@/lib/guard';

export const runtime = 'edge';

export async function POST(request: NextRequest) {
  const check = guardRequest(request);
  if (!check.ok) {
    return NextResponse.json({ success: false, error: 'forbidden' }, { status: 403 });
  }

  try {
    const { nanoid } = await request.json();
    if (!nanoid) {
      return NextResponse.json({ success: false, error: '缺少 nanoid' }, { status: 400 });
    }

    const db = getDb();
    const row = await db.prepare('SELECT * FROM submissions WHERE nanoid = ?').bind(nanoid).first<Submission>();
    
    if (!row) {
      return NextResponse.json({ success: false, error: '记录不存在' }, { status: 404 });
    }

    const phone = decryptPhone(row.phone_encrypted);
    const scoreData: ScoreResult = JSON.parse(row.score_json || '{}');
    
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://face-score.pages.dev';
    const reportUrl = `${baseUrl}/result/${nanoid}`;

    const result = await sendSms({
      phone,
      score: scoreData.score,
      reportUrl,
    });

    if (result.success) {
      await db.prepare('UPDATE submissions SET sms_sent = 1 WHERE nanoid = ?').bind(nanoid).run();
    }

    return NextResponse.json({ success: true, message: result.message });
  } catch (error) {
    console.error('短信接口错误:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
