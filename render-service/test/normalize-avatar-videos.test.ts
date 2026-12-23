import { execFile as execFileCallback, spawnSync } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { describe, expect, it } from 'vitest';
import { normalizeAvatarVideos } from '../src/normalize-avatar-videos.js';

const execFile = promisify(execFileCallback);
const hasFfmpeg = spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status === 0;
const hasFfprobe = spawnSync('ffprobe', ['-version'], { stdio: 'ignore' }).status === 0;

describe('normalizeAvatarVideos', () => {
  it.skipIf(!hasFfmpeg || !hasFfprobe)(
    'keeps avatar MP4 audio and limits keyframe gaps to about 1.2 seconds',
    async () => {
      const projectDir = await mkdtemp(join(tmpdir(), 'openmaic-avatar-keyframes-'));
      const avatarDirectory = join(projectDir, 'assets', 'avatar', 'scene-1');
      const otherMediaDirectory = join(projectDir, 'assets', 'media');
      const inputPath = join(avatarDirectory, 'group-001.mp4');
      const otherMediaPath = join(otherMediaDirectory, 'keep.mp4');
      const signal = AbortSignal.timeout(30000);

      try {
        await mkdir(avatarDirectory, { recursive: true });
        await mkdir(otherMediaDirectory, { recursive: true });
        await execFile('ffmpeg', [
          '-y',
          '-f',
          'lavfi',
          '-i',
          'testsrc=size=160x90:rate=25',
          '-f',
          'lavfi',
          '-i',
          'sine=frequency=440:sample_rate=48000',
          '-t',
          '3',
          '-c:v',
          'libx264',
          '-g',
          '250',
          '-keyint_min',
          '250',
          '-sc_threshold',
          '0',
          '-pix_fmt',
          'yuv420p',
          '-c:a',
          'aac',
          inputPath,
        ]);
        await writeFile(otherMediaPath, 'untouched');

        await expect(normalizeAvatarVideos(projectDir, signal)).resolves.toBe(1);

        const { stdout } = await execFile('ffprobe', [
          '-v',
          'error',
          '-select_streams',
          'v:0',
          '-skip_frame',
          'nokey',
          '-show_frames',
          '-show_entries',
          'frame=best_effort_timestamp_time',
          '-of',
          'csv=p=0',
          inputPath,
        ]);
        const keyframes = stdout
          .split(/\r?\n/)
          .map(Number)
          .filter(Number.isFinite);
        const gaps = keyframes.slice(1).map((time, index) => time - keyframes[index]!);

        expect(keyframes.length).toBeGreaterThan(2);
        expect(Math.max(...gaps)).toBeLessThanOrEqual(1.25);
        const { stdout: streams } = await execFile('ffprobe', [
          '-v',
          'error',
          '-show_entries',
          'stream=codec_type',
          '-of',
          'csv=p=0',
          inputPath,
        ]);
        expect(streams).toContain('video');
        expect(streams).toContain('audio');
        expect(await readFile(otherMediaPath, 'utf8')).toBe('untouched');
      } finally {
        await rm(projectDir, { recursive: true, force: true });
      }
    },
  );
});
