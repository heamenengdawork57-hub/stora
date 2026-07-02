const fs = require('fs');
const axios = require('axios');

/**
 * Fetches a vertical (portrait) stock video clip for a keyword and saves it to outPath.
 * Falls back to a photo (converted to a static-pan clip later) if no video matches.
 */
async function fetchStockVideo(keyword, outPath) {
  const res = await axios.get('https://api.pexels.com/videos/search', {
    headers: { Authorization: process.env.PEXELS_API_KEY },
    params: { query: keyword, orientation: 'portrait', per_page: 5 },
  });

  const videos = res.data?.videos || [];
  if (videos.length === 0) return null;

  // pick a moderate-resolution portrait file (avoid huge 4k downloads)
  const video = videos[Math.floor(Math.random() * videos.length)];
  const file = video.video_files
    .filter(f => f.width && f.height && f.height > f.width)
    .sort((a, b) => a.width - b.width)
    .find(f => f.width >= 480) || video.video_files[0];

  const dl = await axios.get(file.link, { responseType: 'arraybuffer' });
  fs.writeFileSync(outPath, dl.data);
  return outPath;
}

/**
 * Fallback: fetches a portrait photo for a keyword.
 */
async function fetchStockPhoto(keyword, outPath) {
  const res = await axios.get('https://api.pexels.com/v1/search', {
    headers: { Authorization: process.env.PEXELS_API_KEY },
    params: { query: keyword, orientation: 'portrait', per_page: 5 },
  });

  const photos = res.data?.photos || [];
  if (photos.length === 0) return null;

  const photo = photos[Math.floor(Math.random() * photos.length)];
  const dl = await axios.get(photo.src.large2x || photo.src.large, { responseType: 'arraybuffer' });
  fs.writeFileSync(outPath, dl.data);
  return outPath;
}

module.exports = { fetchStockVideo, fetchStockPhoto };
