const Anthropic = require('@anthropic-ai/sdk');

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

/**
 * Generates a short-form video script broken into narration lines,
 * each paired with a short visual search keyword (used to fetch stock footage/images).
 *
 * Returns: { title, lines: [{ text, keyword }] }
 */
async function generateScript(topic, { durationSeconds = 45 } = {}) {
  const approxLines = Math.max(4, Math.round(durationSeconds / 6));

  const prompt = `Write a short-form faceless video script about: "${topic}".

Requirements:
- Punchy hook in the first line
- ${approxLines} narration lines total, each 1-2 sentences, natural spoken style
- Each line should be visually distinct so it can be paired with stock footage
- No emojis, no camera directions, just narration text

Respond ONLY with valid JSON, no markdown fences, in this exact shape:
{
  "title": "short catchy title",
  "lines": [
    { "text": "narration sentence", "keyword": "2-3 word visual search term" }
  ]
}`;

  const response = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 1500,
    messages: [{ role: 'user', content: prompt }],
  });

  const raw = response.content.map(b => (b.type === 'text' ? b.text : '')).join('\n').trim();
  const cleaned = raw.replace(/^```json\s*|```$/g, '').trim();

  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch (e) {
    throw new Error(`Failed to parse script JSON from model output: ${e.message}\nRaw: ${raw}`);
  }
  return parsed;
}

module.exports = { generateScript };
