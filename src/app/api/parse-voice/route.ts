import { NextRequest, NextResponse } from 'next/server';
import { guardRequest } from '@/lib/guard';

export const runtime = 'edge';

const PARSE_PROMPT = `你是信息提取助手。用户会用口语化的方式描述自己的个人情况，你需要按下面的表格字段逐项填写。

输出格式（严格按以下格式输出，每行一个字段，没提到的写“未提及”）：
性别：XX
年龄：XX岁
身高：XXXcm
体重：XXkg
学历：XX
职业：XX
年收入/存款：XX
房产/车：XX
所在城市：XX
原生家庭：XX
全家资产档位：XX
兄弟姐妹：XX
性格自评：XX

要求：
1. 严格从用户原文提取，不要编造信息
2. 如果用户说“我男”“我女”“女生”“男生”要正确识别性别
3. 资产档位用A6-A9表示（A6=百万级，A7=几百万，A8=千万级，A9=亿级），如果用户说了具体数字请换算成档位
4. 直接输出填写结果，不要加任何前缀说明`;

export async function POST(request: NextRequest) {
  const check = guardRequest(request);
  if (!check.ok) {
    return NextResponse.json({ success: false, error: 'forbidden' }, { status: 403 });
  }

  try {
    const { text } = await request.json();
    if (!text || text.trim().length < 5) {
      return NextResponse.json({ success: false, error: '内容太短' }, { status: 400 });
    }

    const arkApiKey = process.env.ARK_API_KEY;
    if (!arkApiKey) {
      return NextResponse.json({ success: true, result: text });
    }

    const response = await fetch('https://ark.cn-beijing.volces.com/api/v3/responses', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${arkApiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'doubao-seed-2-0-pro-260215',
        input: [
          { role: 'system', content: [{ type: 'input_text', text: PARSE_PROMPT }] },
          { role: 'user', content: [{ type: 'input_text', text }] }
        ],
      }),
    });

    if (!response.ok) {
      return NextResponse.json({ success: true, result: text });
    }

    const data = await response.json();
    const content = data.output?.content?.[0]?.text || data.output?.[0]?.content?.[0]?.text || data.choices?.[0]?.message?.content || '';

    return NextResponse.json({ success: true, result: content || text });
  } catch {
    return NextResponse.json({ success: true, result: '' });
  }
}
