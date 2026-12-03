export default function DesktopDownload({ compact = false }: { compact?: boolean }) {
  if (navigator.userAgent.includes('Electron')) return null;
  return (
    <a
      className={compact ? 'action text-xs' : undefined}
      href="/downloads/Visible-Marketing-Setup.exe"
      download="Visible-Marketing-Setup.exe"
      title="Download the Windows desktop application"
    >
      <span>⬇</span>
      <span>{compact ? 'Download App' : 'Desktop App'}</span>
    </a>
  );
}
