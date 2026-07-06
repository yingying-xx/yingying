import { getDb, Submission, ScoreResult } from '@/lib/db';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import FeedbackSection from './FeedbackSection';

export const runtime = 'edge';

interface Props {
  params: Promise<{ nanoid: string }>;
}

export default async function ResultPage({ params }: Props) {
  const { nanoid } = await params;
  
  const db = getDb();
  const row = await db.prepare('SELECT * FROM submissions WHERE nanoid = ?').bind(nanoid).first<Submission>();

  if (!row || !row.score_json) {
    notFound();
  }

  const result: ScoreResult = JSON.parse(row.score_json);

  // 解析报告文本的核心摘要和详细部分
  const summaryMatch = result.report.match(/====核心摘要====([\s\S]*?)====详细====/);
  const detailMatch = result.report.match(/====详细====([\s\S]*)/);
  const summary = summaryMatch ? summaryMatch[1].trim() : '';
  const detail = detailMatch ? detailMatch[1].trim() : result.report;

  return (
    <main className="mx-auto min-h-screen max-w-md px-4 py-6">
      {/* 头部 */}
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#FF8C42]/10 to-[#FF6B6B]/10">
            <svg className="h-4 w-4 text-[#FF6B6B]" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
            </svg>
          </div>
          <span className="text-sm font-bold text-gray-800">悟空说媒 · 择偶报告</span>
        </div>
        <span className="text-[10px] text-gray-400">AI 分析生成</span>
      </div>

      {/* 颜值分数 */}
      <div className="card mb-4 text-center py-6">
        <p className="text-xs text-gray-400 mb-1">AI 颜值打分（532体系）</p>
        <div className="text-5xl font-black text-[#FF8C42]">{result.score}</div>
        <p className="mt-2 text-xs text-gray-500">{getScoreLabel(result.score)}</p>
      </div>

      {/* 核心摘要 */}
      {summary && (
        <div className="card mb-4">
          <h2 className="text-sm font-bold text-[#FF8C42] mb-3">核心摘要</h2>
          <div className="text-sm text-gray-800 leading-relaxed whitespace-pre-line">
            {formatSummary(summary)}
          </div>
        </div>
      )}

      {/* 详细报告 */}
      <div className="card mb-4">
        <h2 className="text-sm font-bold text-[#FF8C42] mb-3">详细分析</h2>
        <div className="text-sm text-gray-700 leading-relaxed whitespace-pre-line">
          {detail}
        </div>
      </div>

      {/* 满意度反馈 */}
      <div className="mb-6">
        <FeedbackSection nanoid={nanoid} score={result.score} />
      </div>

      {/* 操作按钮 */}
      <div className="flex gap-3 mb-6">
        <button
          className="flex-1 rounded-2xl bg-gray-900 py-3 text-center text-sm font-bold text-white"
          id="copyBtn"
        >
          复制全文
        </button>
        <Link
          href="/"
          className="flex-1 rounded-2xl border border-gray-200 bg-white py-3 text-center text-sm font-medium text-gray-700 no-underline hover:bg-gray-50"
        >
          重新测试
        </Link>
      </div>

      {/* 评分标准 */}
      <div className="card mb-4">
        <h2 className="text-xs font-bold text-gray-500 mb-2">颜值评分标准参考</h2>
        <div className="grid grid-cols-2 gap-1 text-[11px] text-gray-500">
          <span>5分 · 素颜好看(百人前20)</span>
          <span>5.5分 · 有争议班花</span>
          <span>6分 · 无争议班花</span>
          <span>6.5分 · 校花级</span>
          <span>7分+ · 明星门槛</span>
          <span>8分 · 刘亦菲档</span>
        </div>
      </div>

      <footer className="text-center text-[10px] text-gray-400 pb-4">
        <p>AI 模拟评分 · 仅供娱乐参考</p>
        <p>悟空说媒 · 532 颜值体系</p>
      </footer>

      {/* 复制功能脚本 */}
      <CopyScript report={result.report} score={result.score} />
    </main>
  );
}

function CopyScript({ report, score }: { report: string; score: number }) {
  const fullText = `【悟空说媒 · 择偶报告】\nAI颜值打分：${score}分\n\n${report}`;
  return (
    <script
      dangerouslySetInnerHTML={{
        __html: `
          document.getElementById('copyBtn')?.addEventListener('click', function() {
            navigator.clipboard.writeText(${JSON.stringify(fullText)}).then(function() {
              var btn = document.getElementById('copyBtn');
              btn.textContent = '已复制 ✓';
              setTimeout(function() { btn.textContent = '复制全文'; }, 2000);
            });
          });
        `,
      }}
    />
  );
}

function formatSummary(summary: string): string {
  // 让▲和▼有颜色区分（通过换行保持原格式即可）
  return summary;
}

function getScoreLabel(score: number): string {
  if (score >= 7) return '明星门槛 · 千里挑一';
  if (score >= 6.5) return '校花/院草级 · 前2.5%';
  if (score >= 6) return '无争议班花 · 百里挑一';
  if (score >= 5.5) return '有争议班花 · 百人前10';
  if (score >= 5) return '素颜好看 · 百人前20';
  if (score >= 4.5) return '清秀 · 百人前40';
  return '普通人长相气质';
}
