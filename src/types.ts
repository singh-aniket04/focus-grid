export type TimerMode = 'focus' | 'shortBreak' | 'longBreak';

export type TimerStatus = 'idle' | 'running' | 'paused';

export type MusicLoopMode = 'playlist' | 'one';

export type BackgroundTheme = 'dark' | 'crimson-moon' | 'grey-fog' | 'spring-autumn-river' | 'custom';

export interface Quote {
  id: string;
  text: string;
}

export interface WallpaperRecord {
  id: 'active';
  mimeType: string;
  name: string;
  size: number;
  updatedAt: number;
  blob: Blob;
}

export interface BackupConfigRecord {
  id: 'primary';
  folderName: string | null;
  handle: FileSystemDirectoryHandle | null;
  lastBackupAt: number | null;
  lastBackupDateKey: string | null;
  lastManualExportAt: number | null;
  lastReminderDismissedAt: number | null;
}

export interface Settings {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  longBreakInterval: number;
  autoStartBreaks: boolean;
  autoStartFocus: boolean;
  showTitleCountdown: boolean;
  soundEnabled: boolean;
  chimeVolume: number;
  notificationsEnabled: boolean;
  musicVolume: number;
  musicLoopMode: MusicLoopMode;
  dailyGoalSessions: number;
  theme: BackgroundTheme;
  wallpaperDim: number;
  wallpaperBlur: number;
  matchWallpaperAccent: boolean;
  matchedAccentHex: string | null;
  matchedAccentKey: string | null;
  showWidgetQuote: boolean;
  showWidgetGoal: boolean;
  showWidgetChart: boolean;
}

export interface MusicTrack {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  addedAt: number;
  blob: Blob;
}

export type MusicTrackMeta = Omit<MusicTrack, 'blob'>;

export interface TimerState {
  mode: TimerMode;
  status: TimerStatus;
  /** Epoch ms when the active session started (used to record completed focus duration). */
  startedAt: number | null;
  /** Epoch ms when the running timer will finish (null when idle or paused). */
  endAt: number | null;
  /** Remaining duration in ms when idle or paused. */
  remainingMs: number;
  /** Total duration in ms for the current session. */
  durationMs: number;
  /** Completed focus sessions since the last long break cycle reset. */
  completedFocusInCycle: number;
  /** Optional label for the current session (e.g. Maths, Coding). */
  label: string;
}

export interface CompletedSessionInfo {
  mode: TimerMode;
  startedAt: number;
  completedAt: number;
  durationMs: number;
  label: string;
}

export interface FocusSession {
  id: string;
  mode: 'focus';
  startedAt: number;
  completedAt: number;
  /** Local calendar date YYYY-MM-DD derived from completedAt (never UTC). */
  localDate: string;
  durationMs: number;
  label: string;
}

export interface StoredSettings extends Settings {
  id: 'default';
}

export interface StoredTimerState extends TimerState {
  id: 'active';
}

export interface FocusGridBackup {
  app: 'focus-grid';
  schemaVersion: 1;
  exportedAt: string;
  settings: Settings;
  sessions: FocusSession[];
  quotes?: Quote[];
}

export interface DailyFocusSummary {
  dateKey: string;
  minutes: number;
  sessions: number;
  labels: Record<string, number>;
}

export type IntensityLevel = 0 | 1 | 2 | 3 | 4;

export interface HeatmapCell {
  dateKey: string;
  inRange: boolean;
  isFuture: boolean;
  minutes: number;
  sessions: number;
  level: IntensityLevel;
  labels: Record<string, number>;
}

export interface MonthLabel {
  label: string;
  weekIndex: number;
}

export interface HeatmapData {
  weeks: HeatmapCell[][];
  monthLabels: MonthLabel[];
  totalSessions: number;
  totalMinutes: number;
}

export type HeatmapRange = 'rolling' | number;
