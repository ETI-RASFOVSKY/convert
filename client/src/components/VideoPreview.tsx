import { forwardRef, useImperativeHandle, useRef } from 'react';

export interface VideoPreviewHandle {
  getCurrentTime: () => number;
  seekTo: (time: number) => void;
}

interface VideoPreviewProps {
  src: string;
  fileName: string;
  fileSize: number;
  onDurationChange: (duration: number) => void;
  onTimeUpdate: (time: number) => void;
}

export const VideoPreview = forwardRef<VideoPreviewHandle, VideoPreviewProps>(
  function VideoPreview({ src, fileName, fileSize, onDurationChange, onTimeUpdate }, ref) {
    const videoRef = useRef<HTMLVideoElement>(null);

    useImperativeHandle(ref, () => ({
      getCurrentTime: () => videoRef.current?.currentTime ?? 0,
      seekTo: (time: number) => {
        if (videoRef.current) videoRef.current.currentTime = time;
      },
    }));

    const formatSize = (bytes: number) => {
      if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
      if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
      return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
    };

    return (
      <div className="video-preview">
        <video
          ref={videoRef}
          src={src}
          controls
          onLoadedMetadata={() => {
            const dur = videoRef.current?.duration ?? 0;
            if (isFinite(dur)) onDurationChange(dur);
          }}
          onTimeUpdate={() => {
            onTimeUpdate(videoRef.current?.currentTime ?? 0);
          }}
        />
        <div className="video-meta">
          <span className="video-name">{fileName}</span>
          <span className="video-size">{formatSize(fileSize)}</span>
        </div>
      </div>
    );
  }
);
