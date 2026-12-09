import { AiConfigError } from '@/lib/ai/config';
import { buildInterpretSystemPrompt } from '@/lib/ai/prompts';
import { createChatSseResponse } from '@/lib/ai/stream';
import type { ZiweiChart } from '@/lib/ziwei/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Body = {
  chart?: ZiweiChart;
  messages?: { role: 'user' | 'assistant'; content: string }[];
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

  if (!isChart(body.chart)) {
    return Response.json({ error: '缺少 chart' }, { status: 400 });
  }
  const messages = body.messages;
  if (!Array.isArray(messages) || !messages.length) {
    return Response.json({ error: '缺少 messages' }, { status: 400 });
  }

  const system = buildInterpretSystemPrompt(body.chart);
  const chatMessages = [
    { role: 'system' as const, content: system },
    ...messages.filter(m => m?.role === 'user' || m?.role === 'assistant').map(m => ({
      role: m.role as 'user' | 'assistant',
      content: String(m.content ?? ''),
    })),
  ];

  try {
    return await createChatSseResponse(chatMessages);
  } catch (e) {
    const message = e instanceof AiConfigError ? e.message : '解读服务异常';
    const status = e instanceof AiConfigError ? 503 : 500;
    return Response.json({ error: message }, { status });
  }
}