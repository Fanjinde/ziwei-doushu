import 'server-only';
import type { Palace, Star, ZiweiChart } from '@/lib/ziwei/types';
import { detectPatterns } from '@/lib/ziwei/patterns';
import { STAR_IN_FUQI_GU } from '@/lib/ziwei/heming-knowledge';

const GENDER_LABEL: Record<string, string> = {
  male: '男',
  female: '女',
};

function describeStar(star: Star): string {
  let s = star.name;
  if (star.siHua) s += `化${star.siHua}`;
  if (star.brightnessRaw) s += `(${star.brightnessRaw})`;
  return s;
}

function formatPalace(p: Palace): string {
  const majors = p.stars.filter(s => s.type === 'major');
  const others = p.stars.filter(s => s.type !== 'major');
  const majorText = majors.length
    ? majors.map(describeStar).join('、')
    : p.borrowedStars?.length
      ? `空宫（借${p.borrowedFromName ?? '对宫'}：${p.borrowedStars.join('、')}）`
      : '空宫';
  const minorText = others.length ? others.map(describeStar).join('、') : '';
  const flags: string[] = [];
  if (p.isMingGong) flags.push('命宫');
  if (p.isShenGong) flags.push('身宫');
  if (p.isCurrentDaXian) flags.push('当前大限');
  if (p.daXianAge) flags.push(`大限${p.daXianAge[0]}–${p.daXianAge[1]}岁`);
  const self = p.selfSihua?.length
    ? `；宫干自化：${p.selfSihua.map(m => `${m.starName}化${m.siHua}`).join('、')}`
    : '';
  const head = `${p.name}${flags.length ? `【${flags.join('·')}】` : ''}：主星 ${majorText}`;
  return minorText ? `${head}；辅星 ${minorText}${self}` : `${head}${self}`;
}

function birthLine(chart: ZiweiChart, label?: string): string {
  const b = chart.birthInfo;
  const prefix = label ? `${label}：` : '';
  const loc = [b.province, b.city].filter(Boolean).join('');
  const pillars = chart.lunarInfo.fourPillars?.join(' ') ?? '';
  return [
    prefix + `公历 ${b.year}-${b.month}-${b.day}，${GENDER_LABEL[b.gender] ?? b.gender}，${chart.yinYangGender ?? ''}`,
    loc ? `出生地 ${loc}` : null,
    `五行局 ${chart.wuxingJuName}，命主 ${chart.mingZhu ?? '—'}，身主 ${chart.shenZhu ?? '—'}`,
    pillars ? `四柱 ${pillars}` : null,
    `虚岁 ${chart.currentAge}，当前大限 ${chart.daXians[chart.currentDaXianIndex]?.palaceName ?? '—'}`,
  ].filter(Boolean).join('；');
}

function patternBlock(chart: ZiweiChart): string {
  const patterns = detectPatterns(chart);
  if (!patterns.length) return '（未识别到典型格局，请依星曜与四化自行分析）';
  return patterns
    .slice(0, 12)
    .map(p => `· ${p.name}（${p.level}）：${p.description}`)
    .join('\n');
}

/** 命盘结构化摘要，供 LLM 解读使用 */
export function buildChartContext(chart: ZiweiChart, label?: string): string {
  const palaces = chart.palaces.map(formatPalace).join('\n');
  return [
    '## 出生与运程',
    birthLine(chart, label),
    '',
    '## 十二宫星曜',
    palaces,
    '',
    '## 格局识别（规则库）',
    patternBlock(chart),
  ].join('\n');
}

function fuqiMajorStars(chart: ZiweiChart): string[] {
  const fq = chart.palaces.find(p => p.name === '夫妻宫');
  if (!fq) return [];
  return fq.stars.filter(s => s.type === 'major').map(s => s.name);
}

/** 合盘附带的夫妻宫主星断语（取自开源知识库） */
export function buildFuqiKnowledge(chartA: ZiweiChart, chartB: ZiweiChart): string {
  const names = new Set([...fuqiMajorStars(chartA), ...fuqiMajorStars(chartB)]);
  const lines: string[] = [];
  for (const name of names) {
    const row = STAR_IN_FUQI_GU[name];
    if (!row) continue;
    lines.push(
      `### 夫妻宫 · ${name}\n${row.summary}\n吉：${row.good}\n忌：${row.bad}\n配偶：${row.spouse_traits}${row.ni_quote ? `\n倪师：${row.ni_quote}` : ''}`,
    );
  }
  return lines.length ? lines.join('\n\n') : '（双方夫妻宫主星断语见总方法论）';
}