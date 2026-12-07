/**
 * leteski AI client — powered by backend AWS Bedrock (Amazon Nova 2 Lite: amazon.nova-2-lite-v1:0)
 * via Converse / ConverseStream APIs authenticated via EC2 IAM Role (no client API keys required).
 */
import url from '@/constants/backurl';

const MAX_RETRIES = 2;
const BASE_DELAY_MS = 1200;

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface StreamChunk {
  delta: string;
  done: boolean;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function isRetryable(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
}

/**
 * Send a chat completion request through the backend Bedrock Converse API.
 */
export async function chatCompletion(
  messages: ChatMessage[],
  options?: { temperature?: number; maxTokens?: number; useAppContext?: boolean }
): Promise<string> {
  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), 25000) : null;
    try {
      const res = await fetch(`${url}/ai/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages,
          temperature: options?.temperature ?? 0.7,
          maxTokens: options?.maxTokens ?? 800,
          ...(options?.useAppContext ? { useAppContext: true } : {}),
        }),
        signal: controller?.signal,
      });
      if (timeoutId) clearTimeout(timeoutId);

      if (isRetryable(res.status) && attempt < MAX_RETRIES) {
        await sleep(BASE_DELAY_MS * Math.pow(2, attempt));
        continue;
      }

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.message || `AI service error (${res.status})`);
      }

      return data?.text || data?.content || '';
    } catch (err: any) {
      if (timeoutId) clearTimeout(timeoutId);
      lastError = err;
      if (attempt < MAX_RETRIES && !err?.message?.includes('AI service error')) {
        await sleep(BASE_DELAY_MS * Math.pow(2, attempt));
        continue;
      }
      throw err;
    }
  }

  throw lastError || new Error('AI service is currently unavailable.');
}

/**
 * Stream a chat completion through the backend AI SSE API.
 * Falls back smoothly to non-streaming /ai/chat if streaming times out, fails, or is unavailable.
 */
export async function chatCompletionStream(
  messages: ChatMessage[],
  onChunk: (delta: string) => void,
  options?: { temperature?: number; maxTokens?: number; useAppContext?: boolean }
): Promise<void> {
  let emittedAny = false;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const streamTimeoutId = controller ? setTimeout(() => controller.abort(), 12000) : null;

  try {
    const res = await fetch(`${url}/ai/chat/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages,
        temperature: options?.temperature ?? 0.7,
        maxTokens: options?.maxTokens ?? 800,
        ...(options?.useAppContext ? { useAppContext: true } : {}),
      }),
      signal: controller?.signal,
    });

    if (res.ok && res.body && typeof (res.body as any).getReader === 'function') {
      const reader = (res.body as any).getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (streamTimeoutId) clearTimeout(streamTimeoutId);
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || !trimmed.startsWith('data: ')) continue;
          const payload = trimmed.slice(6);
          if (payload === '[DONE]') {
            if (emittedAny) return;
            break;
          }
          try {
            const parsed = JSON.parse(payload);
            if (parsed?.error) {
              throw new Error(parsed.error);
            }
            if (typeof parsed?.delta === 'string' && parsed.delta.length > 0) {
              emittedAny = true;
              onChunk(parsed.delta);
            }
          } catch (parseErr: any) {
            if (parseErr?.message && !parseErr.message.includes('JSON')) {
              throw parseErr;
            }
          }
        }
      }
      if (emittedAny) return;
    }
  } catch (streamErr) {
    // Fall through to reliable non-streaming /ai/chat fallback if nothing was streamed yet
    if (emittedAny) return;
  } finally {
    if (streamTimeoutId) clearTimeout(streamTimeoutId);
  }

  // Reliable non-streaming fallback when ReadableStream is unavailable or SSE stream timed out
  const fullText = await chatCompletion(messages, options);
  if (fullText) {
    const words = fullText.split(' ');
    for (let i = 0; i < words.length; i++) {
      onChunk(words[i] + (i < words.length - 1 ? ' ' : ''));
      await sleep(15);
    }
  }
}

/**
 * Generate a compelling skill description for teachers (strictly under 300 characters).
 */
export async function generateSkillDescription(
  skillTitle: string,
  category: string,
  level: string
): Promise<string> {
  const messages: ChatMessage[] = [
    {
      role: 'system',
      content:
        'You are a helpful assistant for leteski, a skill-exchange platform. Write concise, compelling skill descriptions for teachers. STRICT REQUIREMENT: The description MUST be under 280 characters in total (around 2 short punchy sentences). Do NOT use markdown, emojis, or headers.',
    },
    {
      role: 'user',
      content: `Write a short skill description (MAX 280 characters):\nTitle: ${skillTitle}\nCategory: ${category}\nLevel: ${level}\n\nHighlight what students will learn and what makes this class great in under 280 chars.`,
    },
  ];
  const result = await chatCompletion(messages, { temperature: 0.7, maxTokens: 150 });
  const trimmed = result.trim();
  if (trimmed.length > 300) {
    const periodIdx = trimmed.slice(0, 300).lastIndexOf('.');
    if (periodIdx > 100) {
      return trimmed.slice(0, periodIdx + 1).trim();
    }
    return trimmed.slice(0, 297).trim() + '...';
  }
  return trimmed;
}

/**
 * Generate a compelling class description for teachers (concise and under 500 characters).
 */
export async function generateClassDescription(
  title: string,
  category: string,
  level: string,
  sessionType: string
): Promise<string> {
  const messages: ChatMessage[] = [
    {
      role: 'system',
      content:
        'You are a helpful assistant for leteski, a skill-exchange platform. Write compelling, concise class descriptions. Keep it 2-3 sentences (MAX 450 characters), informative and exciting. Do not use markdown, emojis, or headers.',
    },
    {
      role: 'user',
      content: `Write a class description (under 450 characters):\nTitle: ${title}\nCategory: ${category}\nLevel: ${level}\nSession type: ${sessionType}\n\nDescribe what students will learn and why they should join.`,
    },
  ];
  const result = await chatCompletion(messages, { temperature: 0.7, maxTokens: 250 });
  const trimmed = result.trim();
  if (trimmed.length > 500) {
    const periodIdx = trimmed.slice(0, 500).lastIndexOf('.');
    if (periodIdx > 200) {
      return trimmed.slice(0, periodIdx + 1).trim();
    }
    return trimmed.slice(0, 497).trim() + '...';
  }
  return trimmed;
}

export interface SmartSearchIntent {
  keywords: string[];
  category: string | null;
  level: string | null;
  maxPrice: number | null;
  isFreeOnly: boolean;
  intentTab: string | null;
  summary: string;
}

export interface SmartSearchClassResult {
  id: string;
  title: string;
  category: string;
  subCategory?: string;
  level: string;
  seatPriceCredits: number;
  sessionType?: string;
  startISO?: string;
  coverImageUrl?: string;
  teacherName: string;
  teacherUsername?: string;
}

export interface SmartSearchResponse {
  success: boolean;
  intent: SmartSearchIntent;
  skills: any[];
  classes: SmartSearchClassResult[];
  summary: string;
}

/**
 * Understand natural-language search (budget, skill, category, level) via backend AI + MongoDB.
 */
export async function smartSearchAI(query: string, activeTab?: string): Promise<SmartSearchResponse> {
  const res = await fetch(`${url}/ai/smart-search`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: query.trim(), activeTab }),
  });

  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success) {
    throw new Error(data?.message || `Smart search failed (${res.status})`);
  }

  return data as SmartSearchResponse;
}

/**
 * Generate a match insight explaining why two users are a good match.
 */
export async function generateMatchInsight(
  userName: string,
  userSkills: string[],
  matchName: string,
  matchSkills: string[],
  youCanLearn: string[],
  theyCanLearn: string[]
): Promise<string> {
  const messages: ChatMessage[] = [
    {
      role: 'system',
      content:
        'You are a friendly matchmaker assistant for leteski, a skill-exchange platform. Explain why two people are a great match in 1-2 short sentences. Be warm, specific, and encouraging. Do not use markdown.',
    },
    {
      role: 'user',
      content: `${userName} offers: ${userSkills.join(', ') || 'N/A'}\n${matchName} offers: ${matchSkills.join(', ') || 'N/A'}\n${userName} can learn from ${matchName}: ${youCanLearn.join(', ') || 'N/A'}\n${matchName} can learn from ${userName}: ${theyCanLearn.join(', ') || 'N/A'}\n\nExplain why this is a great match in 1-2 sentences.`,
    },
  ];
  const result = await chatCompletion(messages, { temperature: 0.7, maxTokens: 300 });
  return result.trim();
}
