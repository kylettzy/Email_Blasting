import { useEffect, useState, type ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { api } from '../api';

interface WorkspaceLayoutProps {
  title: string;
  description?: string;
  headerActions?: ReactNode;
  children: ReactNode;
}

const NAV_GROUPS = [
  [
    { to: '/app/contacts', label: 'Audience & Contacts', icon: '👥' },
    { to: '/app/campaigns', label: 'Campaigns', icon: '📣' },
    { to: '/app/emails', label: 'Email Templates', icon: '📄' },
    { to: '/app/automations', label: 'Automations', icon: '⚡' },
  ],
  [
    { to: '/app/mail', label: 'Campaign Broadcast', icon: '✉️' },
    { to: '/app/sms', label: 'SMS Broadcast', icon: '📱' },
    { to: '/app/ai', label: 'AI Creative Studio', icon: '✦', iconClass: 'text-purple-600' },
  ],
  [{ to: '/app/settings', label: 'Settings', icon: '⚙️' }],
];

export default function WorkspaceLayout({
  title,
  description,
  headerActions,
  children,
}: WorkspaceLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('vm_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [email, setEmail] = useState('');

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('vm_sidebar_collapsed', String(next));
      } catch {}
      return next;
    });
  };

  useEffect(() => {
    let cancelled = false;
    api<{ email: string }>('/auth/profile')
      .then((profile) => {
        if (!cancelled) setEmail(profile.email);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="min-h-screen flex bg-slate-50/70">
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Side Panel */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white/50 backdrop-blur-3xl backdrop-saturate-150 border-r border-white/80 shadow-[8px_0_32px_rgba(79,70,229,0.06)] flex flex-col transition-all duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        } ${collapsed ? 'lg:w-20' : 'lg:w-64'}`}
        aria-label="Marketing Workspace Navigation"
      >
        <div className={`h-16 flex items-center border-b border-slate-100 ${collapsed ? 'px-3 justify-center' : 'px-5 justify-between'}`}>
          <button
            type="button"
            onClick={() => {
              if (window.innerWidth >= 1024) {
                toggleCollapsed();
              } else {
                setMobileOpen(false);
              }
            }}
            className="inline-flex items-center justify-center cursor-pointer rounded-xl transition-transform hover:scale-105"
            aria-label={collapsed ? 'Expand side panel' : 'Collapse side panel'}
            title={collapsed ? 'Expand side panel' : 'Collapse side panel'}
          >
            <span className="brand-icon">✦</span>
          </button>
          <button
            type="button"
            className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          >
            ✕
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 overflow-y-auto space-y-1">
          {NAV_GROUPS.map((group, groupIndex) => (
            <div key={groupIndex}>
              {groupIndex > 0 && <div className="my-3 border-t border-slate-100" />}
              <div className="space-y-1">
                {group.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    title={collapsed ? item.label : undefined}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                        collapsed ? 'lg:justify-center lg:px-2' : ''
                      } ${
                        isActive
                          ? 'bg-indigo-50 text-indigo-700 shadow-xs'
                          : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                      }`
                    }
                  >
                    <span className={`text-base leading-none shrink-0 ${item.iconClass ?? ''}`}>{item.icon}</span>
                    <span className={`truncate ${collapsed ? 'lg:hidden' : ''}`}>{item.label}</span>
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-slate-100">
          <div
            className={`flex items-center gap-2 px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200/70 ${
              collapsed ? 'lg:justify-center lg:px-1.5' : ''
            }`}
            title={email || undefined}
          >
            <span className="w-2 h-2 shrink-0 rounded-full bg-emerald-500 shadow-sm" />
            <span className={`text-xs text-slate-700 font-medium truncate ${collapsed ? 'lg:hidden' : ''}`}>
              {email}
            </span>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 bg-white/45 backdrop-blur-3xl backdrop-saturate-150 border-b border-white/75 shadow-[0_8px_24px_rgba(79,70,229,0.05)] px-4 sm:px-8 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 shrink-0 lg:hidden">
            <button
              type="button"
              className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              ☰
            </button>
          </div>
          <div className="flex-1 min-w-0 text-center">
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight truncate">
              {title}
            </h1>
            {description && <p className="muted text-xs sm:text-sm mt-0.5 truncate">{description}</p>}
          </div>
          {headerActions && <div className="flex items-center gap-3 shrink-0">{headerActions}</div>}
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
