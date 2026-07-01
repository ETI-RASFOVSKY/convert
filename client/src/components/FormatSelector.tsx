import type { AudioFormat } from '../api/client';

interface FormatSelectorProps {
  format: AudioFormat;
  bitrate: number;
  onFormatChange: (format: AudioFormat) => void;
  onBitrateChange: (bitrate: number) => void;
  disabled?: boolean;
}

const FORMATS: { value: AudioFormat; label: string }[] = [
  { value: 'mp3', label: 'MP3' },
  { value: 'wav', label: 'WAV' },
  { value: 'aac', label: 'AAC' },
  { value: 'flac', label: 'FLAC' },
  { value: 'ogg', label: 'OGG' },
];

const BITRATES = [128, 192, 256, 320];

export function FormatSelector({
  format,
  bitrate,
  onFormatChange,
  onBitrateChange,
  disabled,
}: FormatSelectorProps) {
  const showBitrate = format === 'mp3' || format === 'aac' || format === 'ogg';

  return (
    <div className={`format-selector ${disabled ? 'disabled' : ''}`}>
      <h3>פורמט אודיו</h3>
      <div className="format-options">
        {FORMATS.map((f) => (
          <button
            key={f.value}
            type="button"
            className={`format-btn ${format === f.value ? 'active' : ''}`}
            onClick={() => onFormatChange(f.value)}
            disabled={disabled}
          >
            {f.label}
          </button>
        ))}
      </div>

      {showBitrate && (
        <div className="bitrate-selector">
          <label>איכות (kbps)</label>
          <div className="bitrate-options">
            {BITRATES.map((b) => (
              <button
                key={b}
                type="button"
                className={`bitrate-btn ${bitrate === b ? 'active' : ''}`}
                onClick={() => onBitrateChange(b)}
                disabled={disabled}
              >
                {b}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
