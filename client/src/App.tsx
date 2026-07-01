import { useCallback, useEffect, useRef, useState } from 'react';
import { FileDropzone } from './components/FileDropzone';
import { VideoPreview, VideoPreviewHandle } from './components/VideoPreview';
import { TrimControls } from './components/TrimControls';
import { FormatSelector } from './components/FormatSelector';
import { ProgressPanel } from './components/ProgressPanel';
import {
  checkHealth,
  uploadVideo,
  startConvert,
  subscribeProgress,
  getDownloadUrl,
  type AudioFormat,
  type ProgressUpdate,
} from './api/client';

type Phase = 'idle' | 'uploading' | 'converting' | 'done' | 'error';

export default function App() {
  const videoRef = useRef<VideoPreviewHandle>(null);

  const [ffmpegOk, setFfmpegOk] = useState<boolean | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [duration, setDuration] = useState(0);
  const [startSec, setStartSec] = useState(0);
  const [endSec, setEndSec] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [format, setFormat] = useState<AudioFormat>('mp3');
  const [bitrate, setBitrate] = useState(192);

  const [phase, setPhase] = useState<Phase>('idle');
  const [uploadPercent, setUploadPercent] = useState(0);
  const [progress, setProgress] = useState<ProgressUpdate | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);
  const [outputFileName, setOutputFileName] = useState<string | null>(null);

  useEffect(() => {
    checkHealth()
      .then((h) => setFfmpegOk(h.ffmpeg))
      .catch(() => setFfmpegOk(false));
  }, []);

  const handleFileSelect = useCallback((selected: File) => {
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    const url = URL.createObjectURL(selected);
    setFile(selected);
    setVideoUrl(url);
    setPhase('idle');
    setError(null);
    setJobId(null);
    setOutputFileName(null);
    setProgress(null);
    setUploadPercent(0);
  }, [videoUrl]);

  const handleDurationChange = useCallback((dur: number) => {
    setDuration(dur);
    setStartSec(0);
    setEndSec(dur);
  }, []);

  const handleConvert = async () => {
    if (!file || phase === 'uploading' || phase === 'converting') return;

    setError(null);
    setPhase('uploading');
    setUploadPercent(0);

    try {
      const upload = await uploadVideo(file, setUploadPercent);

      setPhase('converting');
      setProgress({ percent: 0, currentSec: 0, totalSec: endSec - startSec, status: 'running' });

      const convert = await startConvert({
        fileId: upload.fileId,
        startSec: startSec > 0 ? startSec : undefined,
        endSec: endSec < duration - 0.5 ? endSec : undefined,
        format,
        bitrate,
        durationSec: duration,
      });

      setJobId(convert.jobId);
      setOutputFileName(convert.outputFileName);

      subscribeProgress(
        convert.jobId,
        (update) => {
          setProgress(update);
          if (update.status === 'done') {
            setPhase('done');
          } else if (update.status === 'error') {
            setPhase('error');
            setError(update.error ?? 'שגיאה בהמרה');
          }
        },
        (err) => {
          setPhase('error');
          setError(err.message);
        }
      );
    } catch (err) {
      setPhase('error');
      setError(err instanceof Error ? err.message : 'שגיאה');
    }
  };

  const handleReset = () => {
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    setFile(null);
    setVideoUrl(null);
    setDuration(0);
    setStartSec(0);
    setEndSec(0);
    setPhase('idle');
    setError(null);
    setJobId(null);
    setOutputFileName(null);
    setProgress(null);
    setUploadPercent(0);
  };

  const isBusy = phase === 'uploading' || phase === 'converting';
  const hasFile = !!file && !!videoUrl;

  return (
    <div className="app">
      <header className="header">
        <h1>המרת וידאו לאודיו</h1>
        <p className="subtitle">המרה וחיתוך ללא מגבלת גודל — הכל רץ מקומית על המחשב שלך</p>
        {ffmpegOk === false && (
          <div className="ffmpeg-warning">
            FFmpeg לא מותקן או לא נמצא ב-PATH. התקן FFmpeg כדי להשתמש באתר.
          </div>
        )}
      </header>

      <main className="main">
        {!hasFile && <FileDropzone onFileSelect={handleFileSelect} disabled={isBusy} />}

        {hasFile && (
          <div className="workspace">
            <VideoPreview
              ref={videoRef}
              src={videoUrl}
              fileName={file.name}
              fileSize={file.size}
              onDurationChange={handleDurationChange}
              onTimeUpdate={setCurrentTime}
            />

            <TrimControls
              duration={duration}
              startSec={startSec}
              endSec={endSec}
              currentTime={currentTime}
              onStartChange={setStartSec}
              onEndChange={setEndSec}
              onMarkStart={() => setStartSec(videoRef.current?.getCurrentTime() ?? 0)}
              onMarkEnd={() => setEndSec(videoRef.current?.getCurrentTime() ?? duration)}
              disabled={isBusy}
            />

            <FormatSelector
              format={format}
              bitrate={bitrate}
              onFormatChange={setFormat}
              onBitrateChange={setBitrate}
              disabled={isBusy}
            />

            {phase === 'idle' && (
              <div className="actions">
                <button
                  type="button"
                  className="btn btn-primary btn-large"
                  onClick={handleConvert}
                  disabled={ffmpegOk === false}
                >
                  המר לאודיו
                </button>
                <button type="button" className="btn btn-secondary" onClick={handleReset}>
                  בחר קובץ אחר
                </button>
              </div>
            )}

            <ProgressPanel
              phase={phase}
              uploadPercent={uploadPercent}
              progress={progress}
              error={error}
              downloadUrl={jobId ? getDownloadUrl(jobId) : null}
              outputFileName={outputFileName}
              onDownload={() => {}}
              onReset={handleReset}
            />
          </div>
        )}
      </main>

      <footer className="footer">
        <p>העיבוד מתבצע על המחשב שלך בלבד — הקבצים לא עולים לאינטרנט</p>
      </footer>
    </div>
  );
}
