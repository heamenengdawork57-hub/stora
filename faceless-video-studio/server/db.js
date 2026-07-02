const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, '..', 'data', 'jobs.db'));

db.exec(`
  CREATE TABLE IF NOT EXISTS jobs (
    id TEXT PRIMARY KEY,
    topic TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'queued',
    stage TEXT DEFAULT '',
    error TEXT,
    script TEXT,
    video_path TEXT,
    youtube_url TEXT,
    tiktok_url TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
`);

function createJob(id, topic) {
  db.prepare(`INSERT INTO jobs (id, topic, status, stage) VALUES (?, ?, 'queued', 'created')`).run(id, topic);
}

function updateJob(id, fields) {
  const keys = Object.keys(fields);
  if (keys.length === 0) return;
  const setClause = keys.map(k => `${k} = ?`).join(', ') + `, updated_at = CURRENT_TIMESTAMP`;
  const values = keys.map(k => fields[k]);
  db.prepare(`UPDATE jobs SET ${setClause} WHERE id = ?`).run(...values, id);
}

function getJob(id) {
  return db.prepare(`SELECT * FROM jobs WHERE id = ?`).get(id);
}

function listJobs() {
  return db.prepare(`SELECT * FROM jobs ORDER BY created_at DESC LIMIT 50`).all();
}

module.exports = { createJob, updateJob, getJob, listJobs };
