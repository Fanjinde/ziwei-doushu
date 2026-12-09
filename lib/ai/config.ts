import 'server-only';

export class AiConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AiConfigError';
  }
}

export interface AiRuntimeConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
}

/** OpenAI-compatible chat completions endpoint (no trailing slash). */
export function getAiRuntimeConfig(): AiRuntimeConfig {
  const provider = (process.env.AI_PROVIDER ?? 'deepseek').toLowerCase();

  if (provider === 'deepseek') {
    const apiKey = process.env.DEEPSEEK_API_KEY?.trim();
    if (!apiKey) {
      throw new AiConfigError('未配置 DEEPSEEK_API_KEY，请在 .env.local 中填写。');
    }
    return {
      baseUrl: (process.env.DEEPSEEK_BASE_URL ?? 'https://api.deepseek.com').replace(/\/$/, ''),
      apiKey,
      model: process.env.DEEPSEEK_MODEL ?? 'deepseek-chat',
    };
  }

  if (provider === 'mimo') {
    const apiKey = process.env.MIMO_API_KEY?.trim();
    const baseUrl = process.env.MIMO_BASE_URL?.trim().replace(/\/$/, '');
    const model = process.env.MIMO_MODEL?.trim();
    if (!apiKey || !baseUrl || !model) {
      throw new AiConfigError('MIMO 需配置 MIMO_API_KEY、MIMO_BASE_URL、MIMO_MODEL。');
    }
    return { baseUrl, apiKey, model };
  }

  throw new AiConfigError(`不支持的 AI_PROVIDER: ${provider}`);
}