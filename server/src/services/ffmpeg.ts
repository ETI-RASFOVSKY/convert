import { spawn } from 'child_process';
import { EventEmitter } from 'events';

export type AudioFormat = 'mp3' | 'wav' | 'aac' | 'flac' | 'ogg';

export interface ConvertOptions {
  inputPath: string;
  outputPath: string;
  format: AudioFormat;
  bitrate?: number;
  startSec?: number;
  endSec?: number;
  durationSec?: number;
}

const FORMAT_ARGS: Record<AudioFormat, string[]> = {
  mp3: ['-acodec', 'libmp3lame'],
  wav: ['-acodec', 'pcm_s16le'],
  aac: ['-acodec', 'aac'],
  flac: ['-acodec', 'flac'],
  ogg: ['-acodec', 'libvorbis'],
};

function formatTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  const whole = Math.floor(s);
  const frac = Math.round((s - whole) * 100);
  return `${pad(h)}:${pad(m)}:${pad(whole)}.${String(frac).padStart(2, '0')}`;
}

function parseTimeToSeconds(time: string): number {
  const match = time.match(/(\d+):(\d+):(\d+)\.?(\d*)/);
  if (!match) return 0;
  const hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  const seconds = parseInt(match[3], 10);
  const fraction = match[4] ? parseInt(match[4].padEnd(2, '0').slice(0, 2), 10) / 100 : 0;
  return hours * 3600 + minutes * 60 + seconds + fraction;
}

export function checkFfmpegAvailable(): Promise<boolean> {
  return new Promise((resolve) => {
    const proc = spawn('ffmpeg', ['-version'], { windowsHide: true });
    const timeout = setTimeout(() => {
      proc.kill();
      resolve(false);
    }, 3000);

    const finish = (result: boolean) => {
      clearTimeout(timeout);
      resolve(result);
    };

    proc.on('error', () => finish(false));
    proc.on('close', (code) => finish(code === 0));
  });
}

export function buildFfmpegArgs(options: ConvertOptions): string[] {
  const args: string[] = ['-y', '-i', options.inputPath];

  const hasStart = options.startSec !== undefined && options.startSec > 0;
  const hasEnd = options.endSec !== undefined && options.endSec > 0;

  if (hasStart) {
    args.push('-ss', formatTime(options.startSec!));
  }
  if (hasEnd) {
    args.push('-to', formatTime(options.endSec!));
  }

  args.push('-vn', ...FORMAT_ARGS[options.format]);

  if (options.format === 'mp3' || options.format === 'aac' || options.format === 'ogg') {
    args.push('-ab', `${options.bitrate ?? 192}k`);
  }

  args.push(options.outputPath);
  return args;
}

export interface ConversionProgress {
  percent: number;
  currentSec: number;
  totalSec: number;
  status: 'running' | 'done' | 'error';
  error?: string;
}

export class FfmpegConverter extends EventEmitter {
  private process: ReturnType<typeof spawn> | null = null;

  convert(options: ConvertOptions): void {
    const totalSec = this.getTotalDuration(options);
    const args = buildFfmpegArgs(options);

    this.process = spawn('ffmpeg', args, { windowsHide: true });

    let stderr = '';

    this.process.stderr?.on('data', (chunk: Buffer) => {
      stderr += chunk.toString();
      const timeMatch = stderr.match(/time=(\d+:\d+:\d+\.?\d*)/g);
      if (timeMatch && totalSec > 0) {
        const lastTime = timeMatch[timeMatch.length - 1].replace('time=', '');
        const currentSec = parseTimeToSeconds(lastTime);
        const percent = Math.min(99, Math.round((currentSec / totalSec) * 100));
        this.emit('progress', {
          percent,
          currentSec,
          totalSec,
          status: 'running',
        } satisfies ConversionProgress);
      }
    });

    this.process.on('error', (err) => {
      this.emit('progress', {
        percent: 0,
        currentSec: 0,
        totalSec,
        status: 'error',
        error: `FFmpeg לא נמצא. התקן FFmpeg והוסף ל-PATH. (${err.message})`,
      } satisfies ConversionProgress);
      this.emit('error', err);
    });

    this.process.on('close', (code) => {
      if (code === 0) {
        this.emit('progress', {
          percent: 100,
          currentSec: totalSec,
          totalSec,
          status: 'done',
        } satisfies ConversionProgress);
        this.emit('done');
      } else {
        const errorMsg = stderr.slice(-500) || `FFmpeg exited with code ${code}`;
        this.emit('progress', {
          percent: 0,
          currentSec: 0,
          totalSec,
          status: 'error',
          error: errorMsg,
        } satisfies ConversionProgress);
        this.emit('error', new Error(errorMsg));
      }
    });
  }

  cancel(): void {
    if (this.process) {
      this.process.kill('SIGTERM');
      this.process = null;
    }
  }

  private getTotalDuration(options: ConvertOptions): number {
    if (options.durationSec && options.durationSec > 0) {
      const start = options.startSec ?? 0;
      const end = options.endSec ?? options.durationSec;
      if (options.endSec !== undefined) {
        return Math.max(0, end - start);
      }
      return options.durationSec - start;
    }
    if (options.endSec !== undefined && options.startSec !== undefined) {
      return Math.max(0, options.endSec - options.startSec);
    }
    return options.durationSec ?? 0;
  }
}
