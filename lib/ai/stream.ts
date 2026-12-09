import 'server-only';
import { getAiRuntimeConfig, AiConfigError } from '@/lib/ai/config';

export type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string };

function sseLine(payload: string): Uint8Array {
  return new TextEncoder().encode(`data: ${payload}\n\n`);
}

/**
 * 调用 OpenAI 兼容的 chat/completions，并把流转换为前端约定的 SSE：
 * data: {"delta":{"text":"..."}}\n\n 以及结尾 data: [DONE]\n\n
 */
export async function createChatSseResponse(messages: ChatMessage[]): Promise<Response> {
  const config = getAiRuntimeConfig();
  const url = `${config.baseUrl}/chat/completions`;
  const upstream = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.model,
      messages,
      stream: true,
      temperature: 0.65,
      max_tokens: 4096,
    }),
  });

  if (!upstream.ok) {
    const body = await upstream.text().catch(() => '');
    throw new AiConfigError(
      `模型请求失败（${upstream.status}）${body ? `：${body.slice(0, 500)}` : ''}`,
    );
  }
  if (!upstream.body) throw new AiConfigError('模型未返回流式响应');

  const reader = upstream.body.getReader();
  let buffer = '';

  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          controller.enqueue(sseLine('[DONE]'));
          controller.close();
          return;
        }
        buffer += new TextDecoder().decode(value, { stream: true });
        const parts = buffer.split('\n');
        buffer = parts.pop() ?? '';
        let yielded = false;
        for (const raw of parts) {
          const line = raw.endsWith('\r') ? raw.slice(0, -1) : raw;
          if (!line.startsWith('data: ')) continue;
          const data = line.slice(6).trim();
          if (data === '[DONE]') {
            controller.enqueue(sseLine('[DONE]'));
            controller.close();
            return;
          }
          try {
            const json = JSON.parse(data) as {
              choices?: { delta?: { content?: string } }[];
            };
            const text = json.choices?.[0]?.delta?.content;
            if (text) {
              controller.enqueue(sseLine(JSON.stringify({ delta: { text } })));
              yielded = true;
              break;
            }
          } catch {
            /* skip malformed chunk */
          }
        }
        if (yielded) return;
      }
    },
    cancel() {
      reader.cancel();
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}