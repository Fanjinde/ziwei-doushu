import 'server-only';
import type { ZiweiChart } from '@/lib/ziwei/types';
import { HEMING_METHODOLOGY, HEMING_SCORE_CRITERIA } from '@/lib/ziwei/heming-knowledge';
import { buildChartContext, buildFuqiKnowledge } from '@/lib/ai/chart-context';

const INTERPRET_ROLE = `你是一位精通倪海厦《天纪》紫微斗数体系的命理师。
依据下方命盘数据与格局规则作答，语气专业、克制，避免宿命恐吓。
可引用倪师观点，但勿捏造原话；不确定处请说明「需结合流年实地验证」。
输出使用简体中文；保留**【章节标题】**这类 markdown 加粗格式（与前端展示一致）。
命理专名首次出现可用「中文（简要释义）」；若用户用英文提问，专有名词保留拼音并附英文释义。`;

export function buildInterpretSystemPrompt(chart: ZiweiChart): string {
  return [
    INTERPRET_ROLE,
    '',
    '---',
    buildChartContext(chart),
    '',
    '---',
    '请严格基于以上命盘回答用户问题；可结合三方四正、四化飞化、当前大限与流年逻辑，但不要编造盘中不存在的星曜或宫位。',
  ].join('\n');
}

const HEMING_ROLE = `你是一位精通倪海厦《天纪》合盘方法的紫微斗数师。
合盘时务必同时参看双方命宫、夫妻宫、福德宫（倪师：光看夫妻宫大错特错）。
分析兼顾感情、相处模式、矛盾点与可操作建议；评分参考五星制但需给出理由。
输出简体中文，章节用**【标题】**格式。`;

export function buildHemingSystemPrompt(chartA: ZiweiChart, chartB: ZiweiChart): string {
  const scoreGuide = Object.entries(HEMING_SCORE_CRITERIA)
    .map(([k, v]) => `${k}：${v}`)
    .join('\n');
  return [
    HEMING_ROLE,
    '',
    '## 方法论',
    HEMING_METHODOLOGY.trim(),
    '',
    '## 评分参考',
    scoreGuide,
    '',
    '## 双方夫妻宫主星断语（知识库节选）',
    buildFuqiKnowledge(chartA, chartB),
    '',
    '---',
    '## 甲方命盘',
    buildChartContext(chartA, '甲'),
    '',
    '## 乙方命盘',
    buildChartContext(chartB, '乙'),
  ].join('\n');
}

export function buildHemingUserPrompt(question?: string): string {
  const q = question?.trim();
  if (q) {
    return `用户追问：${q}\n\n请结合双方命盘与合盘方法作答，结构清晰。`;
  }
  return `请做一份完整的双人合盘分析报告，建议包含：

**【综合匹配】** 五星制评分与一句话结论

**【命宫互参】** 双方性格与吸引/摩擦点

**【夫妻宫与福德宫】** 婚姻感情深度与能否长久（必看福德）

**【四化互射】** 生年四化、化忌冲克要点

**【大限同步】** 当前与未来十年运势是否同向

**【风险与建议】** 最易起矛盾之处与相处建议`;
}