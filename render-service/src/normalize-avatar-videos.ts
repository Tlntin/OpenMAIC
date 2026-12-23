import { readdir, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { spawn } from 'node:child_process';

const MAX_KEYFRAME_INTERVAL = 30;

async function listAvatarVideos(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true }).catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return [];
    throw error;
  });
  const videos: string[] = [];

  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) videos.push(...(await listAvatarVideos(path)));
    else if (entry.isFile() && entry.name.toLowerCase().endsWith('.mp4')) videos.push(path);
  }

  return videos;
}

function reencodeVideo(input: string, output: string, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      'ffmpeg',
      [
        '-y',
        '-i',
        input,
        '-map',
        '0:v:0',
        '-map',
        '0:a?',
        '-map_metadata',
        '0',
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-crf',
        '18',
        '-pix_fmt',
        'yuv420p',
        '-g',
        String(MAX_KEYFRAME_INTERVAL),
        '-keyint_min',
        String(MAX_KEYFRAME_INTERVAL),
        '-sc_threshold',
        '0',
        '-c:a',
        'copy',
        '-movflags',
        '+faststart',
        output,
      ],
      { signal, stdio: ['ignore', 'ignore', 'pipe'] },
    );
    let stderr = '';
    child.stderr.on('data', (chunk: Buffer) => {
      stderr = (stderr + chunk.toString()).slice(-65536);
    });
    child.on('error', reject);
    child.on('close', (code) =>
      code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}: ${stderr}`)),
    );
  });
}

/** Re-encode exported avatar clips with regular keyframes before HyperFrames seeks them. */
export async function normalizeAvatarVideos(
  projectDir: string,
  signal: AbortSignal,
): Promise<number> {
  const avatarDirectory = join(projectDir, 'assets', 'avatar');
  const videos = await listAvatarVideos(avatarDirectory);

  for (const video of videos) {
    signal.throwIfAborted();
    const temporary = `${video}.keyframes.tmp.mp4`;
    try {
      await reencodeVideo(video, temporary, signal);
      signal.throwIfAborted();
      await rename(temporary, video);
    } finally {
      await rm(temporary, { force: true }).catch(() => {});
    }
  }

  return videos.length;
}
