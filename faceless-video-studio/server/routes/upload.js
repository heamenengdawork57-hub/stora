const express = require('express');
const db = require('../db');
const youtube = require('../services/youtube');
const tiktok = require('../services/tiktok');

const router = express.Router();

router.post('/publish/:jobId', async (req, res) => {
  const { jobId } = req.params;
  const { platforms = ['youtube', 'tiktok'] } = req.body;
  const job = db.getJob(jobId);
  if (!job || job.status !== 'ready') {
    return res.status(400).json({ error: 'Job not ready to publish' });
  }

  const script = JSON.parse(job.script);
  const results = {};

  if (platforms.includes('youtube')) {
    try {
      const url = await youtube.uploadShort({
        filePath: job.video_path,
        title: script.title,
        description: script.lines.map(l => l.text).join(' '),
      });
      db.updateJob(jobId, { youtube_url: url });
      results.youtube = { ok: true, url };
    } catch (err) {
      results.youtube = { ok: false, error: String(err.message || err) };
    }
  }

  if (platforms.includes('tiktok')) {
    try {
      const { publishId } = await tiktok.uploadVideo({
        filePath: job.video_path,
        title: script.title,
      });
      db.updateJob(jobId, { tiktok_url: `pending:${publishId}` });
      results.tiktok = { ok: true, publishId };
    } catch (err) {
      results.tiktok = { ok: false, error: String(err.message || err) };
    }
  }

  res.json(results);
});

router.get('/tiktok/status/:publishId', async (req, res) => {
  try {
    const status = await tiktok.checkStatus(req.params.publishId);
    res.json(status);
  } catch (err) {
    res.status(500).json({ error: String(err.message || err) });
  }
});

// --- One-time OAuth setup flows ---

router.get('/auth/youtube', (req, res) => {
  res.redirect(youtube.getAuthUrl());
});

router.get('/auth/youtube/callback', async (req, res) => {
  try {
    const tokens = await youtube.exchangeCode(req.query.code);
    res.send(`<pre>Save this in your .env as YOUTUBE_REFRESH_TOKEN:\n\n${tokens.refresh_token}</pre>`);
  } catch (err) {
    res.status(500).send(String(err.message || err));
  }
});

router.get('/auth/tiktok', (req, res) => {
  res.redirect(tiktok.getAuthUrl());
});

router.get('/auth/tiktok/callback', async (req, res) => {
  try {
    const tokens = await tiktok.exchangeCode(req.query.code);
    res.send(`<pre>Save these in your .env:\n\nTIKTOK_ACCESS_TOKEN=${tokens.access_token}\nTIKTOK_REFRESH_TOKEN=${tokens.refresh_token}</pre>`);
  } catch (err) {
    res.status(500).send(String(err.message || err));
  }
});

module.exports = router;
