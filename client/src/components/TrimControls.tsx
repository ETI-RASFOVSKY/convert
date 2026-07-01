import { formatTime, parseTime } from '../utils/time';

interface TrimControlsProps {
  duration: number;
  startSec: number;
  endSec: number;
  currentTime: number;
  onStartChange: (sec: number) => void;
  onEndChange: (sec: number) => void;
  onMarkStart: () => void;
  onMarkEnd: () => void;
  disabled?: boolean;
}

export function TrimControls({
  duration,
  startSec,
  endSec,
  currentTime,
  onStartChange,
  onEndChange,
  onMarkStart,
  onMarkEnd,
  disabled,
}: TrimControlsProps) {
  const handleStartInput = (value: string) => {
    const parsed = parseTime(value);
    if (parsed !== null && parsed >= 0 && parsed < endSec) {
      onStartChange(parsed);
    }
  };

  const handleEndInput = (value: string) => {
    const parsed = parseTime(value);
    if (parsed !== null && parsed > startSec && parsed <= duration) {
      onEndChange(parsed);
    }
  };

  const trimDuration = endSec - startSec;

  return (
    <div className={`trim-controls ${disabled ? 'disabled' : ''}`}>
      <h3>חיתוך</h3>

      <div className="trim-slider-container">
        <div className="trim-track">
          <div
            className="trim-selection"
            style={{
              right: `${(startSec / duration) * 100}%`,
              left: `${100 - (endSec / duration) * 100}%`,
            }}
          />
          <div
            className="trim-playhead"
            style={{ right: `${(currentTime / duration) * 100}%` }}
          />
        </div>
        <input
          type="range"
          className="trim-range trim-range-start"
          min={0}
          max={duration}
          step={0.1}
          value={startSec}
          onChange={(e) => onStartChange(Math.min(Number(e.target.value), endSec - 0.1))}
          disabled={disabled}
        />
        <input
          type="range"
          className="trim-range trim-range-end"
          min={0}
          max={duration}
          step={0.1}
          value={endSec}
          onChange={(e) => onEndChange(Math.max(Number(e.target.value), startSec + 0.1))}
          disabled={disabled}
        />
      </div>

      <div className="trim-times">
        <div className="trim-time-group">
          <label>התחלה</label>
          <input
            type="text"
            value={formatTime(startSec)}
            onChange={(e) => handleStartInput(e.target.value)}
            disabled={disabled}
          />
          <button type="button" onClick={onMarkStart} disabled={disabled}>
            סמן מהנגן
          </button>
        </div>
        <div className="trim-time-group">
          <label>סיום</label>
          <input
            type="text"
            value={formatTime(endSec)}
            onChange={(e) => handleEndInput(e.target.value)}
            disabled={disabled}
          />
          <button type="button" onClick={onMarkEnd} disabled={disabled}>
            סמן מהנגן
          </button>
        </div>
      </div>

      <p className="trim-duration">
        משך החיתוך: <strong>{formatTime(trimDuration)}</strong>
        {startSec === 0 && endSec >= duration - 0.5 && ' (קובץ מלא)'}
      </p>
    </div>
  );
}
