const fs = require('fs');
const axios = require('axios');

const AUTH_BASE = 'https://www.tiktok.com/v2/auth/authorize/';
const TOKEN_URL = 'https://open.tiktokapis.com/v2/oauth/token/';
const API_BASE = 'https://open.tiktokapis.com/v2';

function getAuthUrl(state = 'setup') {
  const params = new URLSearchParams({
    client_key: process.env.TIKTOK_CLIENT_KEY,
    response_type: 'code',
    scope: 'video.publish,video.upload',
    redirect_uri: process.env.TIKTOK_REDIRECT_URI,
    state,
  });
  return `${AUTH_BASE}?${params.toString()}`;
}

async function exchangeCode(code) {
  const res = await axios.post(
    TOKEN_URL,
    new URLSearchParams({
      client_key: process.env.TIKTOK_CLIENT_KEY,
      client_secret: process.env.TIKTOK_CLIENT_SECRET,
      code,
      grant_type: 'authorization_code',
      redirect_uri: process.env.TIKTOK_REDIRECT_URI,
    }),
    { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
  );
  return res.data; // save access_token / refresh_token into your .env
}

/**
 * Uploads and publishes a video directly to the authorized TikTok account.
 * NOTE: Apps that have not passed TikTok's audit are restricted to posting
 * as a private "draft" that the creator must open the TikTok app to confirm/publish
 * (TikTok's "unaudited client" limitation). Once your app passes audit, this
 * can publish directly with privacy_level PUBLIC_TO_EVERYONE.
 */
async function uploadVideo({ filePath, title }) {
  const stat = fs.statSync(filePath);
  const videoSize = stat.size;
  // TikTok wants chunked upload; for files under 64MB a single chunk is fine.
  const chunkSize = videoSize;

  const initRes = await axios.post(
    `${API_BASE}/post/publish/video/init/`,
    {
      post_info: {
        title,
        privacy_level: 'SELF_ONLY', // safest default until your app is audited; switch to PUBLIC_TO_EVERYONE post-audit
        disable_duet: false,
        disable_comment: false,
        disable_stitch: false,
      },
      source_info: {
        source: 'FILE_UPLOAD',
        video_size: videoSize,
        chunk_size: chunkSize,
        total_chunk_count: 1,
      },
    },
    {
      headers: {
        Authorization: `Bearer ${process.env.TIKTOK_ACCESS_TOKEN}`,
        'Content-Type': 'application/json',
      },
    }
  );

  const { upload_url, publish_id } = initRes.data.data;

  const fileBuffer = fs.readFileSync(filePath);
  await axios.put(upload_url, fileBuffer, {
    headers: {
      'Content-Type': 'video/mp4',
      'Content-Range': `bytes 0-${videoSize - 1}/${videoSize}`,
    },
  });

  return { publishId: publish_id };
}

/**
 * Polls publish status. TikTok processes asynchronously after upload.
 */
async function checkStatus(publishId) {
  const res = await axios.post(
    `${API_BASE}/post/publish/status/fetch/`,
    { publish_id: publishId },
    {
      headers: {
        Authorization: `Bearer ${process.env.TIKTOK_ACCESS_TOKEN}`,
        'Content-Type': 'application/json',
      },
    }
  );
  return res.data.data; // { status: 'PROCESSING_DOWNLOAD' | 'PUBLISH_COMPLETE' | 'FAILED', ... }
}

module.exports = { getAuthUrl, exchangeCode, uploadVideo, checkStatus };
