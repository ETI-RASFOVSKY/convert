import { Router, Request, Response } from 'express';
import multer from 'multer';
import { join, extname } from 'path';
import { v4 as uuidv4 } from 'uuid';
import { existsSync } from 'fs';
import { UPLOADS_DIR, OUTPUTS_DIR } from '../utils/tempFiles.js';
import {
  FfmpegConverter,
  AudioFormat,
  ConversionProgress,
  checkFfmpegAvailable,
} from '../services/ffmpeg.js';
import {
  cleanupJobFiles,
  scheduleCleanup,
  cancelScheduledCleanup,
  JobFiles,
} from '../utils/cleanup.js';

interface UploadedFile {
  fileId: string;
  path: string;
  originalName: string;
}

interface Job {
  jobId: string;
  fileId: string;
  status: 'pending' | 'running' | 'done' | 'error';
  progress: ConversionProgress;
  files: JobFiles;
  outputFileName: string;
  converter?: FfmpegConverter;
  listeners: Set<Response>;
}

const uploads = new Map<string, UploadedFile>();
const jobs = new Map<string, Job>();

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const fileId = uuidv4();
    const ext = extname(file.originalname) || '.mp4';
    cb(null, `${fileId}${ext}`);
  },
});

const upload = multer({
  storage,
  // No fileSize limit
});

function broadcastProgress(job: Job): void {
  const data = JSON.stringify(job.progress);
  for (const res of job.listeners) {
    res.write(`data: ${data}\n\n`);
  }
}

function isValidFormat(format: string): format is AudioFormat {
  return ['mp3', 'wav', 'aac', 'flac', 'ogg'].includes(format);
}

export const convertRouter = Router();

let ffmpegAvailable: boolean | null = null;

export async function initFfmpegCheck(): Promise<void> {
  ffmpegAvailable = await checkFfmpegAvailable();
  if (!ffmpegAvailable) {
    console.warn('FFmpeg not found in PATH. Install FFmpeg to enable conversion.');
  }
}

convertRouter.get('/health', (_req, res) => {
  res.json({ ok: true, ffmpeg: ffmpegAvailable ?? false });
});

convertRouter.post('/upload', upload.single('video'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'לא הועלה קובץ' });
    return;
  }

  const fileId = req.file.filename.replace(extname(req.file.filename), '');
  const uploaded: UploadedFile = {
    fileId,
    path: req.file.path,
    originalName: req.file.originalname,
  };
  uploads.set(fileId, uploaded);

  scheduleCleanup(fileId, { uploadPath: uploaded.path });

  res.json({
    fileId,
    originalName: uploaded.originalName,
    size: req.file.size,
  });
});

convertRouter.post('/convert', (req, res) => {
  if (!ffmpegAvailable) {
    res.status(503).json({ error: 'FFmpeg לא מותקן. התקן FFmpeg והוסף ל-PATH.' });
    return;
  }

  const { fileId, startSec, endSec, format, bitrate, durationSec } = req.body as {
    fileId?: string;
    startSec?: number;
    endSec?: number;
    format?: string;
    bitrate?: number;
    durationSec?: number;
  };

  if (!fileId || !format) {
    res.status(400).json({ error: 'חסרים פרמטרים: fileId, format' });
    return;
  }

  if (!isValidFormat(format)) {
    res.status(400).json({ error: 'פורמט לא נתמך' });
    return;
  }

  const uploaded = uploads.get(fileId);
  if (!uploaded || !existsSync(uploaded.path)) {
    res.status(404).json({ error: 'קובץ לא נמצא. העלה מחדש.' });
    return;
  }

  const jobId = uuidv4();
  const outputFileName = `${uploaded.originalName.replace(/\.[^.]+$/, '')}.${format}`;
  const outputPath = join(OUTPUTS_DIR, `${jobId}.${format}`);

  const job: Job = {
    jobId,
    fileId,
    status: 'pending',
    progress: { percent: 0, currentSec: 0, totalSec: 0, status: 'running' },
    files: { uploadPath: uploaded.path, outputPath },
    outputFileName,
    listeners: new Set(),
  };

  jobs.set(jobId, job);
  cancelScheduledCleanup(fileId);

  const converter = new FfmpegConverter();
  job.converter = converter;

  converter.on('progress', (progress: ConversionProgress) => {
    job.progress = progress;
    job.status = progress.status === 'done' ? 'done' : progress.status === 'error' ? 'error' : 'running';
    broadcastProgress(job);
  });

  converter.on('done', () => {
    scheduleCleanup(jobId, job.files);
  });

  converter.on('error', () => {
    scheduleCleanup(jobId, job.files);
  });

  converter.convert({
    inputPath: uploaded.path,
    outputPath,
    format,
    bitrate: bitrate ?? 192,
    startSec: startSec !== undefined ? Number(startSec) : undefined,
    endSec: endSec !== undefined ? Number(endSec) : undefined,
    durationSec: durationSec !== undefined ? Number(durationSec) : undefined,
  });

  job.status = 'running';
  res.json({ jobId, outputFileName });
});

convertRouter.get('/progress/:jobId', (req, res) => {
  const job = jobs.get(req.params.jobId);
  if (!job) {
    res.status(404).json({ error: 'משימה לא נמצאה' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  res.write(`data: ${JSON.stringify(job.progress)}\n\n`);
  job.listeners.add(res);

  req.on('close', () => {
    job.listeners.delete(res);
  });
});

convertRouter.get('/download/:jobId', (req, res) => {
  const job = jobs.get(req.params.jobId);
  if (!job || job.status !== 'done' || !job.files.outputPath) {
    res.status(404).json({ error: 'קובץ לא מוכן להורדה' });
    return;
  }

  if (!existsSync(job.files.outputPath)) {
    res.status(404).json({ error: 'קובץ הפלט לא נמצא' });
    return;
  }

  res.download(job.files.outputPath, job.outputFileName, async (err) => {
    if (!err) {
      await cleanupJobFiles(job.files);
      jobs.delete(job.jobId);
      uploads.delete(job.fileId);
    }
  });
});

convertRouter.delete('/job/:jobId', async (req, res) => {
  const job = jobs.get(req.params.jobId);
  if (!job) {
    res.status(404).json({ error: 'משימה לא נמצאה' });
    return;
  }

  job.converter?.cancel();
  await cleanupJobFiles(job.files);
  jobs.delete(job.jobId);
  uploads.delete(job.fileId);

  res.json({ ok: true });
});
