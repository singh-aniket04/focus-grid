import { memo, useEffect } from 'react';
import type { CompletedSessionInfo, Settings, TimerMode, TimerState, TimerStatus } from '../types';
import { useTimer } from '../hooks/useTimer';
import { TimerCard } from './TimerCard';
import { MusicBar } from './MusicBar';
import type { MusicLoopMode, MusicTrackMeta } from '../types';

interface TimerSectionProps {
  settings: Settings;
  initialTimerState: TimerState;
  labelSuggestions: string[];
  currentTrack: MusicTrackMeta | null;
  trackCount: number;
  isPlaying: boolean;
  autoplayBlocked: boolean;
  musicVolume: number;
  musicLoopMode: MusicLoopMode;
  onSessionComplete: (info: CompletedSessionInfo) => void;
  onTimerStateChange: (next: TimerState) => void;
  onPlaybackSignal: (mode: TimerMode, status: TimerStatus) => void;
  onToggleMusic: () => void;
  onNextTrack: () => void;
  onMusicVolumeChange: (volume: number) => void;
  onToggleLoop: () => void;
  onResumeBlocked: () => void;
  onOpenSettings: () => void;
}

/**
 * Isolates the 250ms countdown timer state so timer ticks never re-render
 * the heatmap, stats cards, widgets, background, header, or footer.
 */
export const TimerSection = memo(function TimerSection({
  settings,
  initialTimerState,
  labelSuggestions,
  currentTrack,
  trackCount,
  isPlaying,
  autoplayBlocked,
  musicVolume,
  musicLoopMode,
  onSessionComplete,
  onTimerStateChange,
  onPlaybackSignal,
  onToggleMusic,
  onNextTrack,
  onMusicVolumeChange,
  onToggleLoop,
  onResumeBlocked,
  onOpenSettings,
}: TimerSectionProps) {
  const timer = useTimer({
    settings,
    initialState: initialTimerState,
    onSessionComplete,
    onTimerStateChange,
  });

  useEffect(() => {
    onPlaybackSignal(timer.state.mode, timer.state.status);
  }, [timer.state.mode, timer.state.status, onPlaybackSignal]);

  return (
    <TimerCard
      state={timer.state}
      remainingMs={timer.remainingMs}
      longBreakInterval={settings.longBreakInterval}
      notice={timer.notice}
      labelSuggestions={labelSuggestions}
      musicBar={
        <MusicBar
          currentTrack={currentTrack}
          trackCount={trackCount}
          isPlaying={isPlaying}
          autoplayBlocked={autoplayBlocked}
          volume={musicVolume}
          loopMode={musicLoopMode}
          onTogglePlay={onToggleMusic}
          onNext={onNextTrack}
          onVolumeChange={onMusicVolumeChange}
          onToggleLoop={onToggleLoop}
          onResumeBlocked={onResumeBlocked}
          onOpenSettings={onOpenSettings}
        />
      }
      onToggleStartPause={timer.toggleStartPause}
      onReset={timer.reset}
      onSkip={timer.skip}
      onSwitchMode={timer.switchMode}
      onLabelChange={timer.updateLabel}
    />
  );
});
