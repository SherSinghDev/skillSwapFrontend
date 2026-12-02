const {
  BedrockRuntimeClient,
  ConverseCommand,
  ConverseStreamCommand,
} = require('@aws-sdk/client-bedrock-runtime');

const BEDROCK_REGION =
  process.env.BEDROCK_REGION ||
  process.env.AWS_REGION ||
  process.env.AWS_DEFAULT_REGION ||
  'us-east-1';

const PRIMARY_MODEL_ID =
  process.env.BEDROCK_MODEL_ID || 'amazon.nova-2-lite-v1:0';

// Uses EC2 Instance Profile IAM role (leteski-ec2-ai-s3-role) automatically — no static keys required
const bedrockClient = new BedrockRuntimeClient({
  region: BEDROCK_REGION,
});

/**
 * Determine fallback cross-region inference profile IDs if Bedrock requires an inference profile
 * in the configured region instead of the bare foundation model ID.
 */
function getModelCandidates() {
  const candidates = [PRIMARY_MODEL_ID];
  if (!PRIMARY_MODEL_ID.includes('.amazon.') && PRIMARY_MODEL_ID.startsWith('amazon.')) {
    const regionLower = BEDROCK_REGION.toLowerCase();
    if (regionLower.startsWith('ap-')) {
      candidates.push(`apac.${PRIMARY_MODEL_ID}`);
    } else if (regionLower.startsWith('eu-')) {
      candidates.push(`eu.${PRIMARY_MODEL_ID}`);
    } else {
      candidates.push(`us.${PRIMARY_MODEL_ID}`);
    }
    candidates.push(`global.${PRIMARY_MODEL_ID}`);
  }
  return Array.from(new Set(candidates));
}

function isInferenceProfileRequiredError(err) {
  const msg = String(err?.message || '').toLowerCase();
  return (
    err?.name === 'ValidationException' &&
    (msg.includes('inference profile') ||
      msg.includes('on-demand throughput') ||
      msg.includes('operation not allowed'))
  );
}

/**
 * Convert OpenAI/Chat-style [{ role: 'system'|'user'|'assistant', content }] messages
 * into valid Bedrock Converse { system, messages } structures:
 *  - Extracts system messages into `system` blocks
 *  - Strips leading assistant greetings (Bedrock Converse requires conversations to start with 'user')
 *  - Merges consecutive same-role messages so turns strictly alternate user <-> assistant
 */
function formatMessagesForConverse(rawMessages = []) {
  const systemBlocks = [];
  const normalized = [];

  for (const msg of rawMessages) {
    if (!msg) continue;
    const text = typeof msg.content === 'string' ? msg.content.trim() : '';
    if (!text) continue;

    if (msg.role === 'system') {
      systemBlocks.push({ text });
      continue;
    }

    const role = msg.role === 'assistant' ? 'assistant' : 'user';
    if (normalized.length === 0 && role === 'assistant') {
      // Bedrock Converse requires first non-system message to be 'user'
      continue;
    }

    const prev = normalized[normalized.length - 1];
    if (prev && prev.role === role) {
      prev.content[0].text += `\n\n${text}`;
    } else {
      normalized.push({
        role,
        content: [{ text }],
      });
    }
  }

  if (normalized.length === 0) {
    normalized.push({
      role: 'user',
      content: [{ text: 'Hello' }],
    });
  }

  return { system: systemBlocks, messages: normalized };
}

function buildConverseParams(modelId, rawMessages, options = {}) {
  const { system, messages } = formatMessagesForConverse(rawMessages);
  const params = {
    modelId,
    messages,
    inferenceConfig: {
      temperature: typeof options.temperature === 'number' ? options.temperature : 0.7,
      maxTokens: typeof options.maxTokens === 'number' ? options.maxTokens : 800,
    },
  };

  if (system.length > 0) {
    params.system = system;
  }

  return params;
}

/**
 * Call Amazon Nova 2 Lite via AWS Bedrock ConverseCommand (non-streaming).
 */
async function converseNova(rawMessages, options = {}) {
  const candidates = getModelCandidates();
  let lastError = null;

  for (let i = 0; i < candidates.length; i++) {
    const modelId = candidates[i];
    try {
      const command = new ConverseCommand(buildConverseParams(modelId, rawMessages, options));
      const response = await bedrockClient.send(command);

      const contentParts = response?.output?.message?.content || [];
      const text = contentParts
        .map((part) => (typeof part.text === 'string' ? part.text : ''))
        .join('')
        .trim();

      return {
        text,
        modelId,
        usage: response?.usage || null,
        stopReason: response?.stopReason || null,
      };
    } catch (err) {
      lastError = err;
      const hasMoreCandidates = i < candidates.length - 1;
      if (hasMoreCandidates && isInferenceProfileRequiredError(err)) {
        console.warn(`[Bedrock] Model ${modelId} requires inference profile, trying next candidate...`);
        continue;
      }
      throw err;
    }
  }

  throw lastError || new Error('Bedrock Converse request failed.');
}

/**
 * Stream Amazon Nova 2 Lite response via AWS Bedrock ConverseStreamCommand.
 * Invokes `onDelta(textChunk)` for each streamed token delta.
 */
async function converseStreamNova(rawMessages, options = {}, onDelta) {
  const candidates = getModelCandidates();
  let lastError = null;

  for (let i = 0; i < candidates.length; i++) {
    const modelId = candidates[i];
    try {
      const command = new ConverseStreamCommand(buildConverseParams(modelId, rawMessages, options));
      const response = await bedrockClient.send(command);

      let fullText = '';
      if (response && response.stream) {
        for await (const event of response.stream) {
          const delta = event?.contentBlockDelta?.delta?.text;
          if (typeof delta === 'string' && delta.length > 0) {
            fullText += delta;
            if (typeof onDelta === 'function') {
              onDelta(delta);
            }
          }
        }
      }

      return { text: fullText, modelId };
    } catch (err) {
      lastError = err;
      const hasMoreCandidates = i < candidates.length - 1;
      if (hasMoreCandidates && isInferenceProfileRequiredError(err)) {
        console.warn(`[Bedrock Stream] Model ${modelId} requires inference profile, trying next candidate...`);
        continue;
      }
      throw err;
    }
  }

  throw lastError || new Error('Bedrock ConverseStream request failed.');
}

module.exports = {
  BEDROCK_REGION,
  PRIMARY_MODEL_ID,
  formatMessagesForConverse,
  converseNova,
  converseStreamNova,
};
