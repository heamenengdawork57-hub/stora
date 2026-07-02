const path = require('path');
const fs = require('fs');
const ffmpegPath = require('ffmpeg-static');
const ffprobePath = require('ffprobe-static').path;
const ffmpeg = require('fluent-ffmpeg');
const { v4: uuid } = require('uuid');

ffmpeg.setFfmpegPath(ffmpegPath);
ffmpeg.setFfprobePath(ffprobePath);

const { synthesize } = require('./tts');
const { fetchStockVideo, fetchStockPhoto } = require('./media');
const { getDuration, buildSrt } = require('./captions');

const DATA_DIR = path.join(__dirname, '..', '..', 'data');

function run(cmdBuilder) {
  return new Promise((resolve, reject) => {
    cmdBuilder
      .on('end', resolve)
      .on('error', reject)
      .run();
  });
}

/**
 * Builds a single 1080x1920 vertical segment: stock visual trimmed/looped to match
 * the narration audio duration, with that line's audio muxed in.
 */
async function buildSegment(line, index, workDir) {
  const audioPath = path.join(workDir, `line-${index}.mp3`);
  await synthesize(line.text, audioPath);
  const duration = await getDuration(audioPath);

  const rawVisualPath = path.join(workDir, `raw-${index}.mp4`);
  let isPhoto = false;
  let fetched = await fetchStockVideo(line.keyword, rawVisualPath.replace('.mp4', '.src.mp4'));
  if (!fetched) {
    fetched = await fetchStockPhoto(line.keyword, path.join(workDir, `raw-${index}.jpg`));
    isPhoto = true;
  }

  const segmentPath = path.join(workDir, `segment-${index}.mp4`);

  if (isPhoto) {
    // Ken Burns style slow zoom on a still photo, matched to audio duration
    await run(
      ffmpeg()
        .input(fetched)
        .loop(duration)
        .input(audioPath)
        .complexFilter([
          `[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,` +
          `zoompan=z='min(zoom+0.0015,1.2)':d=${Math.round(duration * 25)}:s=1080x1920:fps=25[v]`,
        ])
        .outputOptions(['-map', '[v]', '-map', '1:a', '-c:v', 'libx264', '-c:a', 'aac', '-shortest', '-pix_fmt', 'yuv420p'])
        .output(segmentPath)
    );
  } else {
    await run(
      ffmpeg()
        .input(fetched)
        .inputOptions(['-stream_loop', '-1'])
        .input(audioPath)
        .complexFilter([
          `[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920[v]`,
        ])
        .outputOptions(['-map', '[v]', '-map', '1:a', '-c:v', 'libx264', '-c:a', 'aac', '-shortest', '-pix_fmt', 'yuv420p'])
        .output(segmentPath)
    );
  }

  return { segmentPath, audioPath, duration, text: line.text };
}

/**
 * Concatenates segment mp4s (already same codec/resolution) via the concat demuxer.
 */
async function concatSegments(segments, outPath, workDir) {
  const listPath = path.join(workDir, 'concat-list.txt');
  const listContent = segments.map(s => `file '${s.segmentPath.replace(/'/g, "'\\''")}'`).join('\n');
  fs.writeFileSync(listPath, listContent);

  await run(
    ffmpeg()
      .input(listPath)
      .inputOptions(['-f', 'concat', '-safe', '0'])
      .outputOptions(['-c', 'copy'])
      .output(outPath)
  );
  return outPath;
}

/**
 * Burns an SRT caption track onto the video (hardcoded subtitles, TikTok/Shorts style).
 */
async function burnCaptions(videoPath, srtPath, outPath) {
  const escapedSrt = srtPath.replace(/\\/g, '/').replace(/:/g, '\\:');
  await run(
    ffmpeg()
      .input(videoPath)
      .outputOptions([
        '-vf',
        `subtitles=${escapedSrt}:force_style='Fontname=Arial,Fontsize=16,PrimaryColour=&H00FFFFFF,` +
        `OutlineColour=&H00000000,BorderStyle=3,Outline=2,Alignment=2,MarginV=120'`,
        '-c:a', 'copy',
      ])
      .output(outPath)
  );
  return outPath;
}

/**
 * Full pipeline: script lines -> per-line segments -> concat -> captions.
 * Returns the final video path.
 */
async function buildVideo(jobId, scriptLines, onProgress = () => {}) {
  const workDir = path.join(DATA_DIR, 'tmp', jobId);
  fs.mkdirSync(workDir, { recursive: true });

  const segments = [];
  let cumulative = 0;
  for (let i = 0; i < scriptLines.length; i++) {
    onProgress(`Building segment ${i + 1}/${scriptLines.length}`);
    const seg = await buildSegment(scriptLines[i], i, workDir);
    seg.start = cumulative;
    cumulative += seg.duration;
    segments.push(seg);
  }

  onProgress('Concatenating segments');
  const rawConcatPath = path.join(workDir, 'concat.mp4');
  await concatSegments(segments, rawConcatPath, workDir);

  onProgress('Generating captions');
  const srtPath = path.join(workDir, 'captions.srt');
  await buildSrt(segments, srtPath);

  onProgress('Burning captions');
  const finalDir = path.join(DATA_DIR, 'videos');
  fs.mkdirSync(finalDir, { recursive: true });
  const finalPath = path.join(finalDir, `${jobId}.mp4`);
  await burnCaptions(rawConcatPath, srtPath, finalPath);

  return finalPath;
}

module.exports = { buildVideo };
