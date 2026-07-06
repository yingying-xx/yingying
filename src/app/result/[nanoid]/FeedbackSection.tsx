'use client';

import { useState } from 'react';
import { generateSign } from '@/lib/guard';

const DISSATISFIED_REASONS = [
  { id: 'looks', label: '对方颜值' },
  { id: 'height', label: '身高' },
  { id: 'family_bg', label: '家境' },
  { id: 'job', label: '工作' },
  { id: 'personality', label: '性格' },
  { id: 'income', label: '收入' },
  { id: 'other', label: '其他' },
];

interface Props {
  nanoid: string;
  score: number;
}

export default function FeedbackSection({ nanoid, score }: Props) {
  const [scoreFeedback, setScoreFeedback] = useState<'satisfied' | 'unsatisfied' | null>(null);
  const [matchFeedback, setMatchFeedback] = useState<'satisfied' | 'unsatisfied' | null>(null);
  const [selectedReasons, setSelectedReasons] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState(false);

  const toggleReason = (id: string) => {
    setSelectedReasons(prev =>
      prev.includes(id) ? prev.filter(r => r !== id) : [...prev, id]
    );
  };

  const submitFeedback = async () => {
    if (submitted) return;
    try {
      const { ts, sign } = generateSign();
      await fetch('/api/feedback', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-req-ts': ts,
          'x-req-sign': sign,
        },
        body: JSON.stringify({
          nanoid,
          score_feedback: scoreFeedback,
          match_feedback: matchFeedback,
          dissatisfied_reasons: selectedReasons,
        }),
      });
      setSubmitted(true);
    } catch {
      // 静默失败
    }
  };

  // 自动提交：当选择了满意或不满意后
  const handleScoreFeedback = (val: 'satisfied' | 'unsatisfied') => {
    setScoreFeedback(val);
  };

  const handleMatchFeedback = (val: 'satisfied' | 'unsatisfied') => {
    setMatchFeedback(val);
  };

  return (
    <div className="space-y-4">
      {/* 颜值打分满意度 */}
      <div className="card">
        <h3 className="text-sm font-bold text-gray-700 mb-3">你对颜值打分（{score}分）满意吗？</h3>
        <div className="flex gap-3">
          <button
            onClick={() => handleScoreFeedback('satisfied')}
            className={`flex-1 rounded-xl py-2.5 text-sm font-medium border transition-all ${
              scoreFeedback === 'satisfied'
                ? 'border-green-400 bg-green-50 text-green-700'
                : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
            }`}
          >
            👍 满意
          </button>
          <button
            onClick={() => handleScoreFeedback('unsatisfied')}
            className={`flex-1 rounded-xl py-2.5 text-sm font-medium border transition-all ${
              scoreFeedback === 'unsatisfied'
                ? 'border-red-400 bg-red-50 text-red-700'
                : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
            }`}
          >
            👎 不满意
          </button>
        </div>
      </div>

      {/* 择偶上限满意度 */}
      <div className="card">
        <h3 className="text-sm font-bold text-gray-700 mb-3">你对择偶上限分析满意吗？</h3>
        <div className="flex gap-3">
          <button
            onClick={() => handleMatchFeedback('satisfied')}
            className={`flex-1 rounded-xl py-2.5 text-sm font-medium border transition-all ${
              matchFeedback === 'satisfied'
                ? 'border-green-400 bg-green-50 text-green-700'
                : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
            }`}
          >
            👍 满意
          </button>
          <button
            onClick={() => handleMatchFeedback('unsatisfied')}
            className={`flex-1 rounded-xl py-2.5 text-sm font-medium border transition-all ${
              matchFeedback === 'unsatisfied'
                ? 'border-red-400 bg-red-50 text-red-700'
                : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
            }`}
          >
            👎 不满意
          </button>
        </div>

        {/* 不满意原因多选 */}
        {matchFeedback === 'unsatisfied' && (
          <div className="mt-4">
            <p className="text-xs text-gray-500 mb-2">哪些方面不满意？（可多选）</p>
            <div className="flex flex-wrap gap-2">
              {DISSATISFIED_REASONS.map(reason => (
                <button
                  key={reason.id}
                  onClick={() => toggleReason(reason.id)}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium border transition-all ${
                    selectedReasons.includes(reason.id)
                      ? 'border-[#FF8C42] bg-[#FF8C42]/10 text-[#FF8C42]'
                      : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
                  }`}
                >
                  {reason.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 提交按钮 */}
      {(scoreFeedback || matchFeedback) && !submitted && (
        <button
          onClick={submitFeedback}
          className="w-full rounded-2xl bg-gray-900 py-3 text-sm font-bold text-white transition-all hover:bg-gray-800"
        >
          提交反馈
        </button>
      )}

      {submitted && (
        <p className="text-center text-sm text-green-600 font-medium">✓ 感谢反馈，我们会持续优化</p>
      )}
    </div>
  );
}
