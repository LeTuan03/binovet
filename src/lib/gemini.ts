import { seoService } from '@/services/seo.service';
import { AiProvider } from '@/types/seo';

export interface AiImageInput {
  mimeType: string;
  data: string; // base64
}

export interface AiCallOptions {
  prompt: string;
  systemInstruction?: string;
  temperature?: number;
  jsonMode?: boolean;
  images?: AiImageInput[];
  overrideProvider?: AiProvider;
  overrideApiKey?: string;
  overrideModel?: string;
}

export type GeminiCallOptions = AiCallOptions;

const DEFAULT_SYSTEM_CONTEXT = `Bạn là chuyên gia SEO cấp cao và chuyên gia nội dung ngành Dược thú y – Chăn nuôi tại BINOVET (BIOTECHNOLOGY VETERINARY.,J.S.C - Nhà máy sản xuất dược thú y công nghệ USA đạt chuẩn GMP-WHO tại Việt Nam).
Nguyên tắc viết bài:
- Chính xác về chuyên môn thú y, an toàn sinh học, không bịa đặt liều lượng cụ thể nếu không chắc chắn (luôn khuyến cáo tham khảo bác sĩ thú y hoặc hướng dẫn trên bao bì).
- Viết tự nhiên, mạch lạc, giàu giá trị thực tiễn cho người chăn nuôi, chủ trang trại và đại lý thú y.
- Tối ưu chuẩn SEO Google: cấu trúc Heading rõ ràng (H2, H3), từ khóa phân bổ tự nhiên, đoạn mở bài hấp dẫn chứa từ khóa chính.`;

function extractJsonFromText(raw: string): any {
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenceMatch?.[1]) {
      return JSON.parse(fenceMatch[1].trim());
    }
    const firstBrace = trimmed.indexOf('{');
    const lastBrace = trimmed.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(trimmed.slice(firstBrace, lastBrace + 1));
    }
    throw new Error('Không thể phân tích JSON phản hồi từ AI');
  }
}

export async function listAvailableModels(
  provider: AiProvider,
  overrideApiKey?: string
): Promise<Array<{ id: string; displayName: string }>> {
  const cfg = await seoService.getAiConfig();

  if (provider === 'groq') {
    const apiKey = (overrideApiKey || cfg.groq.apiKey || '').trim();
    if (!apiKey) throw new Error('Chưa nhập Groq API Key.');

    const res = await fetch('https://api.groq.com/openai/v1/models', {
      method: 'GET',
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(payload?.error?.message || `Không thể tải model Groq (HTTP ${res.status})`);
    }
    return (payload?.data || [])
      .map((m: any) => ({
        id: String(m.id || ''),
        displayName: String(m.id || ''),
      }))
      .filter((m: any) => Boolean(m.id) && !/whisper|guard|tts|audio/i.test(m.id));
  }

  if (provider === 'openrouter') {
    const apiKey = (overrideApiKey || cfg.openrouter.apiKey || '').trim();
    const res = await fetch('https://openrouter.ai/api/v1/models', {
      method: 'GET',
      headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {},
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(payload?.error?.message || `Không thể tải model OpenRouter (HTTP ${res.status})`);
    }
    const all: Array<{ id: string; displayName: string }> = (payload?.data || []).map((m: any) => ({
      id: String(m.id || ''),
      displayName: String(m.name || m.id || ''),
    }));
    const freeModels = all.filter((m) => m.id.endsWith(':free') || m.id === 'openrouter/free');
    const paidModels = all.filter((m) => !m.id.endsWith(':free') && m.id !== 'openrouter/free').slice(0, 40);
    return [
      { id: 'openrouter/free', displayName: 'openrouter/free (Tự động chọn model miễn phí)' },
      ...freeModels.filter((m) => m.id !== 'openrouter/free'),
      ...paidModels,
    ];
  }

  // Gemini
  const apiKey = (overrideApiKey || cfg.gemini.apiKey || '').trim();
  if (!apiKey) throw new Error('Chưa nhập Gemini API Key.');

  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models', {
    method: 'GET',
    headers: { 'x-goog-api-key': apiKey },
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(payload?.error?.message || `Không thể lấy danh sách model Gemini (HTTP ${res.status})`);
  }

  return (payload?.models || [])
    .filter((m: any) =>
      Array.isArray(m.supportedGenerationMethods)
        ? m.supportedGenerationMethods.includes('generateContent')
        : true
    )
    .map((m: any) => ({
      id: String(m.name || '').replace(/^models\//, ''),
      displayName: String(m.displayName || m.name || '').replace(/^models\//, ''),
    }))
    .filter((m: any) => Boolean(m.id) && m.id.includes('gemini'));
}

async function callOpenAiCompatible(params: {
  provider: 'groq' | 'openrouter';
  apiKey: string;
  model: string;
  systemText: string;
  prompt: string;
  temperature?: number;
  jsonMode?: boolean;
}): Promise<{ text: string; json?: any; model: string }> {
  const endpoint =
    params.provider === 'groq'
      ? 'https://api.groq.com/openai/v1/chat/completions'
      : 'https://openrouter.ai/api/v1/chat/completions';

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${params.apiKey}`,
  };

  if (params.provider === 'openrouter') {
    headers['HTTP-Referer'] = 'https://binovet.com.vn';
    headers['X-Title'] = 'BINOVET SEO & AI';
  }

  const systemFinal = params.jsonMode
    ? `${params.systemText}\n\nQUAN TRỌNG: Chỉ trả về duy nhất 1 đối tượng JSON hợp lệ, không kèm văn bản giải thích ngoài JSON.`
    : params.systemText;

  const makeBody = (useResponseFormat: boolean) => ({
    model: params.model,
    messages: [
      { role: 'system', content: systemFinal },
      { role: 'user', content: params.prompt },
    ],
    ...(typeof params.temperature === 'number' ? { temperature: params.temperature } : {}),
    ...(useResponseFormat ? { response_format: { type: 'json_object' } } : {}),
  });

  let res = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify(makeBody(Boolean(params.jsonMode))),
  });

  let payload = await res.json().catch(() => ({}));

  // Some free OpenRouter models don't support response_format=json_object — retry without it
  if (!res.ok && params.jsonMode && res.status === 400) {
    res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(makeBody(false)),
    });
    payload = await res.json().catch(() => ({}));
  }

  if (!res.ok) {
    const errMsg =
      payload?.error?.message ||
      `${params.provider.toUpperCase()} API trả về lỗi HTTP ${res.status}`;
    throw new Error(errMsg);
  }

  const text: string = payload?.choices?.[0]?.message?.content || '';
  if (!text) {
    throw new Error(`${params.provider.toUpperCase()} không trả về nội dung.`);
  }

  const usedModel = payload?.model ? `${params.provider}:${payload.model}` : `${params.provider}:${params.model}`;
  if (params.jsonMode) {
    return { text, json: extractJsonFromText(text), model: usedModel };
  }
  return { text, model: usedModel };
}

async function callGoogleGemini(params: {
  apiKey: string;
  model: string;
  systemText: string;
  prompt: string;
  images?: AiImageInput[];
  temperature?: number;
  jsonMode?: boolean;
}): Promise<{ text: string; json?: any; model: string }> {
  const cleanModel = params.model.replace(/^models\//, '');
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    cleanModel
  )}:generateContent`;

  const isGemini3OrNewer = /^gemini-[3-9]/i.test(cleanModel);
  const generationConfig: Record<string, any> = {
    ...(params.jsonMode ? { responseMimeType: 'application/json' } : {}),
  };
  if (!isGemini3OrNewer && typeof params.temperature === 'number') {
    generationConfig.temperature = params.temperature;
  }

  const parts: Array<Record<string, any>> = [{ text: params.prompt }];
  if (params.images && params.images.length > 0) {
    for (const img of params.images) {
      parts.push({
        inline_data: {
          mime_type: img.mimeType,
          data: img.data,
        },
      });
    }
  }

  const body: Record<string, any> = {
    system_instruction: { parts: [{ text: params.systemText }] },
    contents: [{ role: 'user', parts }],
    ...(Object.keys(generationConfig).length > 0 ? { generationConfig } : {}),
  };

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': params.apiKey,
    },
    body: JSON.stringify(body),
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(payload?.error?.message || `Gemini API trả về lỗi HTTP ${res.status}`);
  }

  const text: string =
    payload?.candidates?.[0]?.content?.parts
      ?.map((p: any) => p?.text || '')
      .join('') || '';

  if (!text) {
    throw new Error('Gemini AI không trả về nội dung (empty response).');
  }

  if (params.jsonMode) {
    return { text, json: extractJsonFromText(text), model: `gemini:${cleanModel}` };
  }
  return { text, model: `gemini:${cleanModel}` };
}

export async function callAi(
  options: AiCallOptions
): Promise<{ text: string; json?: any; model: string; provider: AiProvider }> {
  const cfg = await seoService.getAiConfig();
  const primaryProvider: AiProvider = options.overrideProvider || cfg.provider || 'groq';
  const systemText = [
    DEFAULT_SYSTEM_CONTEXT,
    `Giọng văn mặc định: ${cfg.defaultTone}`,
    options.systemInstruction,
  ]
    .filter(Boolean)
    .join('\n\n');

  const invokeProvider = async (
    provider: AiProvider,
    explicitKey?: string,
    explicitModel?: string
  ) => {
    if (provider === 'groq') {
      const apiKey = (explicitKey || cfg.groq.apiKey || '').trim();
      const model = (explicitModel || cfg.groq.model || 'openai/gpt-oss-120b').trim();
      if (!apiKey) throw new Error('Chưa cấu hình Groq API Key.');
      const res = await callOpenAiCompatible({
        provider: 'groq',
        apiKey,
        model,
        systemText,
        prompt: options.prompt,
        temperature: options.temperature,
        jsonMode: options.jsonMode,
      });
      return { ...res, provider };
    }

    if (provider === 'openrouter') {
      const apiKey = (explicitKey || cfg.openrouter.apiKey || '').trim();
      const model = (explicitModel || cfg.openrouter.model || 'openrouter/free').trim();
      if (!apiKey) throw new Error('Chưa cấu hình OpenRouter API Key.');
      const res = await callOpenAiCompatible({
        provider: 'openrouter',
        apiKey,
        model,
        systemText,
        prompt: options.prompt,
        temperature: options.temperature,
        jsonMode: options.jsonMode,
      });
      return { ...res, provider };
    }

    const apiKey = (explicitKey || cfg.gemini.apiKey || '').trim();
    const model = (explicitModel || cfg.gemini.model || 'gemini-3.8-flash').trim();
    if (!apiKey) throw new Error('Chưa cấu hình Gemini API Key.');
    const res = await callGoogleGemini({
      apiKey,
      model,
      systemText,
      prompt: options.prompt,
      images: options.images,
      temperature: options.temperature,
      jsonMode: options.jsonMode,
    });
    return { ...res, provider };
  };

  // Explicit test mode (no fallback)
  if (options.overrideProvider || options.overrideApiKey) {
    return invokeProvider(primaryProvider, options.overrideApiKey, options.overrideModel);
  }

  // Build ordered provider list (primary first, then configured fallbacks if autoFallback is enabled)
  const candidates: AiProvider[] = [primaryProvider];
  if (cfg.autoFallback) {
    const others: AiProvider[] = (['groq', 'openrouter', 'gemini'] as AiProvider[]).filter(
      (p) => p !== primaryProvider
    );
    for (const p of others) {
      if (p === 'groq' && cfg.groq.apiKey) candidates.push('groq');
      if (p === 'openrouter' && cfg.openrouter.apiKey) candidates.push('openrouter');
      if (p === 'gemini' && cfg.gemini.apiKey) candidates.push('gemini');
    }
  }

  // Ensure at least one key exists
  const hasAny =
    Boolean(cfg.groq.apiKey) || Boolean(cfg.openrouter.apiKey) || Boolean(cfg.gemini.apiKey);
  if (!hasAny) {
    throw new Error(
      'Chưa cấu hình API Key nào (Groq / OpenRouter / Gemini). Vui lòng vào mục Cấu hình AI để nhập API Key.'
    );
  }

  let lastError: any = null;
  for (const p of candidates) {
    try {
      return await invokeProvider(p);
    } catch (err: any) {
      lastError = err;
      console.warn(`AI provider "${p}" failed, trying next if available:`, err?.message);
    }
  }

  throw lastError || new Error('Không thể gọi AI provider nào');
}

export const callGemini = callAi;
export const listAvailableGeminiModels = (apiKey?: string) => listAvailableModels('gemini', apiKey);
