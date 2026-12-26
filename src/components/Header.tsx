interface HeaderProps {
  onOpenSettings: () => void;
}

export function Header({ onOpenSettings }: HeaderProps) {
  return (
    <header className="header">
      <div className="brand">
        <div className="brand-mark" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
        </div>
        <h1 className="brand-title">Focus Grid</h1>
      </div>
      <div className="header-actions">
        <button type="button" className="btn btn-sm" onClick={onOpenSettings}>
          Settings
        </button>
      </div>
    </header>
  );
}
