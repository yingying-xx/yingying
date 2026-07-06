/**
 * API 请求防护层
 * 防止外部直接调用接口、抓包复现请求
 */

const SIGN_KEY = 'wk-sm-2024-x9f3k';

// 客户端：生成请求签名
export function generateSign(): { ts: string; sign: string } {
  const ts = Math.floor(Date.now() / 1000).toString();
  const raw = `${ts}:${SIGN_KEY}:${ts.slice(-4)}`;
  // 简单 hash - 浏览器端兼容
  let hash = 0;
  for (let i = 0; i < raw.length; i++) {
    const char = raw.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  const sign = Math.abs(hash).toString(36) + ts.slice(-3);
  return { ts, sign };
}

// 服务端：验证请求签名
export function verifySign(ts: string | null, sign: string | null): boolean {
  if (!ts || !sign) return false;

  // 检查时间戳有效期（5分钟内）
  const now = Math.floor(Date.now() / 1000);
  const requestTime = parseInt(ts);
  if (isNaN(requestTime) || Math.abs(now - requestTime) > 300) {
    return false;
  }

  // 重新计算签名验证
  const raw = `${ts}:${SIGN_KEY}:${ts.slice(-4)}`;
  let hash = 0;
  for (let i = 0; i < raw.length; i++) {
    const char = raw.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  const expected = Math.abs(hash).toString(36) + ts.slice(-3);
  return sign === expected;
}

// 服务端：完整请求校验
export function guardRequest(request: Request): { ok: boolean; error?: string } {
  // 1. 验证签名
  const ts = request.headers.get('x-req-ts');
  const sign = request.headers.get('x-req-sign');
  if (!verifySign(ts, sign)) {
    return { ok: false, error: 'forbidden' };
  }

  // 2. 验证来源（允许同源 + pages.dev）
  const origin = request.headers.get('origin') || request.headers.get('referer') || '';
  const allowedPatterns = [
    'face-score.pages.dev',
    'localhost',
    '127.0.0.1',
  ];
  const originValid = allowedPatterns.some(p => origin.includes(p));
  if (!originValid && origin) {
    return { ok: false, error: 'forbidden' };
  }

  return { ok: true };
}
