import { getRequestContext } from '@cloudflare/next-on-pages';

export function getDb() {
  const { env } = getRequestContext();
  return env.DB as D1Database;
}

export function encryptPhone(phone: string): string {
  const encoded = btoa(phone.split('').reverse().join('') + ':fs');
  return encoded;
}

export function decryptPhone(encrypted: string): string {
  const decoded = atob(encrypted);
  return decoded.replace(':fs', '').split('').reverse().join('');
}

export interface Submission {
  id: number;
  nanoid: string;
  name: string;
  gender: string;
  age: number;
  height: number;
  weight: number;
  phone_encrypted: string;
  photo_base64: string;
  score_json: string | null;
  sms_sent: number;
  created_at: string;
}

// 数据模型
export interface ScoreResult {
  score: number;
  report: string;
}
