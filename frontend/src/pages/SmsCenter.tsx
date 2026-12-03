import { useEffect, useRef, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { api, session } from '../api';
import DesktopDownload from '../components/DesktopDownload';

type Contact = {
  id: number;
  email?: string;
  phone?: string;
  firstName: string;
  lastName?: string;
  company?: string;
  position?: string;
  isSubscribed?: boolean;
  isSmsSubscribed?: boolean;
  sourceType?: 'individual' | 'event';
  eventName?: string;
};

type SmsDelivery = {
  id: number;
  batchId?: string;
  recipient: string;
  contactName?: string;
  company?: string;
  message: string;
  status: 'sent' | 'simulated' | 'failed' | 'pending';
  provider: string;
  error?: string;
  createdAt: string;
};

type SmsStatus = {
  gatewayUrl: string;
  gatewayToken?: string;
  simulated: boolean;
  delaySeconds: number;
  isConfigured: boolean;
  totalDeliveries: number;
  provider: string;
};

type PreviewResult = {
  personalized: string;
  segments: {
    chars: number;
    segments: number;
    maxCharsPerSegment: number;
    isUnicode: boolean;
  };
};

export default function SmsCenter() {
  const [status, setStatus] = useState<SmsStatus | null>(null);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [history, setHistory] = useState<SmsDelivery[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [consent, setConsent] = useState(false);
  const [previewContactId, setPreviewContactId] = useState<number | ''>('');
  const [previewData, setPreviewData] = useState<PreviewResult | null>(null);
  const [audienceFilter, setAudienceFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyPhoneContacts, setOnlyPhoneContacts] = useState(true);
  const [showConfig, setShowConfig] = useState(false);

  // Gateway Config State
  const [configUrl, setConfigUrl] = useState('');
  const [configToken, setConfigToken] = useState('');
  const [configSimulated, setConfigSimulated] = useState(true);
  const [configDelay, setConfigDelay] = useState(3);
  const [testPhone, setTestPhone] = useState('');
  const [testMessage, setTestMessage] = useState('Visible Marketing test SMS from my phone gateway.');
  const [testingConnection, setTestingConnection] = useState(false);
  const [connectionResult, setConnectionResult] = useState<{ success: boolean; message: string } | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!session.get()) return;
    let active = true;

    Promise.all([
      api<SmsStatus>('/sms/status'),
      api<Contact[]>('/contacts'),
      api<SmsDelivery[]>('/sms/history'),
    ])
      .then(([currentStatus, contactList, deliveries]) => {
        if (!active) return;
        setStatus(currentStatus);
        setConfigUrl(currentStatus.gatewayUrl || '');
        setConfigToken(currentStatus.gatewayToken || '');
        setConfigSimulated(currentStatus.simulated);
        setConfigDelay(currentStatus.delaySeconds || 3);
        setContacts(contactList);
        setHistory(deliveries);
      })
      .catch(err => {
        if (active) setError(err.message || 'Failed to initialize SMS broadcast center.');
      });

    return () => {
      active = false;
    };
  }, []);

  // Update preview whenever message or preview contact changes
  useEffect(() => {
    if (!session.get()) return;
    let active = true;

    const timer = setTimeout(() => {
      api<PreviewResult>('/sms/preview', 'POST', {
        message,
        contactId: previewContactId || undefined,
      })
        .then(res => {
          if (active) setPreviewData(res);
        })
        .catch(() => {
          // ignore preview fetch errors
        });
    }, 150);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [message, previewContactId]);

  if (!session.get()) return <Navigate to="/login" replace />;

  const eventGroups = Array.from(
    new Set(
      contacts
        .filter(c => c.sourceType === 'event' && c.eventName)
        .map(c => String(c.eventName)),
    ),
  ).sort((a, b) => a.localeCompare(b));

  const filteredContacts = contacts.filter(contact => {
    // Audience filter
    if (audienceFilter === 'individual' && contact.sourceType === 'event') return false;
    if (audienceFilter.startsWith('event:') && contact.eventName !== audienceFilter.slice(6)) return false;

    // Phone filter
    if (onlyPhoneContacts && (!contact.phone || contact.isSmsSubscribed === false)) return false;

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = `${contact.firstName || ''} ${contact.lastName || ''}`.toLowerCase().includes(q);
      const matchCompany = (contact.company || '').toLowerCase().includes(q);
      const matchPhone = (contact.phone || '').toLowerCase().includes(q);
      if (!matchName && !matchCompany && !matchPhone) return false;
    }

    return true;
  });

  const smsEligibleContacts = filteredContacts.filter(c => c.phone && c.isSmsSubscribed !== false);

  const toggleSelectAll = () => {
    const eligibleIds = smsEligibleContacts.map(c => c.id);
    const allSelected = eligibleIds.length > 0 && eligibleIds.every(id => selected.includes(id));
    if (allSelected) {
      setSelected(curr => curr.filter(id => !eligibleIds.includes(id)));
    } else {
      setSelected(curr => Array.from(new Set([...curr, ...eligibleIds])).slice(0, 100));
    }
  };

  const toggleSelect = (id: number) => {
    setSelected(curr =>
      curr.includes(id) ? curr.filter(item => item !== id) : [...curr, id].slice(0, 100),
    );
  };

  const insertVariable = (variable: string) => {
    const textarea = textareaRef.current;
    if (!textarea) {
      setMessage(m => `${m}{{${variable}}}`);
      return;
    }
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = textarea.value;
    const replacement = `{{${variable}}}`;
    const nextText = text.substring(0, start) + replacement + text.substring(end);
    setMessage(nextText);
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + replacement.length, start + replacement.length);
    }, 50);
  };

  async function handleSaveConfig(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const updated = await api<SmsStatus>('/sms/config', 'POST', {
        gatewayUrl: configUrl,
        gatewayToken: configToken,
        simulated: configSimulated,
        delaySeconds: Number(configDelay),
      });
      setStatus(updated);
      setNotice('SMS Gateway settings updated successfully.');
    } catch (err: any) {
      setError(err?.message || 'Failed to update SMS settings.');
    } finally {
      setBusy(false);
    }
  }

  async function handleTestConnection() {
    setTestingConnection(true);
    setConnectionResult(null);
    setError('');
    try {
      // First save current values if changed
      await api<SmsStatus>('/sms/config', 'POST', {
        gatewayUrl: configUrl,
        gatewayToken: configToken,
        simulated: configSimulated,
        delaySeconds: Number(configDelay),
      });
      const result = await api<{ success: boolean; message: string }>('/sms/test-connection', 'POST');
      setConnectionResult(result);
    } catch (err: any) {
      setConnectionResult({
        success: false,
        message: err?.message || 'Could not reach phone gateway. Check IP address and Wi-Fi connection.',
      });
    } finally {
      setTestingConnection(false);
    }
  }

  async function handleSendSingleTest(e: React.FormEvent) {
    e.preventDefault();
    if (!testPhone.trim()) {
      setError('Please provide a phone number for the test message.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await api<SmsDelivery>('/sms/test', 'POST', {
        phone: testPhone,
        message: testMessage,
      });
      setNotice(`Test SMS ${res.status === 'sent' ? 'sent successfully' : 'logged in simulated mode'} to ${res.recipient}!`);
      setHistory(curr => [res, ...curr]);
    } catch (err: any) {
      setError(err?.message || 'Failed to send test SMS.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSendBroadcast(e: React.FormEvent) {
    e.preventDefault();
    if (!message.trim()) {
      setError('Message content cannot be empty.');
      return;
    }
    if (!selected.length) {
      setError('Please select at least one contact.');
      return;
    }
    if (!consent) {
      setError('Please confirm the compliance consent checkbox before dispatching.');
      return;
    }

    setBusy(true);
    setError('');
    setNotice('');

    try {
      const batchId = crypto.randomUUID();
      const res = await api<{
        total: number;
        sent: number;
        failed: number;
        skipped: number[];
        results: SmsDelivery[];
      }>('/sms/blast', 'POST', {
        message,
        contactIds: selected,
        batchId,
      });

      setNotice(
        `Broadcast completed: ${res.sent} sent successfully${
          res.failed ? `, ${res.failed} failed` : ''
        }${res.skipped.length ? `, ${res.skipped.length} skipped (missing phone or unsubscribed)` : ''}.`,
      );

      // Refresh history and status
      const [updatedDeliveries, updatedStatus] = await Promise.all([
        api<SmsDelivery[]>('/sms/history'),
        api<SmsStatus>('/sms/status'),
      ]);
      setHistory(updatedDeliveries);
      setStatus(updatedStatus);
      setSelected([]);
      setConsent(false);
    } catch (err: any) {
      setError(err?.message || 'Broadcast encountered an error.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="workspace">
      {/* Top Futuristic Light Header */}
      <header className="topbar">
        <Link to="/app/contacts" className="brand">
          <span className="brand-icon">✦</span>
          <span>Visible <span className="text-indigo-600">Marketing</span></span>
        </Link>
        <div className="flex items-center gap-3">
          <DesktopDownload compact />
          <div className="hidden sm:flex items-center gap-2 bg-slate-100 px-3.5 py-1.5 rounded-full border border-slate-200 text-xs">
            <span
              className={`w-2 h-2 rounded-full ${
                status?.simulated
                  ? 'bg-amber-500'
                  : status?.isConfigured
                  ? 'bg-emerald-500 animate-pulse'
                  : 'bg-slate-400'
              }`}
            ></span>
            <span className="text-slate-700 font-semibold">
              Gateway: {status ? (status.simulated ? 'Simulated / Safe Mode' : 'Personal Phone') : 'Connecting…'}
            </span>
          </div>
          <Link className="action text-xs" to="/app/mail">
            ✉️ Email Broadcast
          </Link>
          <Link className="action text-xs" to="/app/contacts">
            ← Back to Workspace
          </Link>
        </div>
      </header>

      {/* Floating Segmented Navigation */}
      <nav className="tabs" aria-label="Marketing Workspace Navigation">
        <Link to="/app/contacts">Audience & Contacts</Link>
        <Link to="/app/campaigns">Campaigns</Link>
        <Link to="/app/emails">Email Templates</Link>
        <Link to="/app/automations">Automations</Link>
        <Link to="/app/mail">
          <span>✉️</span>
          <span>Campaign Broadcast</span>
        </Link>
        <Link to="/app/sms" className="active">
          <span>📱</span>
          <span>SMS Broadcast</span>
        </Link>
        <Link to="/app/ai">
          <span className="text-purple-600">✦</span>
          <span>AI Creative Studio</span>
        </Link>
        <DesktopDownload />
      </nav>

      {/* Hero Header */}
      <div className="mb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold mb-2">
            <span>📱</span>
            <span>Personal Mobile SMS Channel</span>
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">SMS Campaign Broadcast</h1>
          <p className="muted text-sm mt-1">
            Dispatch personalized bulk SMS messages directly through your own Android phone and SIM card. No third-party API fees or paid subscriptions.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowConfig(s => !s)}
          className="action text-xs flex items-center gap-2 bg-white border border-slate-300 shadow-sm"
        >
          <span>⚙️</span>
          <span>{showConfig ? 'Hide Gateway Setup' : 'Phone Gateway Setup & Settings'}</span>
        </button>
      </div>

      {error && <p role="alert" className="notice error">{error}</p>}
      {notice && <p role="status" className="notice">{notice}</p>}

      {/* Gateway Configuration & Quick Setup Panel */}
      {showConfig && (
        <section className="panel mb-6 bg-slate-50/70 border border-indigo-100 shadow-sm">
          <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-200">
            <div>
              <h2 className="text-lg font-bold text-slate-900 mb-0">Personal Phone SMS Gateway Setup</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Turn your personal Android phone into an automated SMS gateway for 100% free sending with your mobile carrier plan.
              </p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
              Zero API Cost
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            {/* Step-by-Step Instructions */}
            <div className="p-4 rounded-xl bg-white border border-slate-200 text-xs space-y-3">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                <span>📖</span> 3-Minute Quick Setup Guide
              </h3>
              <ol className="list-decimal pl-4 space-y-2 text-slate-600">
                <li>
                  <strong className="text-slate-800">Install Free App on Phone:</strong> Download the open-source{' '}
                  <a
                    href="https://github.com/capcom6/android-sms-gateway/releases"
                    target="_blank"
                    rel="noreferrer"
                    className="text-indigo-600 font-semibold underline"
                  >
                    Android SMS Gateway APK
                  </a>{' '}
                  or search Google Play / F-Droid.
                </li>
                <li>
                  <strong className="text-slate-800">Turn on Local Server:</strong> Open the app, grant SMS permissions, and switch <strong>Local Server</strong> to ON.
                </li>
                <li>
                  <strong className="text-slate-800">Note IP & Port:</strong> The phone will show an address like{' '}
                  <code className="text-indigo-700 bg-indigo-50 px-1 py-0.5 rounded font-mono">
                    http://192.168.1.X:8080/message
                  </code>.
                </li>
                <li>
                  <strong className="text-slate-800">Same Wi-Fi Network:</strong> Make sure your phone and this computer are connected to the same Wi-Fi network (or mobile hotspot).
                </li>
                <li>
                  <strong className="text-slate-800">Paste Below:</strong> Enter the URL in the settings form and click <strong>Test Gateway Connection</strong>.
                </li>
              </ol>

              <div className="p-3 bg-emerald-50 rounded-lg border border-emerald-200 text-emerald-800 text-[11px] leading-relaxed">
                💡 <strong>How it works:</strong> Texts are sent using your personal phone number via your SIM card. When recipients text back, replies arrive right in your phone's normal Messages app!
              </div>
            </div>

            {/* Gateway Settings Form */}
            <form onSubmit={handleSaveConfig} className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                <span>⚙️</span> Gateway Configuration
              </h3>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Phone Gateway URL:
                </label>
                <input
                  type="text"
                  placeholder="http://192.168.1.50:8080/message"
                  value={configUrl}
                  onChange={e => setConfigUrl(e.target.value)}
                  className="w-full text-xs font-mono"
                />
                <span className="text-[10px] text-slate-500 mt-0.5 block">
                  The local IP address shown in your phone's SMS Gateway app.
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Auth Token / Password (optional):
                </label>
                <input
                  type="text"
                  placeholder="e.g. admin:password or Bearer token"
                  value={configToken}
                  onChange={e => setConfigToken(e.target.value)}
                  className="w-full text-xs font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    SIM Pacing Delay (sec):
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="60"
                    value={configDelay}
                    onChange={e => setConfigDelay(Number(e.target.value))}
                    className="w-full text-xs"
                  />
                  <span className="text-[10px] text-slate-500 mt-0.5 block">
                    Protects SIM card from carrier anti-spam limits.
                  </span>
                </div>

                <div className="pt-5">
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={configSimulated}
                      onChange={e => setConfigSimulated(e.target.checked)}
                      className="rounded"
                    />
                    <span>Safe Simulated Mode</span>
                  </label>
                  <span className="text-[10px] text-slate-500 block mt-0.5">
                    Uncheck only when ready to send real SMS via your phone.
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2 flex-wrap">
                <button type="submit" disabled={busy} className="action primary text-xs">
                  Save Settings
                </button>
                <button
                  type="button"
                  onClick={handleTestConnection}
                  disabled={testingConnection || busy}
                  className="action text-xs"
                >
                  {testingConnection ? 'Probing Gateway…' : 'Test Gateway Connection'}
                </button>
              </div>

              {connectionResult && (
                <div
                  className={`p-2.5 rounded-lg text-xs border ${
                    connectionResult.success
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-rose-50 text-rose-800 border-rose-200'
                  }`}
                >
                  {connectionResult.message}
                </div>
              )}
            </form>
          </div>

          {/* Quick Single Test SMS */}
          <div className="p-4 rounded-xl bg-white border border-slate-200">
            <h3 className="font-bold text-slate-900 text-sm mb-2 flex items-center gap-1.5">
              <span>📤</span> Send Immediate Test SMS to Your Mobile
            </h3>
            <form onSubmit={handleSendSingleTest} className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Recipient Mobile Number:
                </label>
                <input
                  type="tel"
                  placeholder="+639171234567"
                  value={testPhone}
                  onChange={e => setTestPhone(e.target.value)}
                  className="w-full text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Test Message:
                </label>
                <input
                  type="text"
                  value={testMessage}
                  onChange={e => setTestMessage(e.target.value)}
                  className="w-full text-xs"
                />
              </div>
              <div className="flex items-end">
                <button type="submit" disabled={busy} className="action text-xs w-full py-2">
                  Send Test Text
                </button>
              </div>
            </form>
          </div>
        </section>
      )}

      {/* Gateway Status Cards */}
      <section className="panel mb-6">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
          <div className="flex items-center gap-2.5">
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                status?.simulated ? 'bg-amber-500' : status?.isConfigured ? 'bg-emerald-600' : 'bg-slate-400'
              }`}
            ></span>
            <h2 className="mb-0 text-lg font-bold text-slate-900">SMS Gateway Channel Status</h2>
          </div>
          <span className="text-xs text-slate-500 font-medium">
            Active Provider: <strong className="text-indigo-600">{status?.provider || 'Initializing'}</strong>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
          {/* Card 1 */}
          <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200 shadow-sm">
            <span className="text-xs text-slate-500 block mb-1 font-semibold">Gateway Mode</span>
            <div className="flex items-center gap-2">
              <span
                className={`w-2 h-2 rounded-full ${
                  status?.simulated ? 'bg-amber-500' : 'bg-emerald-500'
                }`}
              ></span>
              <span className="font-bold text-slate-900 text-sm">
                {status?.simulated ? 'Safe Simulation Mode' : 'Live Phone Gateway'}
              </span>
            </div>
            <span className="text-[11px] text-slate-500 mt-2 block font-medium">
              {status?.simulated
                ? 'Broadcasts are logged safely without consuming SIM allowance.'
                : 'Broadcasts are sent physically through your phone SIM.'}
            </span>
          </div>

          {/* Card 2 */}
          <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200 shadow-sm">
            <span className="text-xs text-slate-500 block mb-1 font-semibold">Gateway Connection URL</span>
            <span className="text-sm font-mono text-slate-800 font-bold block truncate">
              {status?.gatewayUrl || 'Not configured'}
            </span>
            <span className="inline-flex items-center gap-1.5 mt-2 text-[11px] px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold">
              Pacing: {status?.delaySeconds ?? 3}s per SMS
            </span>
          </div>

          {/* Card 3 */}
          <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200 shadow-sm">
            <span className="text-xs text-slate-500 block mb-1 font-semibold">Total Dispatched Texts</span>
            <span className="text-xl font-extrabold text-slate-900 block">
              {status?.totalDeliveries ?? 0}
            </span>
            <span className="text-[11px] text-slate-500 mt-1 block font-medium">
              Across all single sends & campaigns
            </span>
          </div>
        </div>
      </section>

      {/* Main Campaign Composer & Audience Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-8">
        {/* Left Column: Audience Selection (5 cols) */}
        <section className="panel lg:col-span-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-bold text-slate-900 mb-0">Select Audience</h2>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                {selected.length} Selected (Max 100)
              </span>
            </div>

            {/* Filters */}
            <div className="space-y-2 mb-3">
              <select
                value={audienceFilter}
                onChange={e => setAudienceFilter(e.target.value)}
                className="w-full text-xs"
              >
                <option value="all">All Audiences ({contacts.length})</option>
                <option value="individual">
                  Individuals ({contacts.filter(c => c.sourceType !== 'event').length})
                </option>
                {eventGroups.map(eventName => (
                  <option key={eventName} value={`event:${eventName}`}>
                    Event: {eventName} (
                    {contacts.filter(c => c.sourceType === 'event' && c.eventName === eventName).length})
                  </option>
                ))}
              </select>

              <input
                type="text"
                placeholder="Search by name, company, or phone…"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full text-xs"
              />

              <div className="flex items-center justify-between pt-1">
                <label className="flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onlyPhoneContacts}
                    onChange={e => setOnlyPhoneContacts(e.target.checked)}
                    className="rounded"
                  />
                  <span>Show only SMS-eligible contacts</span>
                </label>

                <button
                  type="button"
                  onClick={toggleSelectAll}
                  className="text-xs text-indigo-600 font-semibold hover:underline"
                >
                  {smsEligibleContacts.length > 0 &&
                  smsEligibleContacts.every(c => selected.includes(c.id))
                    ? 'Deselect All'
                    : 'Select All Eligible'}
                </button>
              </div>
            </div>

            {/* Contact list with checkboxes */}
            <div className="max-h-[380px] overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
              {filteredContacts.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No contacts found matching the selected filter.
                </div>
              ) : (
                filteredContacts.map(contact => {
                  const hasPhone = Boolean(contact.phone && contact.isSmsSubscribed !== false);
                  const isChecked = selected.includes(contact.id);
                  return (
                    <label
                      key={contact.id}
                      className={`flex items-center gap-3 p-2.5 text-xs cursor-pointer hover:bg-slate-50 transition ${
                        !hasPhone ? 'opacity-50 cursor-not-allowed bg-slate-50/50' : ''
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        disabled={!hasPhone}
                        onChange={() => toggleSelect(contact.id)}
                        className="rounded"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-slate-900 truncate">
                          {contact.firstName} {contact.lastName || ''}
                          {contact.company ? (
                            <span className="text-slate-500 font-normal ml-1">· {contact.company}</span>
                          ) : null}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {contact.phone || 'No phone number'}
                        </div>
                      </div>
                      {contact.isSmsSubscribed === false && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-semibold">
                          Opted out
                        </span>
                      )}
                    </label>
                  );
                })
              )}
            </div>
          </div>

          <div className="pt-3 text-[11px] text-slate-500 flex items-center justify-between">
            <span>Eligible for SMS: {smsEligibleContacts.length} contacts</span>
            <span>Batch cap: 100 per broadcast</span>
          </div>
        </section>

        {/* Right Column: SMS Composer & Live Preview (7 cols) */}
        <section className="panel lg:col-span-7 flex flex-col justify-between">
          <form onSubmit={handleSendBroadcast} className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 mb-0">Compose SMS Broadcast</h2>
              <div className="text-xs text-slate-500 font-medium">
                Pacing delay: <strong className="text-indigo-600">{status?.delaySeconds ?? 3}s</strong> between texts
              </div>
            </div>

            {/* Merge Tag Chips */}
            <div>
              <span className="text-xs font-semibold text-slate-600 block mb-1.5">
                Insert Personalization Tags:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { tag: 'firstName', label: 'First Name' },
                  { tag: 'lastName', label: 'Last Name' },
                  { tag: 'company', label: 'Company' },
                  { tag: 'position', label: 'Position' },
                  { tag: 'phone', label: 'Phone' },
                ].map(item => (
                  <button
                    key={item.tag}
                    type="button"
                    onClick={() => insertVariable(item.tag)}
                    className="text-xs px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 font-semibold hover:bg-indigo-100 transition"
                  >
                    + &#123;&#123;{item.label}&#125;&#125;
                  </button>
                ))}
              </div>
            </div>

            {/* Message Textarea */}
            <div>
              <textarea
                ref={textareaRef}
                rows={5}
                value={message}
                onChange={e => setMessage(e.target.value)}
                placeholder="Hi {{firstName}}, we have an exclusive update for {{company}}..."
                className="w-full text-sm font-sans"
              />
              {/* Segment & Character Counter */}
              <div className="flex items-center justify-between text-xs text-slate-500 mt-1">
                <span>
                  <strong>{previewData?.segments.chars ?? message.length}</strong> characters ·{' '}
                  <strong className="text-indigo-600">
                    {previewData?.segments.segments ?? 1} SMS segment(s)
                  </strong>{' '}
                  ({previewData?.segments.maxCharsPerSegment ?? 160} chars/segment)
                </span>
                {previewData?.segments.isUnicode && (
                  <span className="text-amber-700 font-semibold bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                    Unicode Encoding (70 char limit)
                  </span>
                )}
              </div>
            </div>

            {/* Live SMS Mobile Preview */}
            <div className="p-4 rounded-xl bg-slate-100/80 border border-slate-200">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                  📱 Live Mobile Message Preview
                </span>
                <select
                  value={previewContactId}
                  onChange={e => setPreviewContactId(e.target.value ? Number(e.target.value) : '')}
                  className="text-xs bg-white border border-slate-300 rounded px-2 py-1 max-w-[200px]"
                >
                  <option value="">Sample (Jane Smith)</option>
                  {contacts.slice(0, 25).map(c => (
                    <option key={c.id} value={c.id}>
                      {c.firstName} {c.lastName || ''} ({c.company || 'No company'})
                    </option>
                  ))}
                </select>
              </div>

              {/* Chat Bubble Rendering */}
              <div className="bg-emerald-600 text-white rounded-2xl rounded-tr-sm p-3.5 text-xs shadow-sm max-w-[85%] ml-auto whitespace-pre-wrap leading-relaxed">
                {previewData?.personalized || message || 'Your personalized SMS text will appear here.'}
              </div>
              <div className="text-right text-[10px] text-slate-500 mt-1 mr-1">
                Delivered via your mobile number
              </div>
            </div>

            {/* Confirmation & Consent */}
            <div className="space-y-3 pt-2">
              <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={e => setConsent(e.target.checked)}
                  className="rounded mt-0.5"
                />
                <span>
                  I confirm that all selected recipients have given consent to receive SMS communications, and acknowledge messages will be dispatched via my phone SIM card.
                </span>
              </label>

              <button
                type="submit"
                disabled={busy || !selected.length || !message.trim() || !consent}
                className="action primary text-sm w-full py-2.5 flex items-center justify-center gap-2"
              >
                {busy ? (
                  <>
                    <span className="w-2.5 h-2.5 rounded-full bg-white animate-ping"></span>
                    <span>Broadcasting messages through phone…</span>
                  </>
                ) : (
                  <span>
                    🚀 Launch SMS Broadcast ({selected.length} Recipient{selected.length === 1 ? '' : 's'})
                  </span>
                )}
              </button>
            </div>
          </form>
        </section>
      </div>

      {/* Delivery Audit History */}
      <section className="panel">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900 mb-0">SMS Delivery Logs</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              History of all messages sent or simulated through the personal phone gateway.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              api<SmsDelivery[]>('/sms/history').then(setHistory);
            }}
            className="action text-xs"
          >
            Refresh Logs
          </button>
        </div>

        {history.length > 0 && (
          <div className="mb-4 flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full bg-slate-100 px-3 py-1.5 font-semibold text-slate-700">
              {history.length} total dispatches
            </span>
            <span className="rounded-full bg-emerald-50 px-3 py-1.5 font-semibold text-emerald-700">
              {history.filter(row => row.status === 'sent').length} sent via phone
            </span>
            <span className="rounded-full bg-amber-50 px-3 py-1.5 font-semibold text-amber-700">
              {history.filter(row => row.status === 'simulated').length} simulated
            </span>
            <span className="rounded-full bg-rose-50 px-3 py-1.5 font-semibold text-rose-700">
              {history.filter(row => row.status === 'failed').length} failed
            </span>
          </div>
        )}

        {history.length ? (
          <div className="table-scroll max-h-[380px] overflow-y-auto">
            <table>
              <thead>
                <tr>
                  <th>Recipient</th>
                  <th>Contact Name</th>
                  <th>Company</th>
                  <th>Message Snippet</th>
                  <th>Status</th>
                  <th>Date & Time</th>
                </tr>
              </thead>
              <tbody>
                {history.map(row => (
                  <tr key={row.id}>
                    <td className="font-mono text-xs font-semibold">{row.recipient}</td>
                    <td>{row.contactName || '-'}</td>
                    <td>{row.company || '-'}</td>
                    <td className="max-w-[280px] truncate text-xs" title={row.message}>
                      {row.message}
                    </td>
                    <td>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          row.status === 'sent'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : row.status === 'simulated'
                            ? 'bg-amber-50 text-amber-700 border border-amber-200'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}
                      >
                        {row.status === 'sent'
                          ? '✓ Sent'
                          : row.status === 'simulated'
                          ? '⚙ Simulated'
                          : '✕ Failed'}
                      </span>
                      {row.error && (
                        <span className="block text-[10px] text-rose-600 mt-0.5 truncate max-w-xs" title={row.error}>
                          {row.error}
                        </span>
                      )}
                    </td>
                    <td className="text-xs text-slate-500 whitespace-nowrap">
                      {new Date(row.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-8 text-center text-slate-500 border border-dashed border-slate-200 rounded-xl bg-slate-50 text-xs">
            No SMS messages have been sent yet. Use the composer above to launch your first broadcast or test message.
          </div>
        )}
      </section>
    </main>
  );
}
