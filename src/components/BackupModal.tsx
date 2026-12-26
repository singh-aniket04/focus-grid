import { useEffect, useState } from 'react';
import type { FocusGridBackup, FocusSession } from '../types';
import { summarizeMerge, validateBackupJson } from '../lib/backup';

interface BackupModalProps {
  existingSessions: FocusSession[];
  onMerge: (backup: FocusGridBackup) => Promise<void>;
  onReplace: (backup: FocusGridBackup) => Promise<void>;
  onClose: () => void;
}

export function BackupModal({
  existingSessions,
  onMerge,
  onReplace,
  onClose,
}: BackupModalProps) {
  const [fileName, setFileName] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [backup, setBackup] = useState<FocusGridBackup | null>(null);
  const [dupesInFile, setDupesInFile] = useState(0);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setBackup(null);
    setErrors([]);
    setConfirmReplace(false);
    setDupesInFile(0);

    if (!file) {
      setFileName(null);
      return;
    }

    setFileName(file.name);
    const text = await file.text();
    const result = validateBackupJson(text);
    if (!result.ok) {
      setErrors(result.errors);
    } else {
      setBackup(result.backup);
      setDupesInFile(result.duplicateIdsInFile);
    }
  };

  const mergePreview = backup ? summarizeMerge(existingSessions, backup.sessions) : null;

  const handleMergeClick = async () => {
    if (!backup || busy) return;
    setBusy(true);
    try {
      await onMerge(backup);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const handleReplaceClick = async () => {
    if (!backup || busy) return;
    if (!confirmReplace) {
      setConfirmReplace(true);
      return;
    }
    setBusy(true);
    try {
      await onReplace(backup);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="import-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 id="import-title" className="modal-title">
            Import JSON Backup
          </h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            Close
          </button>
        </div>

        <p className="modal-copy">
          Select a Focus Grid JSON backup. Backups include sessions, quotes, and settings (not
          music or wallpapers). Replace All keeps your music and wallpapers.
        </p>

        <div className="file-picker">
          <input
            id="backup-file-input"
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
          />
          {fileName && <span className="file-name">{fileName}</span>}
        </div>

        {errors.length > 0 && (
          <div className="alert alert-error" role="alert">
            <strong>Validation failed:</strong>
            <ul>
              {errors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {backup && mergePreview && (
          <div className="import-summary">
            <div className="summary-row">
              <span>Current local sessions</span>
              <strong>{existingSessions.length}</strong>
            </div>
            <div className="summary-row">
              <span>Sessions in backup file</span>
              <strong>{backup.sessions.length}</strong>
            </div>
            <div className="summary-row">
              <span>New sessions to add (Merge)</span>
              <strong className="text-accent">{mergePreview.toAdd.length}</strong>
            </div>
            <div className="summary-row">
              <span>Existing IDs skipped (Merge)</span>
              <strong>{mergePreview.skippedCount}</strong>
            </div>
            {dupesInFile > 0 && (
              <div className="summary-row">
                <span>Duplicate IDs ignored in file</span>
                <strong>{dupesInFile}</strong>
              </div>
            )}
          </div>
        )}

        {confirmReplace && (
          <div className="alert alert-error" role="alert">
            Replace will permanently overwrite all {existingSessions.length} local sessions and
            your settings with this backup. Click &ldquo;Confirm Replace&rdquo; to continue.
          </div>
        )}

        <div className="modal-footer modal-footer-wrap">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          {backup && (
            <>
              <button
                type="button"
                className={confirmReplace ? 'btn btn-danger' : 'btn'}
                onClick={handleReplaceClick}
                disabled={busy}
              >
                {confirmReplace ? 'Confirm Replace' : 'Replace All'}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleMergeClick}
                disabled={busy}
              >
                Merge
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
