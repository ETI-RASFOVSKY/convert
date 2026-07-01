export type AudioFormat = 'mp3' | 'wav' | 'aac' | 'flac' | 'ogg';

export interface UploadResponse {
  fileId: string;
  originalName: string;
  size: number;
}

export interface ConvertResponse {
  jobId: string;
  outputFileName: string;
}

export interface ProgressUpdate {
  percent: number;
  currentSec: number;
  totalSec: number;
  status: 'running' | 'done' | 'error';
  error?: string;
}

export async function checkHealth(): Promise<{ ok: boolean; ffmpeg: boolean }> {
  const res = await fetch('/api/health');
  return res.json();
}

export async function uploadVideo(
  file: File,
  onProgress: (percent: number) => void
): Promise<UploadResponse> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/upload');

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) {
        onProgress(Math.round((e.loaded / e.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(JSON.parse(xhr.responseText));
      } else {
        try {
          const err = JSON.parse(xhr.responseText);
          reject(new Error(err.error || 'שגיאה בהעלאה'));
        } catch {
          reject(new Error('שגיאה בהעלאה'));
        }
      }
    };

    xhr.onerror = () => reject(new Error('שגיאת רשת בהעלאה'));

    const formData = new FormData();
    formData.append('video', file);
    xhr.send(formData);
  });
}

export async function startConvert(params: {
  fileId: string;
  startSec?: number;
  endSec?: number;
  format: AudioFormat;
  bitrate: number;
  durationSec?: number;
}): Promise<ConvertResponse> {
  const res = await fetch('/api/convert', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || 'שגיאה בהמרה');
  }

  return res.json();
}

export function subscribeProgress(
  jobId: string,
  onUpdate: (progress: ProgressUpdate) => void,
  onError: (error: Error) => void
): () => void {
  const source = new EventSource(`/api/progress/${jobId}`);

  source.onmessage = (event) => {
    const data: ProgressUpdate = JSON.parse(event.data);
    onUpdate(data);
    if (data.status === 'done' || data.status === 'error') {
      source.close();
    }
  };

  source.onerror = () => {
    source.close();
    onError(new Error('חיבור ההתקדמות נותק'));
  };

  return () => source.close();
}

export function getDownloadUrl(jobId: string): string {
  return `/api/download/${jobId}`;
}

export async function cancelJob(jobId: string): Promise<void> {
  await fetch(`/api/job/${jobId}`, { method: 'DELETE' });
}
