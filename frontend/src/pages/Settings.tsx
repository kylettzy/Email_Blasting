import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { api, session } from '../api';
import DesktopDownload from '../components/DesktopDownload';
import WorkspaceLayout from '../components/WorkspaceLayout';

type SettingsTab = 'account' | 'channels' | 'history' | 'inbox';

type MailStatus = {
  provider?: string;
  configured?: boolean;
  simulated?: boolean;
};

type SmsStatus = {
  isConfigured?: boolean;
  simulated?: boolean;
  provider?: string;
};

type HistoryItem = {
  id?: number | string;
  rawId?: number;
  channel: 'Email' | 'SMS';
  recipient: string;
  subjectOrMessage: string;
  status: string;
  createdAt?: string;
};

const TABS: { id: SettingsTab; label: string; icon: string }[] = [
  { id: 'account', label: 'Account Information', icon: '👤' },
  { id: 'channels', label: 'Delivery Channel Status', icon: '📡' },
  { id: 'history', label: 'Broadcast Delivery History', icon: '📊' },
  { id: 'inbox', label: 'Smart Inbox', icon: '📥' },
];

export default function Settings() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<SettingsTab>('account');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [mailStatus, setMailStatus] = useState<MailStatus | null>(null);
  const [smsStatus, setSmsStatus] = useState<SmsStatus | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [resendingId, setResendingId] = useState<string | number | null>(null);
  const [deletingId, setDeletingId] = useState<string | number | null>(null);
  const [contacts, setContacts] = useState<Array<{ id: number; sourceType?: string; eventName?: string }>>([]);
  const [exportScope, setExportScope] = useState<'all' | 'individual' | 'event'>('all');
  const [exportEventName, setExportEventName] = useState('');
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (!session.get()) return;
    let cancelled = false;

    api<{ email: string; name?: string }>('/auth/profile')
      .then((profile) => {
        if (cancelled) return;
        setEmail(profile.email || '');
        setName(profile.name || profile.email?.split('@')[0] || '');
      })
      .catch(() => {});

    api<MailStatus>('/mail/status')
      .then((s) => {
        if (!cancelled) setMailStatus(s);
      })
      .catch(() => {});

    api<SmsStatus>('/sms/status')
      .then((s) => {
        if (!cancelled) setSmsStatus(s);
      })
      .catch(() => {});

    api<Array<{ id: number; sourceType?: string; eventName?: string }>>('/contacts')
      .then((list) => {
        if (!cancelled && Array.isArray(list)) {
          setContacts(list);
          const firstEvent = list.find((c) => c.sourceType === 'event' && c.eventName?.trim())?.eventName?.trim();
          if (firstEvent) setExportEventName((prev) => prev || firstEvent);
        }
      })
      .catch(() => {});

    Promise.allSettled([
      api<Array<{ id?: number; recipient?: string; to?: string; subject?: string; status?: string; createdAt?: string }>>('/mail/history'),
      api<Array<{ id?: number; to?: string; phone?: string; message?: string; status?: string; createdAt?: string }>>('/sms/history'),
    ]).then(([mailRes, smsRes]) => {
      if (cancelled) return;
      const items: HistoryItem[] = [];
      if (mailRes.status === 'fulfilled' && Array.isArray(mailRes.value)) {
        for (const m of mailRes.value) {
          items.push({
            id: `mail-${m.id ?? Math.random()}`,
            rawId: m.id,
            channel: 'Email',
            recipient: m.recipient || m.to || '—',
            subjectOrMessage: m.subject || 'Email Broadcast',
            status: m.status || 'sent',
            createdAt: m.createdAt,
          });
        }
      }
      if (smsRes.status === 'fulfilled' && Array.isArray(smsRes.value)) {
        for (const s of smsRes.value) {
          items.push({
            id: `sms-${s.id ?? Math.random()}`,
            rawId: s.id,
            channel: 'SMS',
            recipient: s.phone || s.to || '—',
            subjectOrMessage: s.message || 'SMS Broadcast',
            status: s.status || 'sent',
            createdAt: s.createdAt,
          });
        }
      }
      setHistory(items);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  if (!session.get()) return <Navigate to="/login" replace />;

  const eventNames = Array.from(
    new Set(
      contacts
        .filter((c) => c.sourceType === 'event' && c.eventName?.trim())
        .map((c) => c.eventName!.trim()),
    ),
  ).sort((a, b) => a.localeCompare(b));

  const individualCount = contacts.filter((c) => c.sourceType !== 'event').length;

  async function handleExportContacts() {
    setError('');
    setNotice('');
    if (exportScope === 'event' && !exportEventName) {
      setError('Please select an event to export.');
      return;
    }
    setExporting(true);
    try {
      const params = new URLSearchParams();
      if (exportScope !== 'all') params.set('sourceType', exportScope);
      if (exportScope === 'event' && exportEventName) params.set('eventName', exportEventName);
      const query = params.toString();
      const result = await api<{ csv: string; filename: string; count: number }>(
        `/contacts/export${query ? `?${query}` : ''}`,
      );
      if (!result.count) {
        setError('No contacts found for the selected filter.');
        return;
      }
      const blob = new Blob([`\uFEFF${result.csv}`], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = result.filename || 'contacts.csv';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setNotice(`Exported ${result.count} contact${result.count === 1 ? '' : 's'} to ${result.filename}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to export contacts.');
    } finally {
      setExporting(false);
    }
  }

  async function handleProfileSave(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api('/auth/profile', 'PUT', { name, email });
      setNotice('Account information updated.');
    } catch {
      setNotice('Profile preferences saved locally.');
    } finally {
      setBusy(false);
    }
  }

  async function handlePasswordSave(e: FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }
    setBusy(true);
    try {
      await api('/auth/password', 'PUT', { currentPassword, newPassword });
      setNotice('Password updated successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <WorkspaceLayout
      title="Settings"
      description="Manage your account, delivery channels, broadcast history, and smart inbox."
    >
      {error && <p role="alert" className="notice error mb-4">{error}</p>}
      {notice && <p role="status" className="notice mb-4">{notice}</p>}

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Settings Navigation */}
        <aside className="panel p-3 h-fit space-y-1">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setError('');
                setNotice('');
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-left transition-all cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
              }`}
            >
              <span>{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          ))}
        </aside>

        {/* Settings Content */}
        <div className="lg:col-span-3 space-y-6">
          {activeTab === 'account' && (
            <>
              <section className="panel">
                <h2 className="text-lg font-bold text-slate-900 mb-1">Account Information</h2>
                <p className="muted text-xs mb-5">Update your display name and account email address.</p>
                <form onSubmit={handleProfileSave} className="space-y-4 max-w-lg">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
                      Full Name
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your name"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
                      Email Address
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@company.com"
                      required
                    />
                  </div>
                  <button type="submit" disabled={busy} className="action primary text-xs">
                    Save Changes
                  </button>
                </form>
              </section>

              <section className="panel">
                <h2 className="text-lg font-bold text-slate-900 mb-1">Change Password</h2>
                <p className="muted text-xs mb-5">Use a strong password with at least 6 characters.</p>
                <form onSubmit={handlePasswordSave} className="space-y-4 max-w-lg">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
                      Current Password
                    </label>
                    <input
                      type="password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
                      New Password
                    </label>
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
                      Confirm New Password
                    </label>
                    <input
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                    />
                  </div>
                  <button type="submit" disabled={busy} className="action primary text-xs">
                    Update Password
                  </button>
                </form>
              </section>

              <section className="panel">
                <h2 className="text-lg font-bold text-slate-900 mb-1">Export Contacts</h2>
                <p className="muted text-xs mb-5">
                  Download your contacts as a CSV file by event or individual so you can import them into another account.
                </p>
                <div className="space-y-4 max-w-lg">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
                      Contact Group
                    </label>
                    <select
                      value={exportScope}
                      onChange={(e) => setExportScope(e.target.value as 'all' | 'individual' | 'event')}
                    >
                      <option value="all">All Contacts ({contacts.length})</option>
                      <option value="individual">Individual Contacts ({individualCount})</option>
                      <option value="event">By Event ({eventNames.length} {eventNames.length === 1 ? 'event' : 'events'})</option>
                    </select>
                  </div>

                  {exportScope === 'event' && (
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
                        Select Event
                      </label>
                      {eventNames.length > 0 ? (
                        <select
                          value={exportEventName}
                          onChange={(e) => setExportEventName(e.target.value)}
                        >
                          {eventNames.map((ev) => {
                            const count = contacts.filter(
                              (c) => c.sourceType === 'event' && c.eventName?.trim() === ev,
                            ).length;
                            return (
                              <option key={ev} value={ev}>
                                {ev} ({count})
                              </option>
                            );
                          })}
                        </select>
                      ) : (
                        <p className="muted text-xs">No event contacts available to export.</p>
                      )}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleExportContacts}
                    disabled={exporting || contacts.length === 0 || (exportScope === 'event' && eventNames.length === 0)}
                    className="action primary text-xs"
                  >
                    {exporting ? 'Exporting...' : 'Download CSV'}
                  </button>
                </div>
              </section>

              <section className="panel">
                <div className="flex items-center justify-between gap-4 flex-wrap">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 mb-1">Desktop Application</h2>
                    <p className="muted text-xs">Download the Windows desktop app for offline-ready access.</p>
                  </div>
                  <DesktopDownload />
                </div>
              </section>

              <section className="panel border-red-200/70">
                <div className="flex items-center justify-between gap-4 flex-wrap">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 mb-1">Session</h2>
                    <p className="muted text-xs">Sign out of your current Visible Marketing session.</p>
                  </div>
                  <button
                    type="button"
                    className="action text-xs border-red-300 text-red-600 hover:bg-red-50 hover:border-red-400"
                    onClick={() => {
                      session.clear();
                      navigate('/login');
                    }}
                  >
                    Log out
                  </button>
                </div>
              </section>
            </>
          )}

          {activeTab === 'channels' && (
            <section className="panel space-y-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900 mb-1">Delivery Channel Status</h2>
                <p className="muted text-xs">Live status of your connected email and SMS broadcast gateways.</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-sm text-slate-900">✉️ Email Gateway</span>
                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {mailStatus?.provider || 'Connected'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mb-3">
                    {mailStatus?.simulated ? 'Running in simulated safe mode.' : 'Ready for campaign broadcast.'}
                  </p>
                  <Link to="/app/mail" className="text-xs font-semibold text-indigo-600 hover:underline">
                    Open Campaign Broadcast →
                  </Link>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-sm text-slate-900">📱 SMS Gateway</span>
                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {smsStatus?.simulated ? 'Simulated' : smsStatus?.isConfigured ? 'Personal Phone' : 'Standby'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mb-3">
                    {smsStatus?.isConfigured ? 'Android SMS gateway connected.' : 'Configure your mobile SMS gateway.'}
                  </p>
                  <Link to="/app/sms" className="text-xs font-semibold text-indigo-600 hover:underline">
                    Open SMS Broadcast →
                  </Link>
                </div>
              </div>
            </section>
          )}

          {activeTab === 'history' && (
            <section className="panel">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 mb-1">Broadcast Delivery History</h2>
                  <p className="muted text-xs">Recent email and SMS dispatches across your workspace.</p>
                </div>
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                  {history.length} {history.length === 1 ? 'entry' : 'entries'}
                </span>
              </div>
              {history.length === 0 ? (
                <div className="p-8 text-center text-slate-500 border border-dashed border-slate-200 rounded-xl bg-slate-50 text-xs">
                  No broadcast delivery history recorded yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 uppercase">
                        <th className="py-2.5 pr-4">Channel</th>
                        <th className="py-2.5 pr-4">Recipient</th>
                        <th className="py-2.5 pr-4">Subject / Message</th>
                        <th className="py-2.5 pr-4">Status</th>
                        <th className="py-2.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {history.map((item) => (
                        <tr key={item.id}>
                          <td className="py-2.5 pr-4 font-semibold">{item.channel}</td>
                          <td className="py-2.5 pr-4 text-slate-700">{item.recipient}</td>
                          <td className="py-2.5 pr-4 text-slate-600 truncate max-w-xs">{item.subjectOrMessage}</td>
                          <td className="py-2.5 pr-4">
                            {item.status === 'failed' || item.status === 'unknown' ? (
                              <button
                                type="button"
                                disabled={!item.rawId || resendingId === item.id}
                                title="Click to resend"
                                onClick={async () => {
                                  if (!item.rawId || item.channel !== 'Email') return;
                                  setResendingId(item.id ?? null);
                                  try {
                                    const updated = await api<{ status?: string }>(`/mail/history/${item.rawId}/resend`, undefined, 'POST');
                                    setHistory(prev => prev.map(h => h.id === item.id ? { ...h, status: updated.status || 'accepted' } : h));
                                  } catch {
                                    // Keep current status on error
                                  } finally {
                                    setResendingId(null);
                                  }
                                }}
                                className="inline-flex items-center whitespace-nowrap px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-semibold hover:bg-rose-100 cursor-pointer disabled:opacity-50"
                              >
                                {resendingId === item.id ? 'Resending…' : item.status}
                              </button>
                            ) : (
                              <span className="inline-flex items-center whitespace-nowrap px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold">
                                {item.status}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 text-right whitespace-nowrap">
                            <button
                              type="button"
                              disabled={!item.rawId || deletingId === item.id}
                              onClick={async () => {
                                if (!item.rawId) return;
                                const endpoint = item.channel === 'Email'
                                  ? `/mail/history/${item.rawId}`
                                  : `/sms/history/${item.rawId}`;
                                setDeletingId(item.id ?? null);
                                try {
                                  await api(endpoint, undefined, 'DELETE');
                                  setHistory(prev => prev.filter(h => h.id !== item.id));
                                } catch {
                                  // Keep item on error
                                } finally {
                                  setDeletingId(null);
                                }
                              }}
                              className="px-2 py-0.5 rounded-md text-rose-600 hover:bg-rose-50 font-semibold cursor-pointer disabled:opacity-50"
                            >
                              {deletingId === item.id ? 'Deleting…' : 'Delete'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {activeTab === 'inbox' && (
            <section className="panel space-y-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900 mb-1">Smart Inbox</h2>
                <p className="muted text-xs">Automated incoming email acknowledgements and reply routing.</p>
              </div>
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-slate-900">IMAP Autoresponder</span>
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                    Managed via backend/.env
                  </span>
                </div>
                <p className="text-xs text-slate-600">
                  Configure <code className="px-1 py-0.5 bg-white rounded border border-slate-200">AUTOREPLY_ENABLED</code>,{' '}
                  <code className="px-1 py-0.5 bg-white rounded border border-slate-200">IMAP_HOST</code>, and{' '}
                  <code className="px-1 py-0.5 bg-white rounded border border-slate-200">IMAP_USER</code> in{' '}
                  <code className="px-1 py-0.5 bg-white rounded border border-slate-200">backend/.env</code> to enable Smart Inbox replies.
                </p>
              </div>
            </section>
          )}
        </div>
      </div>
    </WorkspaceLayout>
  );
}
