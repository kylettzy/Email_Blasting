import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, ClipboardEvent, FormEvent } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { api, session } from '../api';
import ContactImport from '../components/ContactImport';
import WorkspaceLayout from '../components/WorkspaceLayout';

type Row = { id: number; [key: string]: string | number | boolean };
type Field = {
  key: string;
  label: string;
  type?: string;
  required?: boolean;
  options?: { value: string; label: string }[];
};

const sections: Record<string, { title: string; subtitle: string; description: string; fields: Field[] }> = {
  contacts: {
    title: 'Contacts & Audience',
    subtitle: 'Audience Directory',
    description: 'Build, segment, and manage your subscriber list for marketing campaigns.',
    fields: [
      { key: 'email', label: 'Email address (optional)', type: 'email' },
      { key: 'phone', label: 'Mobile phone (for SMS)' },
      { key: 'firstName', label: 'First name', required: true },
      { key: 'lastName', label: 'Last name', required: true },
      { key: 'company', label: 'Company', required: true },
      { key: 'position', label: 'Position (optional)' },
      {
        key: 'sourceType',
        label: 'Audience source',
        type: 'select',
        required: true,
        options: [
          { value: 'individual', label: 'Individual' },
          { value: 'event', label: 'Event' },
        ],
      },
      { key: 'eventName', label: 'Event name (required when source is Event)' },
      { key: 'tags', label: 'Tags (comma separated, e.g. VIP, Q3-Lead)' },
    ],
  },
  campaigns: {
    title: 'Marketing Campaigns',
    subtitle: 'Campaign Planner',
    description: 'Plan and coordinate your campaign initiatives. Use Campaign Broadcast to send to your audience.',
    fields: [
      { key: 'name', label: 'Campaign name', required: true },
      { key: 'description', label: 'Campaign goal or notes', type: 'textarea' },
    ],
  },
  emails: {
    title: 'Email Templates',
    subtitle: 'Template Library',
    description: 'Design beautiful, reusable email templates. Personalize content with {{firstName}}, {{lastName}}, or {{company}} tags.',
    fields: [
      { key: 'subject', label: 'Subject line', required: true },
      { key: 'content', label: 'Email content', type: 'textarea', required: true },
      { key: 'fromName', label: 'Sender name' },
      { key: 'fromEmail', label: 'Sender email', type: 'email' },
    ],
  },
  automations: {
    title: 'Automations',
    subtitle: 'Automated Sequences',
    description: 'Plan automated sequences and workflow triggers to engage subscribers automatically.',
    fields: [
      { key: 'name', label: 'Automation name', required: true },
      { key: 'description', label: 'Trigger conditions & sequence flow', type: 'textarea' },
    ],
  },
};

const allowedRichTags = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'BR', 'P', 'DIV', 'UL', 'OL', 'LI', 'A', 'IMG']);

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function renderMarkdownBold(html: string): string {
  return html.replace(/\*\*([^*\r\n][\s\S]*?[^*\r\n])\*\*/g, '<strong>$1</strong>');
}

function sanitizeRichHtml(html: string): string {
  const doc = new DOMParser().parseFromString(renderMarkdownBold(html), 'text/html');
  function clean(node: Node): Node {
    if (node.nodeType === Node.TEXT_NODE) return document.createTextNode(node.textContent || '');
    if (!(node instanceof HTMLElement)) return document.createTextNode('');
    const tag = node.tagName;
    const fontWeight = node.style.fontWeight;
    const isStyledBold = tag === 'SPAN' && (fontWeight === 'bold' || Number(fontWeight) >= 600);
    const replacement = document.createElement(isStyledBold ? 'strong' : allowedRichTags.has(tag) ? tag.toLowerCase() : 'span');
    if (tag === 'A') {
      const href = node.getAttribute('href');
      if (href?.startsWith('http://') || href?.startsWith('https://') || href?.startsWith('mailto:')) replacement.setAttribute('href', href);
    }
    if (tag === 'IMG') {
      const src = node.getAttribute('src') || '';
      if (/^(data:image\/[a-zA-Z0-9+.-]+;base64,|https?:\/\/|\/|blob:)/i.test(src)) {
        replacement.setAttribute('src', src);
      }
      replacement.setAttribute('alt', node.getAttribute('alt') || 'Campaign image');
      const style = node.getAttribute('style');
      if (style) replacement.setAttribute('style', style);
    }
    node.childNodes.forEach(child => replacement.appendChild(clean(child)));
    return replacement.tagName === 'SPAN' ? document.createTextNode(replacement.textContent || '') : replacement;
  }
  const fragment = document.createElement('div');
  doc.body.childNodes.forEach(child => fragment.appendChild(clean(child)));
  return fragment.innerHTML;
}

async function optimizeImageFile(file: File): Promise<string> {
  if (file.size <= 150_000 || file.type === 'image/svg+xml' || file.type === 'image/gif') {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        const maxDim = 1000;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => resolve(String(reader.result));
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function RichTextField({ name, required, initialValue }: { name: string; required?: boolean; initialValue: string }) {
  const editor = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const pdfFile = useRef<HTMLInputElement>(null);
  const savedRange = useRef<Range | null>(null);
  const [inserting, setInserting] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  function sync() {
    if (!input.current || !editor.current) return;
    if (editor.current.innerHTML.includes('**')) editor.current.innerHTML = sanitizeRichHtml(editor.current.innerHTML);
    input.current.value = editor.current.innerHTML;
  }

  function saveSelection() {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && editor.current?.contains(sel.anchorNode)) {
      savedRange.current = sel.getRangeAt(0).cloneRange();
    }
  }

  function insertNodeAtCursor(node: Node) {
    if (!editor.current) return;
    editor.current.focus();

    const sel = window.getSelection();
    let range: Range | null = null;
    if (sel && sel.rangeCount > 0) {
      const r = sel.getRangeAt(0);
      if (editor.current.contains(r.commonAncestorContainer)) {
        range = r;
      }
    }
    if (!range && savedRange.current && editor.current.contains(savedRange.current.commonAncestorContainer)) {
      range = savedRange.current;
    }

    if (range) {
      range.deleteContents();
      range.insertNode(node);
      range.setStartAfter(node);
      range.setEndAfter(node);
      sel?.removeAllRanges();
      sel?.addRange(range);
    } else {
      editor.current.appendChild(node);
    }

    // Add empty paragraph after so user can easily continue typing
    const p = document.createElement('p');
    p.innerHTML = '<br>';
    node.parentNode?.insertBefore(p, node.nextSibling);

    sync();
  }

  function insertImg(src: string, alt: string) {
    const img = document.createElement('img');
    img.src = src;
    img.alt = alt || 'Campaign image';
    img.style.maxWidth = '100%';
    img.style.height = 'auto';
    img.style.borderRadius = '10px';
    img.style.display = 'block';
    img.style.margin = '12px 0';
    img.style.border = '1px solid #e2e8f0';
    insertNodeAtCursor(img);
  }

  function insertPdf(selected: File) {
    if (selected.size > 60 * 1024 * 1024) {
      window.alert('PDF file must be 60 MB or smaller to embed in an email template.');
      return;
    }
    setInserting(true);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (dataUrl) {
        const link = document.createElement('a');
        link.href = dataUrl;
        link.download = selected.name;
        link.textContent = `📄 ${selected.name} (${Math.max(1, Math.round(selected.size / 1024))} KB)`;
        link.style.display = 'inline-block';
        link.style.padding = '8px 12px';
        link.style.margin = '8px 0';
        link.style.borderRadius = '8px';
        link.style.backgroundColor = '#f1f5f9';
        link.style.border = '1px solid #cbd5e1';
        link.style.color = '#1e293b';
        link.style.fontWeight = '600';
        link.style.textDecoration = 'none';
        insertNodeAtCursor(link);
      }
      setInserting(false);
    };
    reader.onerror = () => setInserting(false);
    reader.readAsDataURL(selected);
  }

  function handlePdfSelected(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0];
    if (!selected) return;
    insertPdf(selected);
    event.target.value = '';
  }

  async function handleDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragOver(false);
    const droppedFiles = Array.from(event.dataTransfer?.files || []);
    if (!droppedFiles.length) return;
    for (const dropped of droppedFiles) {
      if (dropped.type === 'application/pdf' || dropped.name.toLowerCase().endsWith('.pdf')) {
        insertPdf(dropped);
      } else if (dropped.type.startsWith('image/')) {
        setInserting(true);
        try {
          const optimized = await optimizeImageFile(dropped);
          insertImg(optimized, dropped.name);
        } finally {
          setInserting(false);
        }
      }
    }
  }

  function paste(event: ClipboardEvent<HTMLDivElement>) {
    event.preventDefault();
    const files = Array.from(event.clipboardData?.files || []);
    const pdfs = files.filter(f => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'));
    if (pdfs.length > 0) {
      pdfs.forEach(insertPdf);
      return;
    }
    const html = event.clipboardData.getData('text/html');
    const text = event.clipboardData.getData('text/plain');
    document.execCommand('insertHTML', false, html ? sanitizeRichHtml(html) : escapeHtml(text).replace(/\n/g, '<br>'));
    sync();
  }

  function applyFormat(command: string) {
    editor.current?.focus();
    document.execCommand(command);
    sync();
  }

  function insertVariable(tag: string) {
    const el = editor.current;
    if (!el) return;
    el.focus();
    const sel = window.getSelection();
    if (savedRange.current && sel) {
      sel.removeAllRanges();
      sel.addRange(savedRange.current);
    }
    document.execCommand('insertText', false, tag);
    saveSelection();
    sync();
  }

  async function handleFileSelected(event: ChangeEvent<HTMLInputElement>) {
    const imageFile = event.target.files?.[0];
    event.target.value = '';
    if (!imageFile) return;

    if (!imageFile.type.startsWith('image/')) {
      alert('Please select an image file (PNG, JPG, WebP, GIF).');
      return;
    }

    setInserting(true);
    try {
      const optimizedSrc = await optimizeImageFile(imageFile);
      insertImg(optimizedSrc, imageFile.name);
    } catch {
      alert('Unable to load image. Please try another image.');
    } finally {
      setInserting(false);
    }
  }

  function promptImageUrl() {
    saveSelection();
    const url = window.prompt('Enter image web URL (e.g. https://example.com/image.jpg):');
    if (url && (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('/'))) {
      insertImg(url, 'Campaign image');
    }
  }

  return (
    <div className="rich-field">
      <div className="rich-toolbar flex flex-wrap items-center gap-1.5" aria-label="Formatting tools">
        <button type="button" className="whitespace-nowrap" onClick={() => applyFormat('bold')} title="Bold text">
          <strong>B</strong>
        </button>
        <button type="button" className="whitespace-nowrap" onClick={() => applyFormat('italic')} title="Italic text">
          <em>I</em>
        </button>
        <button type="button" className="whitespace-nowrap" onClick={() => applyFormat('underline')} title="Underline text">
          <u>U</u>
        </button>
        <button type="button" className="whitespace-nowrap" onClick={() => applyFormat('insertUnorderedList')} title="Bulleted list">
          • List
        </button>
        <button type="button" className="whitespace-nowrap" onClick={() => applyFormat('insertOrderedList')} title="Numbered list">
          1. List
        </button>
        <button
          type="button"
          className="whitespace-nowrap"
          disabled={inserting}
          onClick={() => {
            saveSelection();
            file.current?.click();
          }}
          title="Upload image from computer"
        >
          {inserting ? '⏳ Optimizing…' : '📷 Upload Image'}
        </button>
        <button
          type="button"
          className="whitespace-nowrap"
          onClick={promptImageUrl}
          title="Insert image from web URL"
        >
          🔗 Image URL
        </button>
        <button
          type="button"
          className="whitespace-nowrap"
          disabled={inserting}
          onMouseDown={e => {
            e.preventDefault();
            saveSelection();
          }}
          onClick={() => pdfFile.current?.click()}
          title="Attach PDF file"
        >
          📄 Add PDF
        </button>
        <span className="text-xs text-slate-500 ml-auto flex items-center pr-2 font-medium whitespace-nowrap">
          Supports formatting, lists & pictures
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 px-3 py-2 border-b border-slate-200 bg-slate-50/70" aria-label="Insert personalization tags">
        <span className="text-xs font-semibold text-slate-500 mr-1">Insert field:</span>
        {[
          { label: 'First Name', tag: '{{firstName}}' },
          { label: 'Last Name', tag: '{{lastName}}' },
          { label: 'Company', tag: '{{company}}' },
          { label: 'Email', tag: '{{email}}' },
          { label: 'Position', tag: '{{position}}' },
        ].map(item => (
          <button
            key={item.tag}
            type="button"
            onMouseDown={e => {
              e.preventDefault();
              saveSelection();
            }}
            onClick={() => insertVariable(item.tag)}
            className="px-2 py-1 text-xs font-semibold rounded-md bg-white border border-slate-200 text-indigo-700 hover:bg-indigo-50 hover:border-indigo-300 transition-colors"
            title={`Insert ${item.tag}`}
          >
            + {item.label}
          </button>
        ))}
      </div>
      <div
        className={`rich-editor${dragOver ? ' ring-2 ring-indigo-500 bg-indigo-50/40' : ''}`}
        ref={editor}
        contentEditable
        suppressContentEditableWarning
        onInput={sync}
        onDragOver={e => {
          e.preventDefault();
          if (!dragOver) setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onKeyDown={e => {
          if (e.key === 'Tab') {
            e.preventDefault();
            document.execCommand(e.shiftKey ? 'outdent' : 'indent');
            sync();
          }
        }}
        onPaste={paste}
        onBlur={sync}
        onKeyUp={saveSelection}
        onMouseUp={saveSelection}
        dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(initialValue) }}
      />
      <input
        ref={file}
        type="file"
        accept="image/png,image/jpeg,image/jpg,image/webp,image/gif"
        className="sr-only"
        onChange={handleFileSelected}
      />
      <input
        ref={pdfFile}
        type="file"
        accept="application/pdf,.pdf"
        className="sr-only"
        onChange={handlePdfSelected}
      />
      <input
        ref={input}
        name={name}
        required={required}
        type="hidden"
        defaultValue={sanitizeRichHtml(initialValue)}
      />
    </div>
  );
}

function htmlSummary(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('img').forEach(img => img.replaceWith(document.createTextNode('[Picture]')));
  return doc.body.textContent?.replace(/\s+/g, ' ').trim() || 'Picture only';
}

function RecordCell({ row, field, section }: { row: Row; field: Field; section: string }) {
  const value = String(row[field.key] || '');
  if (!value) return <span className="text-slate-500">-</span>;
  if (section === 'emails' && field.key === 'content') {
    return <div className="email-list-preview">
      <div dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(value) }} />
      <span className="muted text-xs">{htmlSummary(value).slice(0, 120)}</span>
    </div>;
  }
  return <>{value}</>;
}

export default function Workspace() {
  const { section = 'contacts' } = useParams();
  return <WorkspaceSection key={section} section={section} />;
}

function WorkspaceSection({ section }: { section: string }) {
  const config = sections[section];
  const [rows, setRows] = useState<Row[]>([]);
  const [editing, setEditing] = useState<Row | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [formKey, setFormKey] = useState(0);
  const [audienceFilter, setAudienceFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [contactSource, setContactSource] = useState<'individual' | 'event'>('individual');
  const [showImportModal, setShowImportModal] = useState(false);
  const [showFormModal, setShowFormModal] = useState(false);

  useEffect(() => {
    if (!session.get() || !config) return;
    let cancelled = false;
    const fetchRows = (isInitial = false) => {
      if (isInitial) setLoading(true);
      api<Row[]>(`/${section}`)
        .then((items) => { if (!cancelled) setRows(items); })
        .catch(err => { if (!cancelled && isInitial) setError(err.message); })
        .finally(() => { if (!cancelled && isInitial) setLoading(false); });
    };
    fetchRows(true);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchRows(false);
      }
    }, 15000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [section, config]);

  if (!session.get()) return <Navigate to="/login" replace />;
  if (!config) return <Navigate to="/app/contacts" replace />;

  const individualCount = rows.filter(row => String(row.sourceType || 'individual') !== 'event').length;
  const eventGroups = Array.from(new Set(
    rows
      .filter(row => row.sourceType === 'event' && row.eventName)
      .map(row => String(row.eventName)),
  )).sort((a, b) => a.localeCompare(b));
  const filteredByAudience = section !== 'contacts' || audienceFilter === 'all'
    ? rows
    : audienceFilter === 'individual'
      ? rows.filter(row => String(row.sourceType || 'individual') !== 'event')
      : rows.filter(row => row.sourceType === 'event' && row.eventName === audienceFilter.slice(6));
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visibleRows = (section === 'contacts' || section === 'emails') && normalizedQuery
    ? filteredByAudience.filter(row =>
        Object.values(row).some(val => String(val ?? '').toLowerCase().includes(normalizedQuery)),
      )
    : filteredByAudience;
  const tableFields = section === 'contacts'
    ? config.fields.filter(field => ['firstName', 'lastName', 'company', 'position', 'email', 'phone'].includes(field.key))
    : config.fields.slice(0, 3);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    const body = Object.fromEntries(new FormData(event.currentTarget));
    try {
      const saved = await api<Row>(`/${section}${editing ? `/${editing.id}` : ''}`, editing ? 'PUT' : 'POST', body);
      setRows(current => editing ? current.map(row => row.id === saved.id ? saved : row) : [...current, saved]);
      setEditing(null); setContactSource('individual'); setFormKey(key => key + 1); setShowFormModal(false); setNotice('Saved successfully.');
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to save'); }
    finally { setBusy(false); }
  }

  async function remove(row: Row) {
    if (!window.confirm(`Delete ${row.email || row.name || row.subject}?`)) return;
    setBusy(true); setError(''); setNotice('');
    try { 
      await api(`/${section}/${row.id}`, 'DELETE'); 
      setRows(current => current.filter(item => item.id !== row.id)); 
      if (editing?.id === row.id) setEditing(null); 
      setNotice('Deleted successfully.'); 
    }
    catch (err) { setError(err instanceof Error ? err.message : 'Unable to delete'); }
    finally { setBusy(false); }
  }

  return (
    <WorkspaceLayout title={config.title} description={config.description}>

      {error && <p role="alert" className="notice error">{error}</p>}
      {notice && <p role="status" className="notice">{notice}</p>}

      {/* Records Table Panel */}
      <section className="panel">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900 mb-0 flex items-center gap-2">
              <span>{config.subtitle}</span>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                {visibleRows.length} {visibleRows.length === 1 ? 'record' : 'records'}
              </span>
            </h2>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {section === 'contacts' && (
              <button
                type="button"
                className="action text-xs"
                onClick={() => setShowImportModal(true)}
              >
                Import Contacts
              </button>
            )}
            <button
              type="button"
              className="action primary text-xs"
              onClick={() => {
                setEditing(null);
                setContactSource('individual');
                setFormKey(k => k + 1);
                setShowFormModal(true);
              }}
            >
              + Add New Record
            </button>
          </div>
        </div>

        {(section === 'contacts' || section === 'emails') && (
          <div className="mb-5 flex flex-col sm:flex-row sm:items-end sm:justify-end gap-3">
            <div className="w-full sm:w-72">
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                Search {section === 'contacts' ? 'contacts' : 'email templates'}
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
                    className="w-full pl-9 pr-3 py-2 text-xs font-normal normal-case tracking-normal text-slate-800 bg-white border border-slate-200 rounded-xl shadow-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                    placeholder={section === 'contacts' ? 'Search by name, email, company, phone…' : 'Search by template name or subject…'}
                    value={searchQuery}
                    onChange={event => setSearchQuery(event.target.value)}
                  />
                </div>
              </label>
            </div>
            {section === 'contacts' && rows.length > 0 && (
              <div className="w-full sm:w-56">
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Audience group
                  <select
                    className="mt-1.5 w-full px-3 py-2 text-xs font-medium normal-case tracking-normal text-slate-800 bg-white border border-slate-200 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                    value={audienceFilter}
                    onChange={event => setAudienceFilter(event.target.value)}
                  >
                    <option value="all">All contacts ({rows.length})</option>
                    <option value="individual">Individuals ({individualCount})</option>
                    <optgroup label="Events">
                      {eventGroups.map(eventName => (
                        <option key={eventName} value={`event:${eventName}`}>
                          {eventName} ({rows.filter(row => row.sourceType === 'event' && row.eventName === eventName).length})
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </label>
              </div>
            )}
          </div>
        )}

        {loading ? (
          <div className="py-12 text-center text-slate-500 text-sm flex items-center justify-center gap-3">
            <span className="w-2.5 h-2.5 rounded-full bg-indigo-600 animate-ping"></span>
            Loading records…
          </div>
        ) : rows.length === 0 ? (
          <div className="py-12 text-center text-slate-500 border border-dashed border-slate-200 rounded-xl bg-slate-50">
            <p className="text-sm text-slate-700 font-semibold mb-1">No records yet</p>
            <p className="text-xs text-slate-500">Add your first record using the form below.</p>
          </div>
        ) : visibleRows.length === 0 ? (
          <div className="py-10 text-center text-slate-500 border border-dashed border-slate-200 rounded-xl bg-slate-50">
            <p className="text-sm font-semibold">No contacts in this audience group</p>
          </div>
        ) : (
          <div className={`table-scroll ${section === 'contacts' ? 'max-h-[520px]' : ''}`}>
            <table>
              <thead>
                <tr>
                  {tableFields.map(field => (
                    <th key={field.key}>{field.label}</th>
                  ))}
                  {section === 'contacts' && <th>Audience</th>}
                  {section === 'contacts' && <th>Event</th>}
                  <th className="text-right pr-6">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map(row => (
                  <tr key={row.id}>
                    {tableFields.map(field => (
                      <td key={field.key}>
                        <RecordCell row={row} field={field} section={section} />
                      </td>
                    ))}
                    {section === 'contacts' && (
                      <>
                        <td>
                          <span className={`inline-flex max-w-48 truncate rounded-full px-2.5 py-1 text-xs font-semibold ${
                            row.sourceType === 'event'
                              ? 'bg-sky-50 text-sky-700 ring-1 ring-sky-200'
                              : 'bg-slate-100 text-slate-600 ring-1 ring-slate-200'
                          }`}>
                            {row.sourceType === 'event' ? 'Event' : 'Individual'}
                          </span>
                        </td>
                        <td className="text-slate-700">
                          {row.sourceType === 'event' ? String(row.eventName || '—') : '—'}
                        </td>
                      </>
                    )}
                    <td className="text-right pr-6 whitespace-nowrap">
                      <button 
                        disabled={busy} 
                        onClick={() => {
                          setEditing(row);
                          setContactSource(row.sourceType === 'event' ? 'event' : 'individual');
                          setNotice('');
                          setShowFormModal(true);
                        }}
                        className="text-indigo-600 hover:text-indigo-800 hover:underline text-xs font-semibold mr-4"
                      >
                        Edit
                      </button>
                      <button 
                        disabled={busy} 
                        onClick={() => remove(row)}
                        className="text-rose-600 hover:text-rose-800 hover:underline text-xs font-semibold"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Import Contacts Floating Modal */}
      {section === 'contacts' && showImportModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
          onClick={() => setShowImportModal(false)}
        >
          <div
            className="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white shadow-2xl border border-slate-200 p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-slate-900">Import Contacts</h2>
              <button
                type="button"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                onClick={() => setShowImportModal(false)}
                aria-label="Close modal"
              >
                ✕
              </button>
            </div>
            <ContactImport
              disabled={busy || loading}
              onImported={async () => {
                setRows(await api<Row[]>('/contacts'));
              }}
            />
          </div>
        </div>
      )}

      {/* Add / Edit Form Floating Modal */}
      {showFormModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
          onClick={() => {
            setShowFormModal(false);
            setEditing(null);
            setContactSource('individual');
          }}
        >
          <section
            className="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto overflow-x-hidden rounded-2xl bg-white shadow-2xl border border-slate-200 p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-slate-900">
                {editing ? 'Edit record' : 'Add new record'}
              </h2>
              <button
                type="button"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                onClick={() => {
                  setShowFormModal(false);
                  setEditing(null);
                  setContactSource('individual');
                }}
                aria-label="Close modal"
              >
                ✕
              </button>
            </div>
        {error && <p role="alert" className="notice error mb-4">{error}</p>}
        <form key={`${section}-${editing?.id || 'new'}-${formKey}`} onSubmit={save}>
          {section === 'emails' && (
            <div className="mb-5 rounded-xl border border-indigo-200 bg-indigo-50 p-4 text-sm text-slate-700">
              <strong className="block text-indigo-800 mb-1">Personalization fields</strong>
              Write the reusable layout once. Insert <code>{'{{firstName}}'}</code>, <code>{'{{lastName}}'}</code>, <code>{'{{company}}'}</code>, <code>{'{{position}}'}</code>, or <code>{'{{email}}'}</code>. The backend creates a separate copy for every selected contact and replaces these fields with that contact’s information.
            </div>
          )}
          <fieldset disabled={busy || loading}>
            <div className="fields">
              {config.fields.filter(field => section !== 'contacts' || field.key !== 'eventName' || contactSource === 'event').map(field => {
                const isRichEmailContent = section === 'emails' && field.key === 'content';
                const Wrapper = isRichEmailContent ? 'div' : 'label';
                return (
                <Wrapper
                  key={field.key}
                  className={section === 'emails' && (field.key === 'subject' || field.key === 'content') ? 'col-span-full' : undefined}
                >
                  <div className="flex items-center justify-between">
                    <span>{field.label}</span>
                    {field.required && (
                      <span className="text-xs text-indigo-600 font-semibold">Required</span>
                    )}
                  </div>
                  {isRichEmailContent ? (
                    <RichTextField name={field.key} required={field.required} initialValue={String(editing?.[field.key] || '')} />
                  ) : field.type === 'textarea' ? (
                    <textarea style={{ resize: 'none' }} className="resize-none" name={field.key} required={field.required} defaultValue={String(editing?.[field.key] || '')} />
                  ) : field.type === 'select' ? (
                    <select
                      name={field.key}
                      required={field.required}
                      value={field.key === 'sourceType' ? contactSource : String(editing?.[field.key] || '')}
                      onChange={event => {
                        if (field.key === 'sourceType') setContactSource(event.target.value as 'individual' | 'event');
                      }}
                    >
                      {field.options?.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
                    </select>
                  ) : (
                    <input name={field.key} type={field.type || 'text'} required={field.required} defaultValue={String(editing?.[field.key] || '')} />
                  )}
                </Wrapper>
                );
              })}
            </div>
            <div className="flex items-center gap-3 pt-2">
              <button className="action primary text-sm" type="submit">
                {busy ? 'Saving…' : editing ? 'Save changes' : 'Add record'}
              </button>
              {editing && (
                <button
                  className="action text-sm"
                  type="button"
                  onClick={() => {
                    setEditing(null);
                    setContactSource('individual');
                    setShowFormModal(false);
                  }}
                >
                  Cancel
                </button>
              )}
            </div>
          </fieldset>
        </form>
      </section>
        </div>
      )}
    </WorkspaceLayout>
  );
}
