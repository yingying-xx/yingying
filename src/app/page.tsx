'use client';

import { useState, useRef } from 'react';
import { generateSign } from '@/lib/guard';

// 问题定义
interface Question {
  id: string;
  title: string;
  desc: string;
  type: 'select' | 'input' | 'photo' | 'phone';
  placeholder?: string;
  options?: { value: string; label: string }[];
}

const QUESTIONS: Question[] = [
  { id: 'gender', title: '性别', desc: '你的生理性别', type: 'select', options: [{ value: 'female', label: '👩 女' }, { value: 'male', label: '👨 男' }] },
  { id: 'age', title: '年龄', desc: '你的周岁年龄', type: 'input', placeholder: '比如：25' },
  { id: 'height', title: '身高', desc: '单位 cm', type: 'input', placeholder: '比如：165' },
  { id: 'weight', title: '体重', desc: '单位：公斤（kg）', type: 'input', placeholder: '比如：55' },
  { id: 'photo', title: '颜值打分', desc: '上传正面半身照，AI按532体系为你打分（5分=素颜好看 / 5.5=班花边缘 / 6=无争议班花 / 6.5=校花级 / 7+=明星级）', type: 'photo' },
  { id: 'education', title: '学历', desc: '最高学历 / 学校层次', type: 'input', placeholder: '比如：985本科 / 双非一本 / 海归硕士' },
  { id: 'job', title: '职业', desc: '目前的工作', type: 'input', placeholder: '比如：互联网产品经理 / 体制内' },
  { id: 'income', title: '年收入 / 存款', desc: '税后年收入 + 大概存款', type: 'input', placeholder: '比如：年入30w，存款50w' },
  { id: 'property', title: '房产 / 车', desc: '总价 + 贷款余额，或写"无"', type: 'input', placeholder: '比如：北京自住房600万贷款200万' },
  { id: 'city', title: '所在城市', desc: '目前常住城市', type: 'input', placeholder: '比如：上海、杭州、成都' },
  { id: 'family', title: '原生家庭', desc: '父母职业 / 是否退休 / 城市 / 有无负债', type: 'input', placeholder: '比如：父母二线体制内退休，无负债' },
  { id: 'asset', title: '家境（全家资产）', desc: '全家资产总共大概什么档位（A6=百万 / A7=几百万 / A8=千万 / A9=亿级）', type: 'input', placeholder: '比如：A7.5' },
  { id: 'siblings', title: '兄弟姐妹', desc: '独生 / 有哥姐弟妹 / 对方情况', type: 'input', placeholder: '比如：独生子女 / 有个姐姐已出嫁' },
  { id: 'personality', title: '性格自评', desc: '你觉得自己是什么性格？朋友怎么评价你？', type: 'input', placeholder: '比如：偏强势、独立 / 性格温和、有点恋爱脑' },
  { id: 'phone', title: '手机号', desc: 'AI生成报告需要稍等，留下手机号，生成完成后短信发送结果链接给你', type: 'phone', placeholder: '输入手机号' },
];

export default function HomePage() {
  const [step, setStep] = useState<'landing' | 'questions' | 'loading' | 'done'>('landing');
  const [currentQ, setCurrentQ] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [loadingText, setLoadingText] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);

  const total = QUESTIONS.length;
  const q = QUESTIONS[currentQ];

  const canNext = () => {
    if (!q) return false;
    if (q.type === 'photo') return !!photo;
    if (q.type === 'phone') return /^1\d{10}$/.test(answers[q.id] || '');
    return !!(answers[q.id]?.trim());
  };

  // 压缩图片到 800px 宽 + JPEG 70% 质量（确保 < 1MB）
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

  const handleNext = () => {
    if (currentQ < total - 1) {
      setCurrentQ(currentQ + 1);
    } else {
      handleSubmit();
    }
  };

  const handlePrev = () => {
    if (currentQ > 0) setCurrentQ(currentQ - 1);
  };

  const handleSubmit = async () => {
    setStep('loading');
    const texts = [
      '悟空正在端详你的照片...',
      '532 体系启动 · 脸50/身高20/身材30...',
      '对比真实案例数据库...',
      '悟空拍了下桌子——出分了！',
    ];
    let i = 0;
    setLoadingText(texts[0]);
    const timer = setInterval(() => {
      i++;
      if (i < texts.length) setLoadingText(texts[i]);
    }, 2500);

    try {
      const formData = new FormData();
      if (photo) formData.append('photo', photo);
      formData.append('gender', answers.gender || '');
      formData.append('age', answers.age || '');
      formData.append('height', answers.height || '');
      formData.append('weight', answers.weight || '');
      formData.append('phone', answers.phone || '');
      formData.append('education', answers.education || '');
      formData.append('job', answers.job || '');
      formData.append('income', answers.income || '');
      formData.append('property', answers.property || '');
      formData.append('city', answers.city || '');
      formData.append('family', answers.family || '');
      formData.append('asset', answers.asset || '');
      formData.append('siblings', answers.siblings || '');
      formData.append('personality', answers.personality || '');

      const { ts, sign } = generateSign();
      const res = await fetch('/api/score', {
        method: 'POST',
        headers: { 'x-req-ts': ts, 'x-req-sign': sign },
        body: formData,
      });
      const result = await res.json();
      clearInterval(timer);

      if (result.success) {
        window.location.href = `/result/${result.nanoid}`;
      } else {
        alert(result.error || '生成失败，请重试');
        setStep('questions');
      }
    } catch {
      clearInterval(timer);
      alert('网络错误，请重试');
      setStep('questions');
    }
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col px-4 pb-20">

      {/* ===== Header (问答时缩小) ===== */}
      {step !== 'landing' && (
        <div className="flex items-center gap-3 pt-4 pb-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gray-100">
            <svg className="h-4 w-4 text-gray-400" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
            </svg>
          </div>
          <div>
            <p className="text-sm font-bold text-gray-800">颜值打分 · 择偶定位</p>
            <p className="text-[10px] text-gray-400">悟空说媒 · AI 择偶分析</p>
          </div>
        </div>
      )}

      {/* ===== Landing ===== */}
      {step === 'landing' && (
        <div className="flex flex-1 flex-col items-center justify-center">
          <div className="card w-full text-center py-10 px-6">
            <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FF8C42]/10 to-[#FF6B6B]/10">
              <svg className="h-10 w-10 text-[#FF6B6B]" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
              </svg>
            </div>

            <h1 className="text-2xl font-black text-gray-900 mb-4">颜值打分 · 择偶定位</h1>
            <p className="text-sm text-gray-500 leading-relaxed mb-6">
              AI 颜值评分 + 择偶上下限定位。<br/>
              一针见血告诉你，你在相亲市场的真实位置和上下限。
            </p>

            <div className="flex flex-wrap justify-center gap-2 mb-8">
              <span className="tag-pill">颜值打分</span>
              <span className="tag-pill">择偶上下限</span>
              <span className="tag-pill">行动建议</span>
            </div>

            <button
              onClick={() => setStep('questions')}
              className="btn-primary text-lg"
            >
              开始测试 →
            </button>
            <p className="mt-4 text-xs text-gray-400">大约 2 分钟 · 报告发送至手机</p>
            <a
              href="/voice"
              className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-4 py-2 text-xs text-gray-500 no-underline hover:border-gray-300 hover:text-gray-700 transition-all"
            >
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-14 0m14 0a7 7 0 00-14 0m14 0v1a7 7 0 01-14 0v-1m7 8v4m-4 0h8" /></svg>
              语音输入
            </a>
          </div>
        </div>
      )}

      {/* ===== 逐题问答 ===== */}
      {step === 'questions' && q && (
        <div className="flex flex-1 flex-col pt-2">
          {/* 进度行：返回 + 进度条 + 数字 */}
          <div className="flex items-center gap-3 mb-4">
            {currentQ > 0 ? (
              <button onClick={handlePrev} className="text-gray-400 hover:text-gray-600">
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
              </button>
            ) : <div className="w-5" />}
            <div className="flex-1 h-1 rounded-full bg-gray-200 overflow-hidden">
              <div className="h-full bg-[#FF8C42] rounded-full transition-all duration-300" style={{ width: `${((currentQ + 1) / total) * 100}%` }} />
            </div>
            <span className="text-sm text-gray-400 font-medium">
              {String(currentQ + 1).padStart(2, '0')}/{total}
            </span>
          </div>

          {/* 白色卡片内容 */}
          <div className="card flex-1 flex flex-col">
              <h2 className="text-2xl font-black text-gray-900 mb-2">{q.title}</h2>
              <p className="text-sm text-gray-400 mb-6">{q.desc}</p>

              {/* 选择题 */}
              {q.type === 'select' && q.options && (
                <div className="grid grid-cols-2 gap-3">
                  {q.options.map((opt) => (
                    <button
                      key={opt.value}
                      onClick={() => setAnswers({ ...answers, [q.id]: opt.value })}
                      className={`rounded-xl py-3 px-4 text-sm font-medium transition-all border ${
                        answers[q.id] === opt.value
                          ? 'border-[#FF8C42] bg-[#FF8C42]/5 text-[#FF8C42]'
                          : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}

              {/* 文本输入 */}
              {q.type === 'input' && (
                <input
                  type="text"
                  className="input-field text-base"
                  placeholder={q.placeholder}
                  value={answers[q.id] || ''}
                  onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
                  onKeyDown={(e) => e.key === 'Enter' && canNext() && handleNext()}
                />
              )}

              {/* 照片上传 */}
              {q.type === 'photo' && (
                <div className="space-y-4">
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
                        className="flex-1 flex flex-col items-center justify-center h-32 cursor-pointer rounded-2xl border-2 border-dashed border-[#FF8C42]/30 bg-[#FF8C42]/5 hover:border-[#FF8C42]/60 transition-colors"
                      >
                        <svg className="mb-1 h-7 w-7 text-[#FF8C42]/60" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                        <span className="text-xs text-gray-500">拍照</span>
                      </div>
                      <div
                        onClick={() => fileRef.current?.click()}
                        className="flex-1 flex flex-col items-center justify-center h-32 cursor-pointer rounded-2xl border-2 border-dashed border-[#FF8C42]/30 bg-[#FF8C42]/5 hover:border-[#FF8C42]/60 transition-colors"
                      >
                        <svg className="mb-1 h-7 w-7 text-[#FF8C42]/60" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                        <span className="text-xs text-gray-500">相册</span>
                      </div>
                    </div>
                  )}
                  <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handlePhotoChange} />
                  <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoChange} />
                </div>
              )}

              {/* 手机号 */}
              {q.type === 'phone' && (
                <div className="space-y-3">
                  <input
                    type="tel"
                    className="input-field text-base"
                    placeholder={q.placeholder}
                    value={answers[q.id] || ''}
                    onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
                    onKeyDown={(e) => e.key === 'Enter' && canNext() && handleNext()}
                  />
                  <p className="text-xs text-gray-400">报告链接将以短信形式发送到你的手机</p>
                </div>
              )}

              {/* 下一题按钮 */}
              <div className="mt-6 flex justify-end">
                <button
                  onClick={handleNext}
                  disabled={!canNext()}
                  className="rounded-full bg-gray-900 px-6 py-3 text-sm font-bold text-white transition-all hover:bg-gray-800 disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  {currentQ === total - 1 ? '生成择偶报告' : '下一题  →'}
                </button>
              </div>
          </div>
        </div>
      )}

      {/* ===== Loading ===== */}
      {step === 'loading' && (
        <div className="flex flex-1 flex-col items-center justify-center">
          <div className="card w-full text-center py-12">
            <div className="mx-auto mb-6 h-16 w-16 animate-pulse rounded-full bg-[#FF8C42]/10 flex items-center justify-center">
              <span className="text-2xl">🏮</span>
            </div>
            <p className="text-base font-medium text-gray-700 mb-2">{loadingText}</p>
            <p className="text-xs text-gray-400">悟空正在分析...</p>
            <div className="mt-6 mx-auto h-1.5 w-48 overflow-hidden rounded-full bg-gray-100">
              <div className="h-full w-full animate-[loading_3s_ease-in-out_infinite] bg-gradient-to-r from-[#FF8C42] to-[#FF6B6B] rounded-full" />
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="fixed bottom-0 left-0 right-0 bg-[#FAF8F6]/80 backdrop-blur-sm border-t border-gray-100 py-2 text-center">
        <p className="text-[10px] text-gray-400">娱乐为主 · 大约2分钟 · 数据不上传服务器</p>
      </div>
    </main>
  );
}
