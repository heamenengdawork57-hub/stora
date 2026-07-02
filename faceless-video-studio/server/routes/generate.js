const express = require('express');
const { v4: uuid } = require('uuid');
const { generateScript } = require('../services/script');
const { buildVideo } = require('../services/videoBuilder');
const db = require('../db');

const router = express.Router();

router.post('/generate', async (req, res) => {
  const { topic, durationSeconds } = req.body;
  if (!topic || typeof topic !== 'string') {
    return res.status(400).json({ error: 'topic is required' });
  }

  const jobId = uuid();
  db.createJob(jobId, topic);
  res.json({ jobId });

  // run pipeline in the background; client polls GET /jobs/:id
  (async () => {
    try {
      db.updateJob(jobId, { status: 'running', stage: 'Writing script' });
      const script = await generateScript(topic, { durationSeconds: durationSeconds || 45 });
      db.updateJob(jobId, { script: JSON.stringify(script) });

      const videoPath = await buildVideo(jobId, script.lines, (stage) => {
        db.updateJob(jobId, { stage });
      });

      db.updateJob(jobId, { status: 'ready', stage: 'Video ready', video_path: videoPath });
    } catch (err) {
      console.error(`Job ${jobId} failed:`, err);
      db.updateJob(jobId, { status: 'failed', error: String(err.message || err) });
    }
  })();
});

router.get('/jobs/:id', (req, res) => {
  const job = db.getJob(req.params.id);
  if (!job) return res.status(404).json({ error: 'not found' });
  res.json(job);
});

router.get('/jobs', (req, res) => {
  res.json(db.listJobs());
});

module.exports = router;
