import { unlink } from 'fs/promises';
import { existsSync } from 'fs';

export interface JobFiles {
  uploadPath?: string;
  outputPath?: string;
}

const cleanupTimers = new Map<string, ReturnType<typeof setTimeout>>();

export function scheduleCleanup(
  jobId: string,
  files: JobFiles,
  delayMs = 30 * 60 * 1000
): void {
  const existing = cleanupTimers.get(jobId);
  if (existing) clearTimeout(existing);

  const timer = setTimeout(() => {
    void cleanupJobFiles(files);
    cleanupTimers.delete(jobId);
  }, delayMs);

  cleanupTimers.set(jobId, timer);
}

export async function cleanupJobFiles(files: JobFiles): Promise<void> {
  if (files.uploadPath && existsSync(files.uploadPath)) {
    await unlink(files.uploadPath).catch(() => {});
  }
  if (files.outputPath && existsSync(files.outputPath)) {
    await unlink(files.outputPath).catch(() => {});
  }
}

export function cancelScheduledCleanup(jobId: string): void {
  const timer = cleanupTimers.get(jobId);
  if (timer) {
    clearTimeout(timer);
    cleanupTimers.delete(jobId);
  }
}
