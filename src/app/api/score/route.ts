import { NextRequest, NextResponse } from 'next/server';
import { nanoid } from 'nanoid';
import { getDb, encryptPhone } from '@/lib/db';
import { generateFullReport, UserProfile } from '@/lib/scoring';
import { guardRequest } from '@/lib/guard';

export const runtime = 'edge';

export async function POST(request: NextRequest) {
  const check = guardRequest(request);
  if (!check.ok) {
    return NextResponse.json({ success: false, error: 'forbidden' }, { status: 403 });
  }

  try {
    const formData = await request.formData();
    const photo = formData.get('photo') as File;
    const phone = formData.get('phone') as string;
    const gender = formData.get('gender') as string;
    const age = Number(formData.get('age'));
    const height = Number(formData.get('height'));
    const weight = Number(formData.get('weight'));

    if (!photo || !phone || !gender || !age || !height) {
      return NextResponse.json({ success: false, error: '缺少必填字段' }, { status: 400 });
    }

    // 组装用户信息
    const profile: UserProfile = {
      gender,
      age,
      height,
      weight,
      education: (formData.get('education') as string) || '',
      job: (formData.get('job') as string) || '',
      income: (formData.get('income') as string) || '',
      property: (formData.get('property') as string) || '',
      city: (formData.get('city') as string) || '',
      family: (formData.get('family') as string) || '',
      asset: (formData.get('asset') as string) || '',
      siblings: (formData.get('siblings') as string) || '',
      personality: (formData.get('personality') as string) || '',
    };

    // 照片转 base64（分块处理避免栈溢出）
    const buffer = await photo.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    let photoBase64 = '';
    const chunkSize = 8192;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      const chunk = bytes.subarray(i, i + chunkSize);
      photoBase64 += String.fromCharCode(...chunk);
    }
    photoBase64 = btoa(photoBase64);

    if (photoBase64.length > 5_000_000) {
      return NextResponse.json({ success: false, error: '照片过大，请压缩后重试' }, { status: 400 });
    }

    // 生成完整报告（AI颜值打分 + 择偶报告）
    const id = nanoid(12);
    const result = await generateFullReport(photoBase64, profile);

    // 存入 D1
    const db = getDb();
    const phoneEncrypted = encryptPhone(phone);
    
    await db.prepare(`
      INSERT INTO submissions (nanoid, name, gender, age, height, weight, phone_encrypted, photo_base64, score_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(id, phone, gender, age, height, weight, phoneEncrypted, photoBase64.slice(0, 500), JSON.stringify(result)).run();

    return NextResponse.json({
      success: true,
      nanoid: id,
      score: result.score,
    });
  } catch (error) {
    console.error('评分接口错误:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
