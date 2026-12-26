import type { MusicLoopMode, MusicTrackMeta } from '../types';
import {
  MusicNoteIcon,
  PauseIcon,
  PlayIcon,
  RepeatIcon,
  RepeatOneIcon,
  SkipNextIcon,
  VolumeIcon,
  VolumeMuteIcon,
} from './Icons';

interface MusicBarProps {
  currentTrack: MusicTrackMeta | null;
  trackCount: number;
  isPlaying: boolean;
  autoplayBlocked: boolean;
  volume: number;
  loopMode: MusicLoopMode;
  onTogglePlay: () => void;
  onNext: () => void;
  onVolumeChange: (volume: number) => void;
  onToggleLoop: () => void;
  onResumeBlocked: () => void;
  onOpenSettings: () => void;
}

export function MusicBar({
  currentTrack,
  trackCount,
  isPlaying,
  autoplayBlocked,
  volume,
  loopMode,
  onTogglePlay,
  onNext,
  onVolumeChange,
  onToggleLoop,
  onResumeBlocked,
  onOpenSettings,
}: MusicBarProps) {
  const hasTracks = trackCount > 0;

  return (
    <div className="music-bar" aria-label="Focus music controls">
      <div className="music-track">
        <MusicNoteIcon />
        {hasTracks ? (
          <span className="track-name" title={currentTrack?.name ?? ''}>
            {currentTrack?.name ?? 'Ready'}
          </span>
        ) : (
          <button type="button" className="music-add-link" onClick={onOpenSettings}>
            Add music in Settings
          </button>
        )}
      </div>

      {autoplayBlocked && hasTracks ? (
        <button type="button" className="btn btn-primary btn-sm btn-resume-music" onClick={onResumeBlocked}>
          <PlayIcon />
          <span>Resume music</span>
        </button>
      ) : (
        <div className="music-controls">
          <button
            type="button"
            className="music-icon-btn"
            onClick={onTogglePlay}
            disabled={!hasTracks}
            aria-label={isPlaying ? 'Pause music (M)' : 'Play music (M)'}
            title={isPlaying ? 'Pause music (M)' : 'Play music (M)'}
          >
            {isPlaying ? <PauseIcon /> : <PlayIcon />}
          </button>

          <button
            type="button"
            className="music-icon-btn"
            onClick={onNext}
            disabled={trackCount < 2}
            aria-label="Next track"
            title="Next track"
          >
            <SkipNextIcon />
          </button>

          <button
            type="button"
            className={`music-icon-btn${loopMode === 'one' ? ' is-active' : ''}`}
            onClick={onToggleLoop}
            disabled={!hasTracks}
            aria-label={loopMode === 'one' ? 'Loop one track' : 'Loop playlist'}
            title={loopMode === 'one' ? 'Loop: one track' : 'Loop: playlist'}
          >
            {loopMode === 'one' ? <RepeatOneIcon /> : <RepeatIcon />}
          </button>

          <div className="music-volume">
            <span className="volume-icon" aria-hidden="true">
              {volume <= 0.01 ? <VolumeMuteIcon /> : <VolumeIcon />}
            </span>
            <label htmlFor="music-volume-slider" className="sr-only">
              Music volume
            </label>
            <input
              id="music-volume-slider"
              type="range"
              className="volume-slider"
              min={0}
              max={1}
              step={0.02}
              value={volume}
              onChange={(e) => onVolumeChange(Number(e.target.value))}
            />
          </div>
        </div>
      )}
    </div>
  );
}
