import { ScoreResult } from './db';

export interface UserProfile {
  gender: string;
  age: number;
  height: number;
  weight: number;
  education: string;
  job: string;
  income: string;
  property: string;
  city: string;
  family: string;
  asset: string;
  siblings: string;
  personality: string;
}

// 系统 prompt
const REPORT_SYSTEM_PROMPT = `你是悟空说媒，婚恋市场分析专家。你的风格：

1. 直球不哄人，但有建设性
2. 口语化，像跟朋友聊天，用"我跟你说句实话""姐妹/兄弟""我从业五年我可以负责任地说"等口语
3. 分析具体到数据和维度，不说空话
4. 幽默犀利但不刻薄

## 颜值评分标准（532体系）
- 脸部占50分，身高占20分，身材占30分
- 自报身高减2cm校准，自报体重加3kg校准
- 3-4分：普通人中位数
- 5分：清秀干净，百人第20
- 5.5分：有争议班花/班草，百人前10
- 6分：无争议班花，百里挑一
- 6.5分：校花/院草级
- 7分+：明星门槛

## 输出格式
请严格按以下格式输出报告（纯文本，不要用markdown的**加粗**）：

====核心摘要====
总评："一句话犀利总结"
[年龄]岁 / [身高]cm / [学历] / [资产档位] / [城市]

对象上限：
▲ [具体描述1]
▲ [具体描述2]
▲ [具体描述3]

对象下限：
▼ [具体描述1]
▼ [具体描述2]
▼ [具体描述3]

====详细====
[以悟空说媒口吻的完整分析，800-1500字，包括：
- 基本盘分析（身体条件、颜值、学历、收入、房产、家庭）
- 关键加分项和减分项
- 换算逻辑（什么换什么）
- 上限分析
- 下限分析
- 避雷建议（3-4条）
- 三条行动建议
- 结尾一句鼓励]

注意：
- 颜值分数由AI看照片打出，直接写进报告
- 资产档位用A6-A9表示（A6=百万级，A7=几百万，A8=千万级，A9=亿级）
- 每一条分析都要有数据支撑或逻辑推理
- 不要用markdown格式`;

const SCORING_PROMPT = `你是颜值评分专家，按532体系打分。

评分标准：
- 脸部50分 + 身高20分 + 身材30分
- 自报身高减2cm，自报体重加3kg
- 5分=素颜好看(百人前20) / 5.5=有争议班花(百人前10) / 6=无争议班花(百里挑一) / 6.5=校花级 / 7+=明星级
- 上镜扣3分需补回

只输出一个JSON：{"score": 数字(保留一位小数)}`;

export async function generateFullReport(
  photoBase64: string,
  profile: UserProfile,
  voiceText?: string
): Promise<ScoreResult> {
  const arkApiKey = process.env.ARK_API_KEY;
  if (!arkApiKey) {
    return generateMockReport(profile);
  }

  try {
    // 步骤1: AI看照片打颜值分
    const score = await getPhotoScore(arkApiKey, photoBase64, profile);
    
    // 步骤2: 用颜值分+全部信息生成完整报告
    const report = await getFullReport(arkApiKey, score, profile, voiceText);
    
    return { score, report };
  } catch (err) {
    console.error('AI报告生成失败，fallback:', err);
    return generateMockReport(profile);
  }
}

async function getPhotoScore(apiKey: string, photoBase64: string, profile: UserProfile): Promise<number> {
  const userPrompt = `请对这张照片打分。信息：${profile.gender === 'male' ? '男' : '女'}，${profile.age}岁，自报身高${profile.height}cm，自报体重${profile.weight}kg。`;

  const response = await fetch('https://ark.cn-beijing.volces.com/api/v3/responses', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'doubao-seed-2-0-pro-260215',
      input: [
        { role: 'system', content: [{ type: 'input_text', text: SCORING_PROMPT }] },
        { role: 'user', content: [
          { type: 'input_image', image_url: `data:image/jpeg;base64,${photoBase64}` },
          { type: 'input_text', text: userPrompt }
        ]}
      ],
    }),
  });

  if (!response.ok) {
    console.error('doubao score error:', response.status);
    throw new Error('颜值打分失败');
  }

  const data = await response.json();
  const content = data.output?.content?.[0]?.text || data.output?.[0]?.content?.[0]?.text || data.choices?.[0]?.message?.content || '';
  const jsonMatch = content.match(/\{[\s\S]*?\}/);
  if (jsonMatch) {
    const parsed = JSON.parse(jsonMatch[0]);
    return Number(parsed.score) || 5.0;
  }
  // 尝试直接提取数字
  const numMatch = content.match(/(\d+\.?\d*)/);
  return numMatch ? Number(numMatch[1]) : 5.0;
}

async function getFullReport(apiKey: string, score: number, profile: UserProfile, voiceText?: string): Promise<string> {
  const genderText = profile.gender === 'male' ? '男' : '女';
  let userPrompt: string;

  if (voiceText) {
    // 语音输入模式：直接用用户原文
    userPrompt = `用户自述信息（原文）：
${voiceText}

AI颜值打分：${score}分

请根据以上信息生成完整的择偶上下限报告。`;
  } else {
    userPrompt = `用户信息：
- 性别：${genderText}
- 年龄：${profile.age}岁
- 身高：${profile.height}cm
- 体重：${profile.weight}kg
- AI颜值打分：${score}分
- 学历：${profile.education}
- 职业：${profile.job}
- 年收入/存款：${profile.income}
- 房产/车：${profile.property}
- 所在城市：${profile.city}
- 原生家庭：${profile.family}
- 全家资产档位：${profile.asset}
- 兄弟姐妹：${profile.siblings}
- 性格自评：${profile.personality}

请生成完整的择偶上下限报告。`;
  }

  const response = await fetch('https://ark.cn-beijing.volces.com/api/v3/responses', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'doubao-seed-2-0-pro-260215',
      input: [
        { role: 'system', content: [{ type: 'input_text', text: REPORT_SYSTEM_PROMPT }] },
        { role: 'user', content: [{ type: 'input_text', text: userPrompt }] }
      ],
    }),
  });

  if (!response.ok) {
    console.error('doubao report error:', response.status);
    throw new Error('报告生成失败');
  }

  const data = await response.json();
  const content = data.output?.content?.[0]?.text || data.output?.[0]?.content?.[0]?.text || data.choices?.[0]?.message?.content || '';
  if (!content) throw new Error('报告内容为空');
  return content;
}

function generateMockReport(profile: UserProfile): ScoreResult {
  const genderText = profile.gender === 'male' ? '男' : '女';
  const isMale = profile.gender === 'male';
  const realHeight = profile.height - 2;
  const realWeight = profile.weight + 3;
  const bmi = realWeight / ((realHeight / 100) ** 2);
  
  // 模拟颜值分
  let score = 5.0;
  if (isMale) {
    if (realHeight >= 178) score += 0.3;
    else if (realHeight < 172) score -= 0.2;
  } else {
    if (realHeight >= 168) score += 0.3;
    else if (realHeight < 160) score -= 0.3;
  }
  if (bmi >= 18.5 && bmi <= 22) score += 0.2;
  else if (bmi > 25) score -= 0.3;
  score += (Math.random() - 0.5) * 0.4;
  score = Math.round(score * 10) / 10;
  score = Math.max(4.0, Math.min(7.0, score));

  // 资产档位估算
  let assetLevel = profile.asset || 'A6';
  if (!profile.asset) {
    if (profile.income.includes('50') || profile.property.includes('600') || profile.property.includes('千万')) assetLevel = 'A8';
    else if (profile.income.includes('30') || profile.income.includes('20') || profile.property.includes('300') || profile.property.includes('400')) assetLevel = 'A7.5';
    else if (profile.income.includes('10') || profile.property.includes('200')) assetLevel = 'A7';
  }

  const report = `====核心摘要====
总评："${isMale ? '条件不错但竞争激烈，得主动出击才有戏' : '底子可以，关键看你怎么打这手牌'}"
${profile.age}岁 / ${profile.height}cm / ${profile.education} / ${assetLevel} / ${profile.city}

对象上限：
▲ ${profile.city}本地${isMale ? '清秀女生' : '优质男生'} / 年龄${isMale ? `${Math.max(profile.age - 5, 20)}-${profile.age}岁` : `大3-6岁`}
▲ 颜值${score >= 5.5 ? '5.5-6分端正型' : '5分清秀型'} / 身高${isMale ? '160-168cm' : '175+不油腻'}
▲ ${isMale ? '家庭干净无负担 / 性格温和好相处' : '父母有退休金 / 家庭净资产' + assetLevel + '起步'}

对象下限：
▼ 同城${isMale ? '普通女生' : '奋斗型男生'} / 学历${profile.education.includes('985') ? '一本即可' : '大专打底'}
▼ 颜值${Math.max(score - 1, 4).toFixed(1)}分${isMale ? '干净就行' : '路人脸不丑就行'} / 身高${isMale ? '155+' : '170+别太矮'}
▼ 家庭无负债 / 父母有社保不拖累

====详细====
给你画个像啊——

下个嘉宾，${profile.age}岁${genderText}生，${profile.height}cm，${profile.education}，${profile.city}${profile.job}，${profile.income}，${profile.siblings}，${profile.family}，自评性格${profile.personality}。

${isMale ? '兄弟' : '姐妹'}，我从业五年我可以负责任地说——你这盘子${score >= 5.5 ? '中等偏上，有辨识度' : '中规中矩，属于安全区'}。

颜值这块，AI给你打了${score}分。${score >= 6 ? '这个分在百人里前5，走出去有回头率' : score >= 5.5 ? '百人前10的水平，不是惊艳但绝对不差' : '百人前20，清秀干净得体，但离心动来电还差那么一口气'}。${realHeight >= (isMale ? 175 : 165) ? '身高在线，' + realHeight + 'cm往那一站气场是有的' : '身高' + realHeight + 'cm，不算突出但不是死穴'}。BMI ${bmi.toFixed(1)}，${bmi <= 22 ? '身材管理不错' : bmi <= 25 ? '稍微有点肉感，减5斤视觉效果翻倍' : '体重管理得再抓紧'}。

${profile.education}学历，${profile.education.includes('985') || profile.education.includes('211') ? '硬通货，拿出来让对方家长闭嘴绰绰有余' : '不是最亮的牌，但配合其他条件也够用'}。${profile.job}这个职业，${profile.job.includes('互联网') || profile.job.includes('产品') ? '收入可以但工作节奏快，约会时间得靠挤' : profile.job.includes('体制') ? '稳定是最大的加分项，对方家长最吃这一套' : '还行，重点看收入和发展'}。

家境这块，${profile.family}，${profile.family.includes('体制内') || profile.family.includes('退休') ? '父母有保障不拖累你，这在婚恋市场上是硬通货' : '正常水平，不加分也不减分'}。${profile.siblings.includes('独生') ? '独生' + (isMale ? '子' : '女') + '身份意味着父母资源全给你' : '有兄弟姐妹，注意别让对方觉得你有负担'}。

关键加分项——${score >= 5.5 ? '颜值在线' : ''}${profile.education.includes('985') ? '、学历硬' : ''}${profile.siblings.includes('独生') ? '、独生' : ''}${profile.family.includes('退休') || profile.family.includes('体制') ? '、家庭稳定' : ''}，这几张牌打好了够用。

关键减分项——${bmi > 24 ? '体重管理有空间' : ''}${realHeight < (isMale ? 173 : 162) ? '身高稍矮' : ''}${profile.job.includes('互联网') ? '工作节奏快没时间社交' : ''}，${isMale ? '兄弟' : '姐妹'}这些得想办法对冲。

---

避雷：
别死卡${isMale ? '颜值' : '身高185'}——池子本来就不大，${isMale ? '化妆五分大有人在，找素颜好看的才靠谱' : '185+的男生不缺选择'}。
别${isMale ? '只约线上聊天不见面' : '把高收入当谈判筹码'}——${isMale ? '约会得靠见面，微信上聊出感情的概率极低' : '男生不会因为你挣得多就更爱你'}。
${profile.siblings.includes('独生') ? '' : '有弟弟/妹妹的对方如果父母无保障，三思。'}

---

三条行动建议：

第一，${bmi > 22 ? '体重管理先行，每降5斤视觉效果翻倍' : '保持身材，同时健身塑形让线条更紧致'}——这是ROI最高的项目。

第二，${isMale ? '穿搭升级，找个靠谱理发师' : '学一套自然妆容'}——外在提升0.5分的效果，三个月见效。

第三，主动扩大社交面——${profile.city}${isMale ? '多参加线下活动，质量靠数量堆' : '别只在圈内消化，跨行业找，对方时间规律能包容你的节奏'}。

去吧——先行动，再趋向完美。`;

  return { score, report };
}
