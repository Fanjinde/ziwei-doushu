import { AiConfigError } from '@/lib/ai/config';
import { buildHemingSystemPrompt, buildHemingUserPrompt } from '@/lib/ai/prompts';
import { createChatSseResponse } from '@/lib/ai/stream';
import type { ZiweiChart } from '@/lib/ziwei/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Body = {
  chartA?: ZiweiChart;
  chartB?: ZiweiChart;
  question?: string;
};

function isChart(x: unknown): x is ZiweiChart {
  return !!x && typeof x === 'object' && Array.isArray((x as ZiweiChart).palaces);
}

export async function POST(req: Request) {
  let body: Body;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: '无效 JSON' }, { status: 400 });
  }

  if (!isChart(body.chartA) || !isChart(body.chartB)) {
    return Response.json({ error: '缺少 chartA 或 chartB' }, { status: 400 });
  }

  const system = buildHemingSystemPrompt(body.chartA, body.chartB);
  const user = buildHemingUserPrompt(body.question);

  try {
    return await createChatSseResponse([
      { role: 'system', content: system },
      { role: 'user', content: user },
    ]);
  } catch (e) {
    const message = e instanceof AiConfigError ? e.message : '合盘服务异常';
    const status = e instanceof AiConfigError ? 503 : 500;
    return Response.json({ error: message }, { status });
  }
}