const generateBtn = document.getElementById('generateBtn');
const jobList = document.getElementById('jobList');
const pendingPublish = {}; // jobId -> platforms array, applied once job is ready

generateBtn.addEventListener('click', async () => {
  const topic = document.getElementById('topic').value.trim();
  const duration = parseInt(document.getElementById('duration').value, 10) || 45;
  const platforms = document.getElementById('platforms').value.split(',');
  if (!topic) return;

  generateBtn.disabled = true;
  generateBtn.textContent = 'Queuing…';

  const res = await fetch('/api/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ topic, durationSeconds: duration }),
  });
  const data = await res.json();
  pendingPublish[data.jobId] = platforms;

  generateBtn.disabled = false;
  generateBtn.textContent = 'Generate video';
  document.getElementById('topic').value = '';

  refreshJobs();
});

function statusDotClass(status) {
  return {
    queued: 'status-queued',
    running: 'status-running',
    ready: 'status-ready',
    failed: 'status-failed',
  }[status] || 'status-queued';
}

function timecode(dateStr) {
  const d = new Date(dateStr);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

async function publish(jobId, platforms) {
  const btn = document.querySelector(`[data-publish="${jobId}"]`);
  if (btn) { btn.disabled = true; btn.textContent = 'Publishing…'; }
  const res = await fetch(`/api/publish/${jobId}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ platforms }),
  });
  await res.json();
  refreshJobs();
}

async function refreshJobs() {
  const res = await fetch('/api/jobs');
  const jobs = await res.json();

  if (jobs.length === 0) {
    jobList.innerHTML = '<div class="empty">No videos in the queue yet. Enter a topic above to start your first cut.</div>';
    return;
  }

  jobList.innerHTML = jobs.map(job => {
    let actions = '';
    if (job.status === 'ready') {
      if (!job.youtube_url && !job.tiktok_url) {
        actions = `<button data-publish="${job.id}" onclick="publish('${job.id}', ${JSON.stringify(pendingPublish[job.id] || ['youtube','tiktok']).replace(/"/g,'&quot;')})">Publish</button>`;
      } else {
        const links = [];
        if (job.youtube_url) links.push(`<a href="${job.youtube_url}" target="_blank">YouTube ↗</a>`);
        if (job.tiktok_url && !job.tiktok_url.startsWith('pending:')) links.push(`<a href="${job.tiktok_url}" target="_blank">TikTok ↗</a>`);
        if (job.tiktok_url && job.tiktok_url.startsWith('pending:')) links.push(`<span class="job-stage">TikTok processing…</span>`);
        actions = links.join('');
      }
      actions += ` <a href="${job.video_path ? '/data/videos/' + job.id + '.mp4' : '#'}" target="_blank">Preview ↗</a>`;
    }

    return `
      <div class="job">
        <div class="job-left">
          <div class="status-dot ${statusDotClass(job.status)}"></div>
          <div style="min-width:0;">
            <div class="job-topic">${escapeHtml(job.topic)}</div>
            <div class="job-stage">${job.status === 'failed' ? 'Failed: ' + escapeHtml(job.error || '') : escapeHtml(job.stage || job.status)}</div>
          </div>
        </div>
        <div class="job-actions">
          <div class="timecode">${timecode(job.created_at)}</div>
          ${actions}
        </div>
      </div>
    `;
  }).join('');
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str || '';
  return div.innerHTML;
}

refreshJobs();
setInterval(refreshJobs, 3000);
