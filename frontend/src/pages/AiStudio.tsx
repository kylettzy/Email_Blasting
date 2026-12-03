import { useEffect, useRef, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { api, apiBlob, session } from '../api';
import DesktopDownload from '../components/DesktopDownload';

type Job = { id: string; prompt: string; kind: 'image' | 'video'; status: string };
type Message = { role: 'user' | 'model'; text: string; job?: Job };
type Status = { chatConfigured: boolean; mediaConfigured: boolean; chatProvider?: string; chatModel: string; imageModel?: string; videoModel?: string };

function Media({ job }: { job: Job }) {
  const [activeJob, setActiveJob] = useState(job);
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    let objectUrl = '';
    let polls = 0;

    async function check() {
      try {
        const state = await api<{ ready: boolean; error?: string }>(`/ai/jobs/${activeJob.id}`);
        if (!alive) return;
        if (state.error) throw new Error(state.error);
        if (state.ready) {
          const blob = await apiBlob(`/ai/jobs/${activeJob.id}/file`);
          if (!alive) return;
          objectUrl = URL.createObjectURL(blob);
          setUrl(objectUrl);
        } else if (++polls < 180) {
          timer = setTimeout(check, 10000);
        } else {
          throw new Error('Creative generation timed out. Please check again in a moment.');
        }
      } catch (err) {
        if (alive) setError(err instanceof Error ? err.message : 'Could not load generated creative asset.');
      }
    }

    void check();
    return () => {
      alive = false;
      clearTimeout(timer);
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [activeJob.id, attempt]);

  async function retryGeneration() {
    setError(''); setUrl('');
    try { setActiveJob(await api<Job>(`/ai/jobs/${activeJob.id}/retry`, 'POST')); setAttempt(v => v + 1); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not retry generation.'); }
  }

  return (
    <div className="ai-media">
      {url ? (
        <div className="space-y-3">
          <div className="relative group rounded-2xl overflow-hidden border border-slate-200 shadow-lg">
            {job.kind === 'image' ? (
              <img src={url} alt={job.prompt} className="w-full object-cover max-h-[500px]" />
            ) : (
              <video src={url} controls className="w-full max-h-[500px]" />
            )}
            <div className="absolute top-3 right-3 bg-slate-900/80 backdrop-blur-md px-3 py-1 rounded-full text-xs text-white border border-white/20 font-medium">
              ✦ {job.kind === 'image' ? 'AI 4K Visual' : 'AI Video Clip'}
            </div>
          </div>
          <a
            className="action primary text-xs py-2 px-5 inline-flex items-center gap-2"
            href={url}
            download={`marketing-asset-${activeJob.id}.${activeJob.kind === 'image' ? 'jpg' : 'mp4'}`}
          >
            <span>⬇ Download High-Res {job.kind === 'image' ? 'Image' : 'Video'}</span>
          </a>
        </div>
      ) : error ? (
        <div className="space-y-2">
          <p role="alert" className="notice error text-xs">{error}</p>
          <button className="action text-xs" onClick={() => void retryGeneration()}>
            ↻ Retry Generation
          </button>
        </div>
      ) : (
        <div className="p-5 rounded-2xl bg-indigo-50/60 border border-indigo-200 flex items-center gap-3">
          <div className="w-4 h-4 rounded-full border-2 border-indigo-600 border-t-transparent animate-spin"></div>
          <div>
            <p className="text-xs font-bold text-indigo-900">
              Generating your {job.kind === 'image' ? 'marketing image' : 'marketing video'}…
            </p>
            <p className="text-[11px] text-slate-600 mt-0.5">
              Diffusion models are crafting your creative asset. This will automatically appear in your campaign library.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AiStudio() {
  const [status, setStatus] = useState<Status | null>(null);
  const [prompt, setPrompt] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const end = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handlePromptChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setPrompt(e.target.value);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 180)}px`;
    }
  };

  useEffect(() => {
    if (!session.get()) return;
    let alive = true;
    Promise.all([api<Status>('/ai/status'), api<Job[]>('/ai/jobs')])
      .then(([state, items]) => {
        if (alive) {
          setStatus(state);
          setJobs(items);
        }
      })
      .catch(err => { if (alive) setError(err.message); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, busy]);

  if (!session.get()) return <Navigate to="/login" replace />;

  async function send() {
    if (!prompt.trim() || pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    const history: Message[] = [...messages, { role: 'user', text: prompt.trim() }];
    setMessages(history);
    setPrompt('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }

    try {
      const result = await api<{ text: string; job?: Job }>('/ai/chat', 'POST', {
        messages: history.slice(-19).map(({ role, text }) => ({ role, text }))
      });
      const text = result.job
        ? `Generating your ${result.job.kind}: “${result.job.prompt}”`
        : result.text;
      setMessages([...history, { role: 'model', text, job: result.job }]);
      if (result.job) setJobs(items => [result.job!, ...items].slice(0, 30));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Generation failed. Please try again.');
      setMessages(messages);
      setPrompt(history[history.length - 1].text);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <main className="workspace ai-workspace">
      {/* Top Futuristic Light Header */}
      <header className="topbar">
        <Link className="brand" to="/app/contacts">
          <span className="brand-icon">✦</span>
          <span>Visible <span className="text-indigo-600">Marketing</span></span>
        </Link>
        <div className="flex items-center gap-3">
          <DesktopDownload compact />
          <div className="hidden sm:flex items-center gap-2 bg-slate-100 px-3.5 py-1.5 rounded-full border border-slate-200 text-xs font-semibold">
            <span className="w-2 h-2 rounded-full bg-purple-500 shadow-sm animate-pulse"></span>
            <span className="text-purple-700">AI Creative Engine: Ready</span>
          </div>
          <Link className="action text-xs" to="/app/sms">
            📱 SMS Broadcast
          </Link>
          <Link className="action text-xs" to="/app/contacts">
            ← Back to Workspace
          </Link>
        </div>
      </header>

      <div className="ai-layout">
        {/* Sidebar: Creative Asset Library */}
        <aside className="panel ai-sidebar">
          <button
            className="action primary w-full text-center justify-center text-xs font-bold py-2.5 mb-5 shadow-sm"
            disabled={busy}
            onClick={() => { setMessages([]); setError(''); setPrompt(''); }}
          >
            + New Creative Session
          </button>

          <div className="flex items-center gap-2 mb-2">
            <span className="w-2.5 h-2.5 rounded-full bg-purple-600 shadow-sm"></span>
            <h2 className="mb-0 text-sm font-bold text-slate-900">Generated Assets</h2>
          </div>
          <p className="muted text-xs mb-4">
            Images and videos generated for your marketing campaigns.
          </p>

          {jobs.length === 0 && (
            <div className="text-xs text-slate-500 p-6 text-center border border-dashed border-slate-200 rounded-2xl bg-slate-50">
              No media generated yet. Try asking the AI to create an image!
            </div>
          )}

          <div className="space-y-1">
            {jobs.map(job => (
              <button
                className="ai-job group flex items-center justify-between"
                key={job.id}
                disabled={busy}
                onClick={() => {
                  if (!messages.some(m => m.job?.id === job.id)) {
                    setMessages(items => [
                      ...items,
                      { role: 'model', text: `Asset opened from creative library: ${job.prompt}`, job }
                    ]);
                  }
                }}
              >
                <span className="truncate pr-2">
                  <span className="text-purple-700 mr-1.5 font-bold">
                    {job.kind === 'image' ? '🖼️ Image' : '🎬 Video'}
                  </span>
                  {job.prompt}
                </span>
                <span className="text-[11px] text-slate-500 group-hover:text-slate-900 font-semibold">View</span>
              </button>
            ))}
          </div>
        </aside>

        {/* Main AI Generation Studio */}
        <section className="panel ai-chat">
          <div className="flex items-center justify-between border-b border-slate-200 pb-4 mb-4">
            <div>
              <div className="inline-flex items-center gap-2 mb-1">
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-purple-50 border border-purple-200 text-purple-700">
                  ✦ Multimodal Marketing Assistant
                </span>
              </div>
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">AI Creative Studio</h1>
            </div>
            <span className={`hidden md:inline-block text-xs font-bold px-3 py-1 rounded-full border ${
              status?.chatConfigured || status?.mediaConfigured
                ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                : 'text-amber-700 bg-amber-50 border-amber-200'
            }`}>
              ● {status?.chatConfigured || status?.mediaConfigured ? 'Ready for Creation' : 'Setup Required'}
            </span>
          </div>

          <details className="ai-settings">
            <summary className="text-xs font-semibold flex items-center gap-2">
              <span>⚡ AI Models & Capabilities (DeepSeek & Generative Media)</span>
            </summary>
            <div className="mt-2 text-xs space-y-1.5 text-slate-600">
              <p>
                Copywriting Intelligence: <strong className="text-indigo-700">{status?.chatConfigured ? `${status.chatProvider || 'AI'} · ${status.chatModel}` : 'Offline'}</strong> · 
                Visual Synthesis: <strong className="text-purple-700">{status?.mediaConfigured ? `${status.videoModel || 'Video'} + ${status.imageModel || 'Image'}` : 'Offline'}</strong>
              </p>
              <p className="text-slate-500">
                Tip: You can ask marketing questions naturally, or prefix with <code className="text-indigo-600 font-semibold">/image &lt;description&gt;</code> or <code className="text-indigo-600 font-semibold">/video &lt;description&gt;</code> to synthesize visual creative.
              </p>
            </div>
          </details>

          {status && (!status.chatConfigured || !status.mediaConfigured) && (
            <div className="notice text-xs mt-3 space-y-1">
              {!status.chatConfigured && <p><strong>Chat unavailable:</strong> install Ollama and set <code className="text-indigo-600">OLLAMA_MODEL=llama3.2</code>, or add <code className="text-indigo-600">DEEPSEEK_API_KEY</code>.</p>}
              {!status.mediaConfigured && <p><strong>Image and video unavailable:</strong> add <code className="text-indigo-600">FAL_KEY</code> to <code className="text-indigo-600">backend/.env</code>.</p>}
              <p className="text-slate-600">Restart the backend after changing server keys. Keys must never be placed in frontend files.</p>
            </div>
          )}

          <div className="ai-thread" role="log" aria-label="Conversation Thread" aria-live="polite">
            {!messages.length && (
              <div className="ai-empty">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-indigo-600 via-purple-600 to-sky-500 flex items-center justify-center mx-auto mb-4 text-white text-xl shadow-md">
                  ✦
                </div>
                <h2 className="text-xl font-bold text-slate-900 mb-2">What would you like to create today?</h2>
                <p className="muted text-sm max-w-md mx-auto">
                  Ask the AI assistant to compose persuasive email copy, generate eye-catching subject lines, or create stunning 4K campaign imagery.
                </p>
                <div className="ai-suggestions">
                  {[
                    'Draft a high-conversion product launch announcement email',
                    'Write 5 catchy subject lines to re-engage inactive subscribers',
                    'Generate a modern lifestyle visual of high-end wireless headphones',
                    'Compose a personalized VIP appreciation message with a 20% discount offer',
                  ].map(text => (
                    <button
                      className="action text-xs bg-white border border-slate-200 hover:border-indigo-300 shadow-sm"
                      key={text}
                      onClick={() => setPrompt(text)}
                    >
                      "{text}"
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((message, index) => (
              <article
                key={index}
                className={`ai-message ${message.role === 'user' ? 'ai-user' : 'ai-assistant'}`}
              >
                <div className="flex items-center justify-between mb-2">
                  <strong className="text-xs font-bold">
                    {message.role === 'user' ? 'You' : '✦ Visible AI Creative'}
                  </strong>
                </div>
                <p className="whitespace-pre-wrap text-sm leading-relaxed">{message.text}</p>
                {message.job && <Media job={message.job} />}
              </article>
            ))}

            {busy && (
              <div className="flex items-center gap-3 p-4 text-indigo-700 text-xs font-semibold">
                <span className="w-2.5 h-2.5 rounded-full bg-indigo-600 animate-pulse"></span>
                Generating creative response…
              </div>
            )}
            <div ref={end} />
          </div>

          {error && <p role="alert" className="notice error text-xs mb-3">{error}</p>}

          <form className="ai-composer" onSubmit={e => { e.preventDefault(); void send(); }}>
            <label className="sr-only" htmlFor="ai-message">Message AI Studio</label>
            <textarea
              ref={textareaRef}
              id="ai-message"
              value={prompt}
              maxLength={6000}
              disabled={busy}
              required
              rows={1}
              style={{ resize: 'none' }}
              className="resize-none"
              onChange={handlePromptChange}
              placeholder="Ask AI for copy ideas, campaign strategies, or type /image or /video followed by your prompt…"
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  void send();
                }
              }}
            />
            <button
              className="action primary text-xs font-bold px-6 py-3 shadow-md shadow-indigo-500/25"
              disabled={busy || !prompt.trim() || !status || (!status.chatConfigured && !status.mediaConfigured)}
              type="submit"
            >
              {busy ? 'Creating…' : '✦ Send'}
            </button>
          </form>

          <div className="flex items-center justify-between text-[11px] text-slate-500 mt-2 px-1">
            <span>Press Enter to send • Shift + Enter for new line</span>
            <span>Type /image or /video to generate media</span>
          </div>
        </section>
      </div>
    </main>
  );
}
