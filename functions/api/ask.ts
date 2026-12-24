interface Env {
  GEMINI_API_KEY?: string;
}

interface AskPayload {
  question?: string;
  context?: string;
}

const GEMINI_MODELS = ['gemini-3-flash-preview', 'gemini-3.1-flash-lite-preview'];

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export const onRequestOptions = async (): Promise<Response> =>
  new Response(null, { status: 204, headers: CORS_HEADERS });

export const onRequestPost = async ({
  request,
  env,
}: {
  request: Request;
  env: Env;
}): Promise<Response> => {
  const apiKey = env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return new Response(
      JSON.stringify({ error: 'GEMINI_API_KEY is not configured on Cloudflare Pages.' }),
      { status: 500, headers: { 'Content-Type': 'application/json', ...CORS_HEADERS } },
    );
  }

  let body: AskPayload;
  try {
    body = (await request.json()) as AskPayload;
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON request body.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
    });
  }

  const question = body.question?.trim();
  const context = body.context?.trim() ?? '';
  if (!question) {
    return new Response(JSON.stringify({ error: 'Question is required.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
    });
  }

  const prompt = [
    'You are SkyPulse AI, a concise, accurate, friendly weather assistant.',
    'Answer the user question directly using ONLY the live weather data below.',
    'Be specific with exact times, temperatures, rain percentages, and model comparisons when relevant.',
    'Keep the answer to 2-4 crisp sentences. Do not use markdown asterisks.',
    '',
    'LIVE WEATHER DATA:',
    context,
    '',
    `USER QUESTION: ${question}`,
  ].join('\n');

  let lastError = 'Gemini API request failed.';

  for (const model of GEMINI_MODELS) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.4,
              maxOutputTokens: 1024,
              thinkingConfig: {
                thinkingBudget: 0,
              },
            },
          }),
        },
      );

      if (!res.ok) {
        lastError = `Gemini (${model}) returned HTTP ${res.status}`;
        continue;
      }

      const data = (await res.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (text) {
        return new Response(JSON.stringify({ answer: text, model }), {
          status: 200,
          headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
        });
      }
      lastError = `Gemini (${model}) returned an empty response.`;
    } catch (err) {
      lastError = err instanceof Error ? err.message : lastError;
    }
  }

  return new Response(JSON.stringify({ error: lastError }), {
    status: 502,
    headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
  });
};
