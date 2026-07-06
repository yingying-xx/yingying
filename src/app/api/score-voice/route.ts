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
    const voiceText = formData.get('voice_text') as string;

    if (!photo || !phone || !voiceText || voiceText.trim().length < 10) {
      return NextResponse.json({ success: false, error: '缺少必填字段或描述太短' }, { status: 400 });
    }

    // 解析输入
    const profile = parseVoiceText(voiceText);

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

    // 生成完整报告
    const id = nanoid(12);
    const result = await generateFullReport(photoBase64, profile, voiceText);

    // 存入 D1
    const db = getDb();
    const phoneEncrypted = encryptPhone(phone);

    await db.prepare(`
      INSERT INTO submissions (nanoid, name, gender, age, height, weight, phone_encrypted, photo_base64, score_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(id, phone, profile.gender, profile.age, profile.height, profile.weight, phoneEncrypted, photoBase64.slice(0, 500), JSON.stringify(result)).run();

    return NextResponse.json({
      success: true,
      nanoid: id,
      score: result.score,
    });
  } catch (error) {
    console.error('语音评分接口错误:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

function parseVoiceText(text: string): UserProfile {
  // 优先尝试从 AI 整理后的表格格式提取
  const extract = (label: string): string => {
    const re = new RegExp(label + '[\\uff1a:]\\s*(.+)', 'i');
    const m = text.match(re);
    if (m && m[1].trim() !== '未提及') return m[1].trim();
    return '';
  };

  const genderRaw = extract('性别') || '';
  let gender = '';
  if (genderRaw.includes('女')) gender = '女';
  else if (genderRaw.includes('男')) gender = '男';
  else {
    const gm = text.match(/[我]?(男|女)/);
    if (gm) gender = gm[1];
  }

  const ageRaw = extract('年龄') || '';
  const ageNum = ageRaw.match(/(\d+)/);
  const age = ageNum ? Number(ageNum[1]) : 0;

  const heightRaw = extract('身高') || '';
  const heightNum = heightRaw.match(/(\d{3})/) || text.match(/(\d{3})\s*cm/i);
  const height = heightNum ? Number(heightNum[1]) : 0;

  const weightRaw = extract('体重') || '';
  const weightNum = weightRaw.match(/(\d{2,3})/) || text.match(/(\d{2,3})\s*kg/i);
  const weight = weightNum ? Number(weightNum[1]) : 0;

  return {
    gender,
    age,
    height,
    weight,
    education: extract('学历'),
    job: extract('职业'),
    income: extract('年收入') || extract('收入'),
    property: extract('房产') || extract('车'),
    city: extract('所在城市') || extract('城市'),
    family: extract('原生家庭') || extract('家庭'),
    asset: extract('全家资产') || extract('资产档位'),
    siblings: extract('兄弟姐妹'),
    personality: extract('性格') || extract('性格自评'),
  };
}
