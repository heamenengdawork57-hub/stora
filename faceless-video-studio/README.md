# Studio Deck — Faceless Video Pipeline

A self-hosted app that turns a topic into a narrated, captioned vertical video and publishes it
to YouTube Shorts and TikTok.

**Pipeline:** topic → Claude writes a script → OpenAI/ElevenLabs TTS narrates each line →
Pexels stock footage matched per line → ffmpeg assembles + burns captions → uploaded to
YouTube Shorts and/or TikTok.

## 1. Install

```bash
npm install
cp .env.example .env
```

You'll need ffmpeg available (the `ffmpeg-static` / `ffprobe-static` packages install prebuilt
binaries automatically — no system install required).

## 2. Get your API keys

| Key | Where to get it | Notes |
|---|---|---|
| `ANTHROPIC_API_KEY` | console.anthropic.com | Writes the script |
| `OPENAI_API_KEY` | platform.openai.com | TTS narration (or use ElevenLabs instead) |
| `PEXELS_API_KEY` | pexels.com/api | Free, generous limits, used for stock footage |
| `YOUTUBE_CLIENT_ID/SECRET` | Google Cloud Console → OAuth client (Desktop app type) | Enable "YouTube Data API v3" first |
| `TIKTOK_CLIENT_KEY/SECRET` | developers.tiktok.com → create app with Content Posting API | See caveat below |

### YouTube one-time auth
1. `npm start`
2. Visit `http://localhost:3000/api/auth/youtube`, approve
3. Copy the refresh token shown into `.env` as `YOUTUBE_REFRESH_TOKEN`

### TikTok one-time auth
1. Visit `http://localhost:3000/api/auth/tiktok`, approve
2. Copy the access/refresh tokens shown into `.env`

**TikTok caveat:** newly created TikTok developer apps are "unaudited" — TikTok restricts them
to posting videos as a private draft that a human has to open the TikTok app to confirm before
it goes live (this is a platform-wide anti-spam rule, not something this code works around).
`server/services/tiktok.js` defaults `privacy_level` to `SELF_ONLY` for that reason. Submit your
app for TikTok's audit to unlock direct public posting, then switch that field to
`PUBLIC_TO_EVERYONE`. Access tokens also expire (~24h) — use the `refresh_token` TikTok returns
to get a fresh one; this starter doesn't auto-refresh it yet.

**YouTube caveat:** the Data API's default project quota (10,000 units/day) allows roughly
6 uploads/day per project. Request a quota increase from Google if you need more.

## 3. Run

```bash
npm start
```

Open `http://localhost:3000`. Enter a topic, generate, preview, then publish.

## Project layout

```
server/
  index.js              express app
  db.js                 sqlite job tracking
  routes/generate.js     POST /api/generate, GET /api/jobs, GET /api/jobs/:id
  routes/upload.js       POST /api/publish/:jobId, OAuth callback routes
  services/script.js      Claude script generation
  services/tts.js         OpenAI/ElevenLabs narration
  services/media.js       Pexels stock footage/photos
  services/captions.js    SRT generation from audio durations
  services/videoBuilder.js ffmpeg assembly + caption burn-in
  services/youtube.js      YouTube Shorts upload
  services/tiktok.js       TikTok Content Posting API
public/
  index.html / app.js     dashboard UI
```

## Deploying

This needs a real server (not a serverless function) because video rendering with ffmpeg is
CPU/time-intensive. A small VPS (Railway, Render, Fly.io, or a $6/mo DigitalOcean droplet) works
well — 2 vCPUs renders a 45s vertical video in well under a minute. Make sure `data/` persists
across deploys or point it at object storage if you outgrow local disk.

## Extending

- **Scheduling:** wire `node-cron` to call `/api/generate` + `/api/publish` on a schedule for a
  fully automated posting cadence.
- **AI-generated visuals instead of stock:** swap `services/media.js` for a Runway/Luma/Kling
  call, or an image-gen model + slow zoom, if you want fully synthetic (not stock) footage.
- **Multi-account:** the token model here is single-account; for multiple channels, store
  per-account credentials in the `jobs` table or a new `accounts` table.
