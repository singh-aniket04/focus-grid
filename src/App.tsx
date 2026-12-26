import { useState } from 'react';
import type { Settings } from './types';
import { DEFAULT_SETTINGS } from './lib/timer';
import { useTimer } from './hooks/useTimer';
import { Header } from './components/Header';
import { TimerCard } from './components/TimerCard';
import { SettingsModal } from './components/SettingsModal';

export function App() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const timer = useTimer({ settings });

  return (
    <div className="app-shell">
      <Header onOpenSettings={() => setSettingsOpen(true)} />

      <main style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <TimerCard
          state={timer.state}
          remainingMs={timer.remainingMs}
          longBreakInterval={settings.longBreakInterval}
          notice={timer.notice}
          onToggleStartPause={timer.toggleStartPause}
          onReset={timer.reset}
          onSkip={timer.skip}
          onSwitchMode={timer.switchMode}
          onLabelChange={timer.updateLabel}
        />

        <section className="card" aria-label="Progress">
          <p className="placeholder-note">
            Stats and 53-week heatmap coming next (Parts 2 &amp; 3).
          </p>
        </section>
      </main>

      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onSave={setSettings}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
