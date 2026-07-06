'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { generateSign } from '@/lib/guard';

export default function VoicePage() {
  const [text, setText] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [recording, setRecording] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SR) {
      const recognition = new SR();
      recognition.lang = 'zh-CN';
      recognition.continuous = true;
      recognition.interimResults = true;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      recognition.onresult = (event: any) => {
        let final = '';
        let interim = '';
        for (let i = 0; i < event.results.length; i++) {
          if (event.results[i].isFinal) {
            final += event.results[i][0].transcript;
          } else {
            interim += event.results[i][0].transcript;
          }
        }
        setText(prev => {
          const base = prev.replace(/\[.*?\]$/, '').trimEnd();
          if (final) return (base ? base + '' : '') + final;
          if (interim) return (base ? base + '' : '') + '[' + interim + ']';
          return prev;
        });
      };
      recognition.onerror = () => setRecording(false);
      recognition.onend = () => setRecording(false);
      recognitionRef.current = recognition;
    }
    setSpeechSupported(!!recognitionRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleRecording = () => {
    if (!recognitionRef.current) return;
    if (recording) {
      recognitionRef.current.stop();
      setRecording(false);
      // 清理 interim 标记后调 AI 整理
      setText(prev => {
        const cleaned = prev.replace(/\[.*?\]$/, '').trimEnd();
        if (cleaned.length > 10) aiParseText(cleaned);
        return cleaned;
      });
    } else {
      recognitionRef.current.start();
      setRecording(true);
    }
  };

  const aiParseText = async (raw: string) => {
    setParsing(true);
    try {
      const { ts, sign } = generateSign();
      const res = await fetch('/api/parse-voice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-req-ts': ts, 'x-req-sign': sign },
        body: JSON.stringify({ text: raw }),
      });
      const data = await res.json();
      if (data.success && data.result) {
        setText(data.result);
      }
    } catch { /* 静默失败，保留原文 */ }
    setParsing(false);
  };

  const compressImage = (file: File): Promise<File> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const maxW = 800;
        let w = img.width, h = img.height;
        if (w > maxW) { h = Math.round(h * maxW / w); w = maxW; }
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d')!.drawImage(img, 0, 0, w, h);
        canvas.toBlob((blob) => {
          resolve(new File([blob!], 'photo.jpg', { type: 'image/jpeg' }));
        }, 'image/jpeg', 0.7);
      };
      img.src = URL.createObjectURL(file);
    });
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImage(file);
    setPhoto(compressed);
    const reader = new FileReader();
    reader.onload = (ev) => setPhotoPreview(ev.target?.result as string);
    reader.readAsDataURL(compressed);
  };

  const canSubmit = text.trim().length > 10 && photo && /^1\d{10}$/.test(phone);

  const handleSubmit = async () => {
    if (!canSubmit || submitting) return;
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('photo', photo!);
      formData.append('phone', phone);
      formData.append('voice_text', text);

      const { ts, sign } = generateSign();
      const res = await fetch('/api/score-voice', {
        method: 'POST',
        headers: { 'x-req-ts': ts, 'x-req-sign': sign },
        body: formData,
      });
      const result = await res.json();

      if (result.success) {
        window.location.href = `/result/${result.nanoid}`;
      } else {
        alert(result.error || '生成失败，请重试');
      }
    } catch {
      alert('网络错误，请重试');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col px-4 py-6">
      {/* 头部 */}
      <div className="flex items-center gap-3 mb-6">
        <Link href="/" className="text-gray-400 hover:text-gray-600 no-underline">
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
        </Link>
        <div>
          <p className="text-sm font-bold text-gray-800">语音输入模式</p>
          <p className="text-[10px] text-gray-400">一段话说清楚你的情况</p>
        </div>
      </div>

      {/* 说明卡片 */}
      <div className="card mb-4">
        <h2 className="text-sm font-bold text-[#FF8C42] mb-3">请用文字/语音描述以下信息</h2>
        <div className="text-xs text-gray-600 space-y-1.5 leading-relaxed">
          <p>📋 需要包含的信息：</p>
          <ul className="list-disc pl-4 space-y-1 text-gray-500">
            <li>性别、年龄</li>
            <li>身高（cm）、体重（kg）</li>
            <li>学历 / 学校层次</li>
            <li>职业、年收入、存款</li>
            <li>房产/车情况</li>
            <li>所在城市</li>
            <li>原生家庭（父母职业/退休/负债）</li>
            <li>全家资产档位（A6百万/A7几百万/A8千万/A9亿级）</li>
            <li>兄弟姐妹情况</li>
            <li>性格自评</li>
          </ul>
          <p className="mt-2 text-gray-400">💡 示例：「我女，25岁，165cm 50kg，985本科，互联网产品经理，年入30w存款50w，上海自住房600万贷款200万，父母体制内退休无负债，全家A7.5，独生子女，性格偏强势独立」</p>
        </div>
      </div>

      {/* 文本输入 + 语音 */}
      <div className="card mb-4">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-bold text-gray-700">输入你的信息</h3>
          {speechSupported && (
            <button
              type="button"
              onClick={toggleRecording}
              className={`flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition-all ${
                recording
                  ? 'bg-red-500 text-white animate-pulse'
                  : 'bg-[#FF8C42]/10 text-[#FF8C42] hover:bg-[#FF8C42]/20'
              }`}
            >
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-14 0m14 0a7 7 0 00-14 0m14 0v1a7 7 0 01-14 0v-1m7 8v4m-4 0h8" />
              </svg>
              {recording ? '停止录音' : '语音输入'}
            </button>
          )}
        </div>
        {recording && (
          <p className="text-xs text-red-500 mb-2 animate-pulse">🎤 正在识别中，请对着手机说话...</p>
        )}
        {parsing && (
          <p className="text-xs text-[#FF8C42] mb-2 animate-pulse">✨ AI正在整理你的信息...</p>
        )}
        <textarea
          className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-800 placeholder-gray-400 focus:border-[#FF8C42]/50 focus:outline-none focus:ring-2 focus:ring-[#FF8C42]/20 resize-none"
          rows={5}
          placeholder="点击上方「语音输入」对着手机说，或直接打字/粘贴..."
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <div className="mt-2 flex items-center justify-between">
          <p className="text-[10px] text-gray-400">{text.length} 字</p>
          {text.length > 10 && !parsing && (
            <button
              type="button"
              onClick={() => aiParseText(text)}
              className="flex items-center gap-1 rounded-full bg-[#FF8C42] px-4 py-1.5 text-xs font-medium text-white shadow-sm hover:bg-[#e67a35] transition-all"
            >
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
              AI智能填表
            </button>
          )}
        </div>
      </div>

      {/* 照片上传 */}
      <div className="card mb-4">
        <h3 className="text-sm font-bold text-gray-700 mb-2">上传照片（颜值打分）</h3>
        <p className="text-xs text-gray-400 mb-3">上传正面半身照，AI按532体系打分</p>
        {photoPreview ? (
          <div className="relative">
            <img src={photoPreview} alt="照片" className="w-full max-h-48 rounded-2xl object-cover" />
            <button
              onClick={() => { setPhoto(null); setPhotoPreview(''); }}
              className="absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-full bg-black/50 text-white text-xs"
            >✕</button>
          </div>
        ) : (
          <div className="flex gap-3">
            <div
              onClick={() => cameraRef.current?.click()}
              className="flex-1 flex flex-col items-center justify-center h-24 cursor-pointer rounded-2xl border-2 border-dashed border-[#FF8C42]/30 bg-[#FF8C42]/5 hover:border-[#FF8C42]/60 transition-colors"
            >
              <svg className="mb-1 h-6 w-6 text-[#FF8C42]/60" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              <span className="text-xs text-gray-500">拍照</span>
            </div>
            <div
              onClick={() => fileRef.current?.click()}
              className="flex-1 flex flex-col items-center justify-center h-24 cursor-pointer rounded-2xl border-2 border-dashed border-[#FF8C42]/30 bg-[#FF8C42]/5 hover:border-[#FF8C42]/60 transition-colors"
            >
              <svg className="mb-1 h-6 w-6 text-[#FF8C42]/60" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <span className="text-xs text-gray-500">相册</span>
            </div>
          </div>
        )}
        <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handlePhotoChange} />
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoChange} />
      </div>

      {/* 手机号 */}
      <div className="card mb-6">
        <h3 className="text-sm font-bold text-gray-700 mb-2">手机号</h3>
        <p className="text-xs text-gray-400 mb-2">AI生成报告需要稍等，生成完成后短信发送结果链接给你</p>
        <input
          type="tel"
          className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-800 placeholder-gray-400 focus:border-[#FF8C42]/50 focus:outline-none focus:ring-2 focus:ring-[#FF8C42]/20"
          placeholder="输入手机号"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
      </div>

      {/* 提交按钮 */}
      <button
        onClick={handleSubmit}
        disabled={!canSubmit || submitting}
        className="w-full rounded-2xl bg-gray-900 py-3.5 text-sm font-bold text-white transition-all hover:bg-gray-800 disabled:opacity-30 disabled:cursor-not-allowed"
      >
        {submitting ? '生成中...' : '生成择偶报告'}
      </button>

      <footer className="mt-6 text-center text-[10px] text-gray-400 pb-4">
        <p>悟空说媒 · AI 择偶分析 · 仅供娱乐参考</p>
      </footer>
    </main>
  );
}
