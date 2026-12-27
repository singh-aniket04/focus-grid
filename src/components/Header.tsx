import { memo } from 'react';
import { DownloadIcon, LogoIcon, OfflineDotIcon, SettingsIcon, UploadIcon } from './Icons';

interface HeaderProps {
  offlineReady: boolean;
  needsBackupReconnect: boolean;
  onReconnectBackup: () => void;
  onExport: () => void;
  onOpenImport: () => void;
  onOpenSettings: () => void;
}

export const Header = memo(function Header({
  offlineReady,
  needsBackupReconnect,
  onReconnectBackup,
  onExport,
  onOpenImport,
  onOpenSettings,
}: HeaderProps) {
  return (
    <header className="header">
      <div className="brand">
        <LogoIcon />
        <h1 className="brand-title">Focus Grid</h1>
        {offlineReady && (
          <span className="offline-badge" role="status">
            <OfflineDotIcon />
            Offline Ready
          </span>
        )}
      </div>
      <div className="header-actions">
        {needsBackupReconnect && (
          <button
            type="button"
            className="btn btn-sm btn-reconnect"
            onClick={onReconnectBackup}
          >
            Reconnect backup
          </button>
        )}
        <button type="button" className="btn btn-sm" onClick={onExport}>
          <DownloadIcon />
          <span>Export</span>
        </button>
        <button type="button" className="btn btn-sm" onClick={onOpenImport}>
          <UploadIcon />
          <span>Import</span>
        </button>
        <button type="button" className="btn btn-sm" onClick={onOpenSettings}>
          <SettingsIcon />
          <span>Settings</span>
        </button>
      </div>
    </header>
  );
});
