'use client';

import { useState, useEffect } from 'react';
import { generateSign } from '@/lib/guard';

interface SubmissionItem {
  id: number;
  nanoid: string;
  name: string;
  gender: string;
  age: number;
  height: number;
  weight: number;
  phone: string;
  photo_path: string;
  score_json: { score: number } | null;
  sms_sent: number;
  created_at: string;
}

export default function AdminPage() {
  const [password, setPassword] = useState('');
  const [authenticated, setAuthenticated] = useState(false);
  const [submissions, setSubmissions] = useState<SubmissionItem[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchData = async (pwd: string) => {
    setLoading(true);
    try {
      const { ts, sign } = generateSign();
      const res = await fetch('/api/submissions', {
        headers: { 'x-admin-password': pwd, 'x-req-ts': ts, 'x-req-sign': sign },
      });
      const data = await res.json();
      if (data.success) {
        setSubmissions(data.submissions);
        setAuthenticated(true);
      } else {
        alert('密码错误');
      }
    } catch {
      alert('请求失败');
    } finally {
      setLoading(false);
    }
  };

  const handleResendSms = async (nanoid: string) => {
    const { ts, sign } = generateSign();
    const res = await fetch('/api/sms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-req-ts': ts, 'x-req-sign': sign },
      body: JSON.stringify({ nanoid }),
    });
    const result = await res.json();
    alert(result.message || '已发送');
    fetchData(password);
  };

  if (!authenticated) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <div className="card w-80 text-center">
          <h1 className="text-lg font-bold text-gray-700 mb-4">后台管理</h1>
          <input
            type="password"
            className="input-field mb-3"
            placeholder="请输入管理密码"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && fetchData(password)}
          />
          <button onClick={() => fetchData(password)} className="btn-primary w-full" disabled={loading}>
            {loading ? '验证中...' : '进入'}
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold text-gray-800">提交记录</h1>
        <span className="text-sm text-gray-500">共 {submissions.length} 条</span>
      </div>

      <div className="space-y-3">
        {submissions.map((item) => (
          <div key={item.id} className="card flex gap-4 items-center">
            {/* 照片缩略图 */}
            <img
              src={item.photo_path}
              alt={item.name}
              className="h-16 w-16 rounded-lg object-cover flex-shrink-0"
            />
            
            {/* 信息 */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-medium text-gray-800">{item.name}</span>
                <span className="text-xs text-gray-500">
                  {item.gender === 'male' ? '男' : '女'} · {item.age}岁 · {item.height}cm/{item.weight}斤
                </span>
              </div>
              <div className="text-xs text-gray-500 mt-1">
                手机: {item.phone} · {item.created_at}
              </div>
            </div>

            {/* 评分 */}
            <div className="text-center flex-shrink-0">
              {item.score_json ? (
                <>
                  <div className="text-2xl font-bold text-[#FF8C42]">{item.score_json.score}</div>
                  <div className="text-xs text-gray-500">分</div>
                </>
              ) : (
                <span className="text-xs text-gray-400">未评分</span>
              )}
            </div>

            {/* 操作 */}
            <div className="flex flex-col gap-1 flex-shrink-0">
              <a
                href={`/result/${item.nanoid}`}
                target="_blank"
                className="text-xs text-[#818cf8] hover:underline"
              >
                查看报告
              </a>
              <button
                onClick={() => handleResendSms(item.nanoid)}
                className="text-xs text-gray-500 hover:text-[#818cf8]"
              >
                {item.sms_sent ? '重发短信' : '发送短信'}
              </button>
            </div>
          </div>
        ))}

        {submissions.length === 0 && (
          <div className="text-center text-gray-400 py-12">暂无提交记录</div>
        )}
      </div>
    </main>
  );
}
