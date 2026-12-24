import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function localGeminiApiPlugin(apiKey: string | undefined): Plugin {
  return {
    name: 'local-gemini-api',
    configureServer(server) {
      server.middlewares.use('/api/ask', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        let raw = '';
        req.on('data', (chunk) => {
          raw += chunk;
        });
        req.on('end', async () => {
          res.setHeader('Content-Type', 'application/json');
          if (!apiKey) {
            res.statusCode = 500;
            res.end(JSON.stringify({ error: 'GEMINI_API_KEY is missing in .env' }));
            return;
          }

          try {
            const { question, context } = JSON.parse(raw) as {
              question?: string;
              context?: string;
            };
            const prompt = [
              'You are SkyPulse AI, a concise, accurate, friendly weather assistant.',
              'Answer the user question directly using ONLY the live weather data below.',
              'Be specific with exact times, temperatures, rain percentages, and model comparisons when relevant.',
              'Keep the answer to 2-4 crisp sentences. Do not use markdown asterisks.',
              '',
              'LIVE WEATHER DATA:',
              context ?? '',
              '',
              `USER QUESTION: ${question ?? ''}`,
            ].join('\n');

            const models = ['gemini-3-flash-preview', 'gemini-3.1-flash-lite-preview'];
            let lastErr = 'Gemini API request failed.';
            for (const model of models) {
              const apiRes = await fetch(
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
              if (!apiRes.ok) {
                lastErr = `Gemini (${model}) returned HTTP ${apiRes.status}`;
                continue;
              }
              const data = (await apiRes.json()) as {
                candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
              };
              const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
              if (text) {
                res.statusCode = 200;
                res.end(JSON.stringify({ answer: text, model }));
                return;
              }
            }
            res.statusCode = 502;
            res.end(JSON.stringify({ error: lastErr }));
          } catch (err) {
            res.statusCode = 500;
            res.end(
              JSON.stringify({
                error: err instanceof Error ? err.message : 'Unexpected server error',
              }),
            );
          }
        });
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react(), tailwindcss(), localGeminiApiPlugin(env.GEMINI_API_KEY)],
    build: {
      target: 'es2022',
      rollupOptions: {
        output: {
          manualChunks: {
            leaflet: ['leaflet'],
          },
        },
      },
    },
  };
});
