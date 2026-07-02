const ffmpeg = require('fluent-ffmpeg');

function getDuration(filePath) {
  return new Promise((resolve, reject) => {
    ffmpeg.ffprobe(filePath, (err, data) => {
      if (err) return reject(err);
      resolve(data.format.duration);
    });
  });
}

function srtTimestamp(seconds) {
  const ms = Math.floor((seconds % 1) * 1000);
  const totalSec = Math.floor(seconds);
  const s = totalSec % 60;
  const m = Math.floor(totalSec / 60) % 60;
  const h = Math.floor(totalSec / 3600);
  const pad = (n, len = 2) => String(n).padStart(len, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(ms, 3)}`;
}

/**
 * Builds a single combined SRT file from an array of { text, audioPath, start }
 * where `start` is the cumulative offset (seconds) of that line in the final track.
 */
async function buildSrt(lines, outPath) {
  const fs = require('fs');
  let srt = '';
  let index = 1;
  for (const line of lines) {
    const duration = await getDuration(line.audioPath);
    const start = line.start;
    const end = start + duration;
    srt += `${index}\n${srtTimestamp(start)} --> ${srtTimestamp(end)}\n${line.text}\n\n`;
    index += 1;
  }
  fs.writeFileSync(outPath, srt);
  return outPath;
}

module.exports = { getDuration, buildSrt };
