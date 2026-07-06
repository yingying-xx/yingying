// Cloudflare env bindings 类型声明
interface CloudflareEnv {
  DB: D1Database;
  ENCRYPTION_KEY: string;
  ADMIN_PASSWORD: string;
  DASHSCOPE_API_KEY?: string;
  OPENAI_API_KEY?: string;
  ALIYUN_ACCESS_KEY_ID?: string;
  ALIYUN_ACCESS_KEY_SECRET?: string;
  ALIYUN_SMS_SIGN_NAME?: string;
  ALIYUN_SMS_TEMPLATE_CODE?: string;
  NEXT_PUBLIC_BASE_URL?: string;
}

interface D1Database {
  prepare(query: string): D1PreparedStatement;
  exec(query: string): Promise<D1ExecResult>;
}

interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = unknown>(): Promise<T | null>;
  all<T = unknown>(): Promise<D1Result<T>>;
  run(): Promise<D1ExecResult>;
}

interface D1Result<T> {
  results: T[];
  success: boolean;
}

interface D1ExecResult {
  success: boolean;
}
