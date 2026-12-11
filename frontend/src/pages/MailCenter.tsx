import { useEffect, useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { api, session } from '../api';
import WorkspaceLayout from '../components/WorkspaceLayout';

type Contact = {
  id: number;
  email: string;
  firstName: string;
  lastName?: string;
  company?: string;
  position?: string;
  isSubscribed: boolean;
  sourceType?: 'individual' | 'event';
  eventName?: string;
};
type Template = { id: number; subject: string; content: string };
type PersonalizedTemplate = { subject: string; content: string };
type Delivery = { id: number; recipient: string; subject: string; status: string; detail: string; createdAt: string };
type Status = {
  provider: string;
  ready: boolean;
  gmail?: { configured: boolean; connected: boolean };
  configured: boolean;
  sender: string;
  domainVerified: boolean;
  maxRecipients: number;
  verifiedDomain?: string;
  verificationDetail?: string;
  inbox: {
    enabled: boolean;
    configured: boolean;
    mailbox: string;
    replyText: string;
    lastCheck: string | null;
    lastError: string;
  };
};

function renderMarkdownBold(html: string): string {
  return html.replace(/\*\*([^*\r\n][\s\S]*?[^*\r\n])\*\*/g, '<strong>$1</strong>');
}

export default function MailCenter() {
  const [status, setStatus] = useState<Status | null>(null);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [, setHistory] = useState<Delivery[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [templateId, setTemplateId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [consent, setConsent] = useState(false);
  const [preview, setPreview] = useState<PersonalizedTemplate | null>(null);
  const [previewContactId, setPreviewContactId] = useState('');
  const [audienceFilter, setAudienceFilter] = useState('all');
  const [targetSearch, setTargetSearch] = useState('');
  const [batchId, setBatchId] = useState(() => crypto.randomUUID());
  const callback = useRef<Promise<unknown> | null>(null);

  useEffect(() => {
    if (!session.get()) return;
    let active = true;
    if (!callback.current) {
      const query = new URLSearchParams(window.location.search);
      const code = query.get('code');
      const state = query.get('state');
      if (code || query.has('error')) window.history.replaceState({}, '', window.location.pathname);
      callback.current = query.has('error')
        ? Promise.reject(new Error('Gmail connection was cancelled or denied.'))
        : code && state
        ? api('/mail/gmail/complete', 'POST', { code, state })
        : Promise.resolve();
    }
    callback.current
      .catch(err => { if (active) setError(err.message); })
      .then(() => Promise.all([
        api<Status>('/mail/status'),
        api<Contact[]>('/contacts'),
        api<Template[]>('/emails'),
        api<Delivery[]>('/mail/history')
      ]))
      .then(([state, people, emails, logs]) => {
        if (active) {
          setStatus(state);
          setContacts(people.filter(person => person.isSubscribed && person.email));
          setTemplates(emails);
          setHistory(logs);
        }
      })
      .catch(err => { if (active) setError(err.message); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!templateId || !previewContactId) { setPreview(null); return; }
    let active = true;
    api<PersonalizedTemplate>(`/emails/${templateId}/personalize/${previewContactId}`)
      .then(value => { if (active) setPreview(value); })
      .catch(err => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [templateId, previewContactId]);

  if (!session.get()) return <Navigate to="/login" replace />;

  const template = templates.find(item => item.id === Number(templateId));
  const eventGroups = Array.from(new Set(
    contacts
      .filter(contact => contact.sourceType === 'event' && contact.eventName)
      .map(contact => String(contact.eventName)),
  )).sort((a, b) => a.localeCompare(b));
  const individualCount = contacts.filter(contact => contact.sourceType !== 'event').length;
  const groupContacts = audienceFilter === 'all'
    ? contacts
    : audienceFilter === 'individual'
      ? contacts.filter(contact => contact.sourceType !== 'event')
      : contacts.filter(contact => contact.sourceType === 'event' && contact.eventName === audienceFilter.slice(6));
  const normalizedTargetSearch = targetSearch.trim().toLowerCase();
  const visibleContacts = normalizedTargetSearch
    ? groupContacts.filter(contact =>
        [contact.firstName, contact.lastName, contact.email, contact.company, contact.eventName]
          .some(val => String(val ?? '').toLowerCase().includes(normalizedTargetSearch)),
      )
    : groupContacts;

  async function send() {
    if (!template || !window.confirm(`Launch broadcast for “${template.subject}” from ${status?.sender} to ${selected.length} selected recipients? Each email is personalized and delivered individually to ensure maximum inbox placement.`)) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await api<{ results: Delivery[]; skipped: number[] }>('/mail/blast', 'POST', { emailId: template.id, contactIds: selected, batchId });
      const accepted = result.results.filter(row => row.status === 'accepted').length;
      setNotice(`Broadcast successfully dispatched: ${accepted} accepted by ${status?.provider}; ${result.results.length - accepted} pending/failed; ${result.skipped.length} skipped.`);
      setHistory(await api<Delivery[]>('/mail/history'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Broadcast failed. Please check delivery records.');
    } finally {
      setBusy(false);
    }
  }

  const toggleSelectAll = () => {
    const visibleIds = visibleContacts.map(contact => contact.id);
    const allVisibleSelected = visibleIds.length > 0 && visibleIds.every(id => selected.includes(id));
    if (allVisibleSelected) {
      setSelected(current => current.filter(id => !visibleIds.includes(id)));
    } else {
      setSelected(current => Array.from(new Set([...current, ...visibleIds])).slice(0, 100));
    }
    setBatchId(crypto.randomUUID());
  };

  return (
    <WorkspaceLayout
      title="Email Campaign Broadcast"
      description="Dispatch personalized email campaigns to verified audience segments with optimized inbox deliverability."
      headerActions={
        <div className="hidden sm:flex items-center gap-2 bg-slate-100 px-3.5 py-1.5 rounded-full border border-slate-200 text-xs">
          <span className="w-2 h-2 rounded-full bg-emerald-500 shadow-sm animate-pulse"></span>
          <span className="text-slate-700 font-semibold">Gateway: {status ? status.provider : 'Connecting…'}</span>
        </div>
      }
    >

      {error && <p role="alert" className="notice error">{error}</p>}
      {notice && <p role="status" className="notice">{notice}</p>}

      {/* Campaign Broadcast Studio */}
      <section className="panel">
        <div className="flex items-center gap-2.5 mb-2">
          <span className="w-2.5 h-2.5 rounded-full bg-indigo-600 shadow-sm"></span>
          <h2 className="mb-0 text-xl font-bold text-slate-900">Broadcast Campaign</h2>
        </div>
        <p className="muted text-sm mb-6">
          Select an approved template and choose your audience segment. Each subscriber receives a personalized copy with dynamic tags evaluated per recipient.
        </p>

        <fieldset disabled={busy} className="space-y-6">
          {/* Step 1: Template Selection */}
          <div>
            <label className="block text-sm font-bold text-slate-800 mb-2">
              1. Choose Email Template
            </label>
            <select 
              className="fields select" 
              value={templateId} 
              onChange={e => { setTemplateId(e.target.value); setBatchId(crypto.randomUUID()); }}
            >
              <option value="">-- Select an email template --</option>
              {templates.map(item => (
                <option key={item.id} value={item.id}>
                  {item.subject} (ID: #{item.id})
                </option>
              ))}
            </select>
          </div>

          {/* Template Preview Card */}
          {template && (
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-200 text-xs">
                <span className="text-indigo-700 font-bold">Template Preview: {template.subject}</span>
                <span className="text-slate-500 font-medium">Ready to Send</span>
              </div>
              <div className="email-preview text-sm max-h-52 overflow-y-auto leading-relaxed" dangerouslySetInnerHTML={{ __html: renderMarkdownBold(template.content) }} />
              <p className="muted text-xs mt-3 text-slate-500 font-medium">
                Personalized tags (like {'{{firstName}}'}, {'{{company}}'}) will automatically populate with each recipient’s information upon send.
              </p>
              <label className="block mt-4 text-xs font-bold text-slate-700">
                Preview as a specific recipient
                <select className="fields select mt-2" value={previewContactId} onChange={event => setPreviewContactId(event.target.value)}>
                  <option value="">Choose a contact to verify personalization</option>
                  {contacts.map(contact => <option key={contact.id} value={contact.id}>{contact.firstName} {contact.lastName || ''} — {contact.email}</option>)}
                </select>
              </label>
              {preview && (
                <div className="mt-4 rounded-xl border border-emerald-200 bg-white p-4">
                  <div className="text-xs font-bold text-emerald-700 mb-2">Recipient-specific preview</div>
                  <div className="text-sm font-bold text-slate-900 mb-3">Subject: {preview.subject}</div>
                  <div className="email-preview text-sm" dangerouslySetInnerHTML={{ __html: preview.content }} />
                </div>
              )}
            </div>
          )}

          {/* Step 2: Audience Selection */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-bold text-slate-800">
                2. Select Target Subscribers ({selected.length} chosen)
              </span>
              {visibleContacts.length > 0 && (
                <button 
                  type="button" 
                  onClick={toggleSelectAll} 
                  className="text-xs text-indigo-600 hover:text-indigo-800 font-bold"
                >
                  {visibleContacts.every(contact => selected.includes(contact.id)) ? 'Deselect this group' : 'Select this group (Up to 100)'}
                </button>
              )}
            </div>

            {contacts.length > 0 && (
              <div className="mb-3 flex flex-col sm:flex-row sm:items-end sm:justify-end gap-3">
                <label className="w-full sm:w-64 block text-xs font-semibold text-slate-600">
                  Search subscribers
                  <div className="relative mt-1.5">
                    <svg
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400"
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                      strokeWidth={2}
                      stroke="currentColor"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-4.35-4.35m0 0A7.5 7.5 0 1 0 6.05 6.05a7.5 7.5 0 0 0 10.6 10.6Z" />
                    </svg>
                    <input
                      type="search"
                      className="w-full pl-9 pr-3 py-2 text-xs font-normal text-slate-800 bg-white border border-slate-200 rounded-xl shadow-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                      placeholder="Search by name, email, or company…"
                      value={targetSearch}
                      onChange={event => setTargetSearch(event.target.value)}
                    />
                  </div>
                </label>
                <label className="w-full sm:w-56 block text-xs font-semibold text-slate-600">
                  Audience group
                  <select
                    className="mt-1.5 w-full px-3 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                    value={audienceFilter}
                    onChange={event => setAudienceFilter(event.target.value)}
                  >
                    <option value="all">All subscribers ({contacts.length})</option>
                    <option value="individual">Individuals ({individualCount})</option>
                    <optgroup label="Events">
                      {eventGroups.map(eventName => (
                        <option key={eventName} value={`event:${eventName}`}>
                          {eventName} ({contacts.filter(contact => contact.sourceType === 'event' && contact.eventName === eventName).length})
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </label>
              </div>
            )}

            <div className="max-h-60 overflow-y-auto border border-slate-200 rounded-2xl p-3 bg-white divide-y divide-slate-100 shadow-sm">
              {visibleContacts.length ? (
                visibleContacts.map(contact => (
                  <label 
                    className="flex items-center gap-3 py-2.5 px-3 hover:bg-slate-50 rounded-xl cursor-pointer transition-colors" 
                    key={contact.id}
                  >
                    <input 
                      type="checkbox" 
                      className="accent-indigo-600 w-4 h-4 rounded cursor-pointer" 
                      checked={selected.includes(contact.id)} 
                      onChange={e => {
                        setSelected(current => e.target.checked ? [...current, contact.id] : current.filter(id => id !== contact.id));
                        setBatchId(crypto.randomUUID());
                      }} 
                    />
                    <div className="text-xs text-slate-700">
                      <strong className="text-slate-900 font-semibold">{contact.firstName}</strong>{' '}
                      <span className="text-slate-500">&lt;{contact.email}&gt;</span>
                      <span className="ml-2 text-slate-400">· {contact.sourceType === 'event' ? contact.eventName : 'Individual'}</span>
                    </div>
                  </label>
                ))
              ) : (
                <p className="text-xs text-slate-500 p-6 text-center">
                  {contacts.length
                    ? 'No subscribed contacts are available in this audience group.'
                    : 'No subscribed contacts found. Please import contacts in the Contacts tab first.'}
                </p>
              )}
            </div>
          </div>

          {/* Step 3: Consent Checkbox */}
          <label className="flex items-start gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-200 cursor-pointer select-none shadow-sm">
            <input 
              type="checkbox" 
              className="mt-1 accent-indigo-600 w-4 h-4 rounded cursor-pointer" 
              checked={consent} 
              onChange={e => setConsent(e.target.checked)} 
            />
            <span className="text-xs text-slate-700 leading-relaxed font-normal">
              <strong className="text-slate-900 font-bold">Marketing Compliance Confirmation:</strong> I confirm that these recipients have opted in to receive marketing communications and that this campaign includes an appropriate unsubscribe option.
            </span>
          </label>

          {/* Submit Button */}
          <div className="pt-2">
            <button 
              className="action primary text-sm py-3 px-8 shadow-md shadow-indigo-500/25" 
              disabled={!status?.ready || !template || !selected.length || selected.length > 100 || !consent || busy} 
              onClick={send}
            >
              {busy ? 'Dispatching campaign broadcast…' : `✦ Broadcast Campaign to ${selected.length} Subscribers`}
            </button>
          </div>
        </fieldset>
      </section>
    </WorkspaceLayout>
  );
}
