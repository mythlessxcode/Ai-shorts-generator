const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
const FALLBACK_GEMINI_MODEL = "gemini-3.5-flash";

export type GeminiPart =
  | { text: string }
  | { inline_data: { mime_type: string; data: string } };

export type GeminiGenerationConfig = {
  temperature?: number;
  responseMimeType?: string;
  responseSchema?: Record<string, unknown>;
};

export function geminiModel() {
  return process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;
}

async function requestGemini(
  model: string,
  parts: GeminiPart[],
  generationConfig?: GeminiGenerationConfig,
) {
  return fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts }],
        ...(generationConfig ? { generationConfig } : {}),
      }),
    },
  );
}

/**
 * Calls the Gemini generateContent REST API and returns the first text part.
 * Falls back once to the standard Flash model on 404/503 if no custom model is pinned.
 */
export async function generateGeminiContent(
  parts: GeminiPart[],
  generationConfig?: GeminiGenerationConfig,
) {
  const model = geminiModel();
  let response = await requestGemini(model, parts, generationConfig);

  if (
    !response.ok &&
    !process.env.GEMINI_MODEL &&
    model !== FALLBACK_GEMINI_MODEL &&
    (response.status === 404 || response.status === 503)
  ) {
    response = await requestGemini(
      FALLBACK_GEMINI_MODEL,
      parts,
      generationConfig,
    );
  }

  if (!response.ok) {
    throw new Error(`Gemini failed (${response.status}).`);
  }

  const payload = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  return payload.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
}
