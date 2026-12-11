import { useState } from 'react';
import { api } from '../api';

type Report = {
  imported: number;
  duplicates: number;
  rejected: number;
  errors: { row: number; message: string }[];
};

const template = 'First name,Last Name,Company,Position,Email,Event Name\r\nJane,Smith,Example Company,Marketing Manager,jane@example.com,Technology Summit 2026\r\nJohn,Doe,Example Company,,john@example.com,\r\n';

export default function ContactImport({ onImported, disabled }: { onImported: () => Promise<void>; disabled: boolean }) {
  const [file, setFile] = useState<File | null>(null);
  const [subscribed, setSubscribed] = useState(false);
  const [sourceType, setSourceType] = useState<'individual' | 'event' | 'csv'>('csv');
  const [eventName, setEventName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [report, setReport] = useState<Report | null>(null);
  const [confirmMissing, setConfirmMissing] = useState(false);

  async function upload(allowMissingDetails = false) {
    if (!file) return;
    setBusy(true); setError(''); setReport(null); setConfirmMissing(false);
    try {
      if (file.size > 1024 * 1024) throw new Error('Please choose a CSV file under 1 MB.');
      if (sourceType === 'event' && !eventName.trim()) throw new Error('Enter the event name for this audience.');
      const result = await api<Report>('/contacts/import', 'POST', { csv: await file.text(), subscribed, sourceType, eventName: sourceType === 'event' ? eventName.trim() : undefined, allowMissingDetails });
      setReport(result);
      if (!allowMissingDetails && result.errors.some(item => item.message.includes('First name, Last name, and Company are required.'))) {
        setConfirmMissing(true);
      }
      if (result.imported > 0) {
        try { 
          await onImported(); 
        } catch { 
          setError('Import completed, but the contact list could not refresh automatically. Reload the page to view updated contacts.'); 
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Import failed.';
      setError(message);
      if (!allowMissingDetails && message.startsWith('Missing column:')) {
        setConfirmMissing(true);
      }
    }
    finally { setBusy(false); }
  }

  return (
    <section className="panel">
      <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
        <h2 className="mb-0 text-lg font-bold text-slate-900 flex items-center gap-2">
          <span>👥</span>
          <span>Import Contacts from CSV</span>
        </h2>
        <a 
          className="action text-xs text-indigo-600 hover:text-indigo-800 font-semibold" 
          download="contacts-template.csv" 
          href={`data:text/csv;charset=utf-8,${encodeURIComponent(template)}`}
        >
          ⬇ Download CSV Template (.csv)
        </a>
      </div>

      <p className="muted text-sm mb-4 leading-relaxed">
        Required fields: <strong>First name</strong>, <strong>Last Name</strong>, and <strong>Company</strong>. Email, Position, and Event Name are optional. With “Use Event Name from CSV,” blank event names are saved as Individuals.
      </p>

      <fieldset disabled={busy || disabled} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="text-sm font-semibold text-slate-700">
            Import into
            <select className="mt-2" value={sourceType} onChange={event => setSourceType(event.target.value as 'individual' | 'event' | 'csv')}>
              <option value="csv">Use Event Name from CSV</option>
              <option value="individual">Individuals</option>
              <option value="event">One event for the whole file</option>
            </select>
          </label>
          {sourceType === 'event' && (
            <label className="block text-sm font-semibold text-slate-700">
              <span className="block">Event name</span>
              <input
                type="text"
                className="mt-2 block w-full"
                value={eventName}
                onChange={event => setEventName(event.target.value)}
                placeholder="e.g. Supply Chain Summit 2026"
                maxLength={150}
                required
              />
            </label>
          )}
        </div>
        <div className="p-5 border-2 border-dashed border-slate-200 rounded-xl bg-slate-50 hover:border-indigo-300 transition-all">
          <label className="block cursor-pointer">
            <span className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              Choose your contact CSV file
            </span>
            <input 
              className="block w-full text-sm text-slate-700 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border file:border-indigo-200 file:text-xs file:font-bold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 file:cursor-pointer" 
              type="file" 
              accept=".csv,text/csv" 
              onChange={event => { setFile(event.target.files?.[0] || null); setReport(null); setError(''); }} 
            />
          </label>
        </div>

        <label className="flex items-start gap-3 text-sm text-slate-700 cursor-pointer select-none">
          <input 
            type="checkbox" 
            className="mt-1 accent-indigo-600 w-4 h-4 rounded cursor-pointer" 
            checked={subscribed} 
            onChange={event => setSubscribed(event.target.checked)} 
          />
          <span className="font-medium">
            These contacts have agreed to receive marketing emails. Subscribe them to campaigns.
          </span>
        </label>

        <div className="pt-1">
          <button 
            type="button" 
            className="action primary text-sm shadow-sm" 
            disabled={!file || busy || disabled} 
            onClick={() => upload(false)}
          >
            {busy ? 'Importing contacts…' : 'Import Contacts'}
          </button>
        </div>
      </fieldset>

      {error && <p role="alert" className="notice error mt-4 text-sm">{error}</p>}

      {confirmMissing && (
        <div className="notice mt-4 text-sm border border-amber-300 bg-amber-50 text-amber-900 rounded-lg p-3" role="alert">
          <p className="font-semibold mb-2">
            Some contacts or columns have missing details (First name, Last name, or Company). Do you still want to continue importing them?
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="action primary text-xs"
              disabled={busy}
              onClick={() => upload(true)}
            >
              Yes, Continue Import
            </button>
            <button
              type="button"
              className="action text-xs"
              disabled={busy}
              onClick={() => setConfirmMissing(false)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {report && (
        <div className="notice mt-4 text-sm" role="status">
          <div className="flex items-center gap-3 font-semibold mb-1">
            <span className="text-emerald-700">✓ {report.imported} imported</span>
            <span className="text-slate-400">·</span>
            <span className="text-slate-700">{report.duplicates} duplicates skipped</span>
            {report.rejected > 0 && (
              <>
                <span className="text-slate-400">·</span>
                <span className="text-rose-700 font-bold">{report.rejected} invalid rows</span>
              </>
            )}
          </div>
          {report.errors.length > 0 && (
            <details className="mt-3 text-xs">
              <summary className="cursor-pointer text-indigo-700 hover:underline font-semibold">
                View invalid row details ({report.errors.length})
              </summary>
              <ul className="mt-2 space-y-1 text-rose-700 max-h-32 overflow-y-auto">
                {report.errors.map(item => (
                  <li key={item.row}>Row {item.row}: {item.message}</li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
    </section>
  );
}
