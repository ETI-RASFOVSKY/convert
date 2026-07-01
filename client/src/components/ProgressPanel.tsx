import { formatTime } from '../utils/time';
import type { ProgressUpdate } from '../api/client';

interface ProgressPanelProps {
  phase: 'idle' | 'uploading' | 'converting' | 'done' | 'error';
  uploadPercent: number;
  progress: ProgressUpdate | null;
  error: string | null;
  downloadUrl: string | null;
  outputFileName: string | null;
  onDownload: () => void;
  onReset: () => void;
}

export function ProgressPanel({
  phase,
  uploadPercent,
  progress,
  error,
  downloadUrl,
  outputFileName,
  onDownload,
  onReset,
}: ProgressPanelProps) {
  if (phase === 'idle') return null;

  return (
    <div className="progress-panel">
      {phase === 'uploading' && (
        <>
          <h3>מעלה קובץ...</h3>
          <div className="progress-bar">
            <div className="progress-fill" style={{ width: `${uploadPercent}%` }} />
          </div>
          <span className="progress-text">{uploadPercent}%</span>
        </>
      )}

      {phase === 'converting' && progress && (
        <>
          <h3>ממיר לאודיו...</h3>
          <div className="progress-bar">
            <div className="progress-fill" style={{ width: `${progress.percent}%` }} />
          </div>
          <span className="progress-text">
            {progress.percent}% — {formatTime(progress.currentSec)} / {formatTime(progress.totalSec)}
          </span>
        </>
      )}

      {phase === 'done' && downloadUrl && (
        <div className="done-panel">
          <div className="done-icon">✓</div>
          <h3>ההמרה הושלמה!</h3>
          <p className="done-filename">{outputFileName}</p>
          <div className="done-actions">
            <a href={downloadUrl} download={outputFileName ?? undefined} className="btn btn-primary" onClick={onDownload}>
              הורד לאודיו
            </a>
            <button type="button" className="btn btn-secondary" onClick={onReset}>
              קובץ חדש
            </button>
          </div>
        </div>
      )}

      {phase === 'error' && (
        <div className="error-panel">
          <div className="error-icon">✕</div>
          <h3>שגיאה</h3>
          <p className="error-message">{error || progress?.error || 'אירעה שגיאה לא צפויה'}</p>
          <button type="button" className="btn btn-secondary" onClick={onReset}>
            נסה שוב
          </button>
        </div>
      )}
    </div>
  );
}
