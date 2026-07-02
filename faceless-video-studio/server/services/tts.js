const fs = require('fs');
const axios = require('axios');

/**
 * Synthesizes speech for a single line of text and writes it to outPath (mp3).
 */
async function synthesize(text, outPath) {
  const provider = process.env.TTS_PROVIDER || 'openai';
  if (provider === 'elevenlabs') {
    return synthesizeElevenLabs(text, outPath);
  }
  return synthesizeOpenAI(text, outPath);
}

async function synthesizeOpenAI(text, outPath) {
  const res = await axios.post(
    'https://api.openai.com/v1/audio/speech',
    {
      model: 'tts-1',
      voice: process.env.TTS_VOICE || 'onyx',
      input: text,
      format: 'mp3',
    },
    {
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      responseType: 'arraybuffer',
    }
  );
  fs.writeFileSync(outPath, res.data);
  return outPath;
}

async function synthesizeElevenLabs(text, outPath) {
  const voiceId = process.env.ELEVENLABS_VOICE_ID;
  const res = await axios.post(
    `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
    {
      text,
      model_id: 'eleven_multilingual_v2',
      voice_settings: { stability: 0.4, similarity_boost: 0.8 },
    },
    {
      headers: {
        'xi-api-key': process.env.ELEVENLABS_API_KEY,
        'Content-Type': 'application/json',
      },
      responseType: 'arraybuffer',
    }
  );
  fs.writeFileSync(outPath, res.data);
  return outPath;
}

module.exports = { synthesize };
