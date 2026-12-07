const GEMINI_MODELS = [
  process.env.GEMINI_MODEL_ID || 'gemini-flash-latest',
  'gemini-flash-lite-latest',
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
].filter(Boolean);

const PRIMARY_GEMINI_MODEL_ID = GEMINI_MODELS[0];

function getGeminiApiKey() {
  return (process.env.GEMINI_API_KEY || '').trim();
}

function formatMessagesForGemini(rawMessages = []) {
  const systemParts = [];
  const contents = [];

  for (const msg of rawMessages) {
    if (!msg) continue;
    const text = typeof msg.content === 'string' ? msg.content.trim() : '';
    if (!text) continue;

    if (msg.role === 'system') {
      systemParts.push({ text });
      continue;
    }

    const role = msg.role === 'assistant' ? 'model' : 'user';
    if (contents.length === 0 && role === 'model') {
      continue;
    }

    const prev = contents[contents.length - 1];
    if (prev && prev.role === role) {
      prev.parts[0].text += `\n\n${text}`;
    } else {
      contents.push({
        role,
        parts: [{ text }],
      });
    }
  }

  if (contents.length === 0) {
    contents.push({ role: 'user', parts: [{ text: 'Hello' }] });
  }

  const body = { contents };
  if (systemParts.length > 0) {
    body.systemInstruction = { parts: systemParts };
  }
  return body;
}

function buildGeminiRequestBody(rawMessages, options = {}) {
  const base = formatMessagesForGemini(rawMessages);
  base.generationConfig = {
    temperature: typeof options.temperature === 'number' ? options.temperature : 0.7,
    maxOutputTokens: typeof options.maxTokens === 'number' ? options.maxTokens : 800,
    thinkingConfig: { thinkingBudget: 0 },
  };
  return base;
}

function shouldFallbackModel(status) {
  return status === 404 || status === 429 || status === 503;
}

/**
 * Non-streaming chat completion via Google Gemini REST API.
 */
async function converseGemini(rawMessages, options = {}) {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    const err = new Error('GEMINI_API_KEY is not configured on the server');
    err.name = 'MissingGeminiKeyError';
    err.statusCode = 500;
    throw err;
  }

  const body = buildGeminiRequestBody(rawMessages, options);
  const candidates = Array.from(new Set(GEMINI_MODELS));
  let lastError = null;

  for (let i = 0; i < candidates.length; i++) {
    const modelId = candidates[i];
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelId)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(25000) : undefined,
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        const errMsg = errData?.error?.message || `Gemini HTTP ${res.status}`;
        const err = new Error(errMsg);
        err.statusCode = res.status;
        lastError = err;

        if (i < candidates.length - 1 && shouldFallbackModel(res.status)) {
          console.warn(`[Gemini] Model ${modelId} failed (${res.status}), trying next model...`);
          continue;
        }
        throw err;
      }

      const data = await res.json();
      const parts = data?.candidates?.[0]?.content?.parts || [];
      const text = parts.map((p) => (typeof p.text === 'string' ? p.text : '')).join('').trim();

      return {
        text,
        modelId,
        usage: data?.usageMetadata || null,
        stopReason: data?.candidates?.[0]?.finishReason || null,
      };
    } catch (err) {
      lastError = err;
      if (i < candidates.length - 1 && (!err.statusCode || shouldFallbackModel(err.statusCode))) {
        continue;
      }
      throw err;
    }
  }

  throw lastError || new Error('Gemini request failed');
}

/**
 * Streaming chat completion via Google Gemini SSE REST API.
 */
async function converseStreamGemini(rawMessages, options = {}, onDelta) {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    const err = new Error('GEMINI_API_KEY is not configured on the server');
    err.name = 'MissingGeminiKeyError';
    err.statusCode = 500;
    throw err;
  }

  const body = buildGeminiRequestBody(rawMessages, options);
  const candidates = Array.from(new Set(GEMINI_MODELS));
  let lastError = null;

  for (let i = 0; i < candidates.length; i++) {
    const modelId = candidates[i];
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelId)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(25000) : undefined,
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        const errMsg = errData?.error?.message || `Gemini Stream HTTP ${res.status}`;
        const err = new Error(errMsg);
        err.statusCode = res.status;
        lastError = err;

        if (i < candidates.length - 1 && shouldFallbackModel(res.status)) {
          console.warn(`[Gemini Stream] Model ${modelId} failed (${res.status}), trying next model...`);
          continue;
        }
        throw err;
      }

      let fullText = '';
      if (res.body && typeof res.body.getReader === 'function') {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed || !trimmed.startsWith('data: ')) continue;
            const payload = trimmed.slice(6);
            if (payload === '[DONE]') continue;
            try {
              const parsed = JSON.parse(payload);
              const parts = parsed?.candidates?.[0]?.content?.parts || [];
              const delta = parts.map((p) => (typeof p.text === 'string' ? p.text : '')).join('');
              if (delta) {
                fullText += delta;
                if (typeof onDelta === 'function') onDelta(delta);
              }
            } catch {
              // skip malformed chunk
            }
          }
        }
      } else {
        const fallback = await converseGemini(rawMessages, options);
        fullText = fallback.text;
        if (fullText && typeof onDelta === 'function') {
          onDelta(fullText);
        }
      }

      return { text: fullText, modelId };
    } catch (err) {
      lastError = err;
      if (i < candidates.length - 1 && (!err.statusCode || shouldFallbackModel(err.statusCode))) {
        continue;
      }
      throw err;
    }
  }

  throw lastError || new Error('Gemini streaming failed');
}

module.exports = {
  PRIMARY_GEMINI_MODEL_ID,
  converseGemini,
  converseStreamGemini,
};
