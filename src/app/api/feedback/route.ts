import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { guardRequest } from '@/lib/guard';

export const runtime = 'edge';

export async function POST(request: NextRequest) {
  const check = guardRequest(request);
  if (!check.ok) {
    return NextResponse.json({ success: false, error: 'forbidden' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const { nanoid, score_feedback, match_feedback, dissatisfied_reasons } = body;

    if (!nanoid) {
      return NextResponse.json({ success: false, error: '缺少nanoid' }, { status: 400 });
    }

    const db = getDb();

    await db.prepare(`
      INSERT INTO feedback (nanoid, score_feedback, match_feedback, dissatisfied_reasons)
      VALUES (?, ?, ?, ?)
    `).bind(
      nanoid,
      score_feedback || null,
      match_feedback || null,
      JSON.stringify(dissatisfied_reasons || [])
    ).run();

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('反馈接口错误:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
