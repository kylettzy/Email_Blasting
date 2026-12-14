import { useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { session } from '../api';

export default function Home() {
  const [activeTab, setActiveTab] = useState<'desktop' | 'mobile'>('desktop');
  const [pointer, setPointer] = useState({ x: 50, y: 25 });
  const [heroSheen, setHeroSheen] = useState({ x: 50, y: 50, active: false });
  const heroCardRef = useRef<HTMLDivElement | null>(null);
  const isLoggedIn = Boolean(session.get());

  function handlePageMouseMove(e: MouseEvent<HTMLDivElement>) {
    const x = (e.clientX / window.innerWidth) * 100;
    const y = (e.clientY / window.innerHeight) * 100;
    setPointer({ x, y });
  }

  function handleHeroMouseMove(e: MouseEvent<HTMLDivElement>) {
    const card = heroCardRef.current;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setHeroSheen({ x, y, active: true });
  }

  function handleHeroMouseLeave() {
    setHeroSheen((prev) => ({ ...prev, active: false }));
  }

  const offsetX = (pointer.x - 50) * 0.7;
  const offsetY = (pointer.y - 50) * 0.7;

  return (
    <div
      onMouseMove={handlePageMouseMove}
      className="min-h-screen bg-[#eef2ff] text-[#0f172a] relative overflow-hidden selection:bg-indigo-500 selection:text-white"
    >
      {/* Vivid Reactive Liquid-Color Backdrop */}
      <div
        className="pointer-events-none fixed inset-0 transition-all duration-700 z-0"
        style={{
          background: `
            radial-gradient(circle at ${pointer.x}% ${pointer.y}%, rgba(125, 211, 252, 0.42), transparent 40%),
            radial-gradient(circle at 18% 15%, rgba(165, 180, 252, 0.55), transparent 48%),
            radial-gradient(circle at 84% 22%, rgba(216, 180, 254, 0.5), transparent 46%),
            radial-gradient(circle at 78% 82%, rgba(251, 207, 232, 0.5), transparent 48%),
            radial-gradient(circle at 16% 85%, rgba(147, 197, 253, 0.48), transparent 46%)
          `,
        }}
      />

      {/* Reactive Floating Liquid Orbs */}
      <div
        className="absolute top-12 left-[12%] w-[480px] h-[480px] bg-gradient-to-tr from-indigo-400/45 via-sky-300/45 to-cyan-200/40 rounded-full blur-3xl pointer-events-none transition-transform duration-700 ease-out"
        style={{ transform: `translate(${offsetX}px, ${offsetY}px)` }}
      />
      <div
        className="absolute top-[420px] -right-24 w-[540px] h-[540px] bg-gradient-to-bl from-fuchsia-300/45 via-purple-400/40 to-indigo-300/40 rounded-full blur-3xl pointer-events-none transition-transform duration-700 ease-out"
        style={{ transform: `translate(${-offsetX * 1.1}px, ${-offsetY * 1.1}px)` }}
      />
      <div
        className="absolute top-[1200px] -left-28 w-[560px] h-[560px] bg-sky-300/40 rounded-full blur-3xl pointer-events-none transition-transform duration-700 ease-out"
        style={{ transform: `translate(${offsetX * 0.8}px, ${offsetY * 0.8}px)` }}
      />
      <div
        className="absolute top-[2100px] right-10 w-[580px] h-[580px] bg-indigo-300/40 rounded-full blur-3xl pointer-events-none transition-transform duration-700 ease-out"
        style={{ transform: `translate(${-offsetX * 0.9}px, ${-offsetY * 0.9}px)` }}
      />

      {/* Top Liquid Glass Navigation */}
      <header className="sticky top-0 z-50 backdrop-blur-3xl backdrop-saturate-150 bg-white/50 border-b border-white/75 shadow-[0_8px_32px_rgba(79,70,229,0.08)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3 group">
            <span className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 via-purple-600 to-sky-500 flex items-center justify-center text-white font-black text-lg shadow-[0_4px_16px_rgba(79,70,229,0.35)] group-hover:scale-105 transition-transform">
              ✦
            </span>
            <div>
              <span className="font-extrabold text-xl sm:text-2xl tracking-tight text-slate-900 block leading-none">
                Visible <span className="bg-gradient-to-r from-indigo-600 via-purple-600 to-sky-600 bg-clip-text text-transparent">Marketing</span>
              </span>
              <span className="text-[11px] text-slate-500 tracking-wide font-medium block mt-1">
                Next-Gen AI Email & Growth Platform
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-sm font-semibold text-slate-600">
            <a href="#capabilities" className="hover:text-indigo-600 transition-colors">
              Platform Features
            </a>
            <a href="#studio" className="hover:text-indigo-600 transition-colors">
              Campaign Studio
            </a>
            <a href="#ai-creative" className="hover:text-indigo-600 transition-colors">
              AI Creative Engine
            </a>
            <a href="#workflow" className="hover:text-indigo-600 transition-colors">
              How It Works
            </a>
          </nav>

          <div className="flex items-center gap-3">
            {!isLoggedIn && (
              <Link
                to="/login"
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:text-slate-900 border border-white/80 bg-white/55 hover:bg-white/80 backdrop-blur-md shadow-sm transition-all"
              >
                Sign In
              </Link>
            )}
            <Link
              to="/app/contacts"
              className="action primary text-xs font-bold tracking-wide py-2.5 px-5 shadow-[0_4px_16px_rgba(79,70,229,0.35)]"
            >
              Launch Studio →
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative pt-16 pb-24 md:pt-24 md:pb-32 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        {/* Liquid Glass Status Pill */}
        <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-white/55 border border-white/85 text-indigo-700 text-xs font-semibold mb-8 backdrop-blur-xl shadow-[0_8px_24px_-6px_rgba(79,70,229,0.18),inset_0_1px_1px_rgba(255,255,255,0.9)]">
          <span className="w-2 h-2 rounded-full bg-indigo-600 animate-pulse"></span>
          <span>✦ Next-Generation Marketing Platform</span>
          <span className="text-slate-400">•</span>
          <span className="text-slate-600">Powered by Multimodal AI</span>
        </div>

        {/* Hero Title */}
        <h1 className="text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight text-slate-900 max-w-5xl mx-auto leading-[1.12] mb-6">
          The Future of Email Marketing is{' '}
          <span className="bg-gradient-to-r from-indigo-600 via-purple-600 to-sky-600 bg-clip-text text-transparent">
            Intelligent, Personal, & Effortless.
          </span>
        </h1>

        {/* Hero Subtitle */}
        <p className="text-lg sm:text-xl text-slate-600 max-w-3xl mx-auto mb-10 leading-relaxed font-normal">
          Orchestrate hyper-personalized email campaigns, synthesize persuasive copy and studio-grade 4K visuals in seconds, and maximize inbox deliverability—crafted specifically for modern marketing teams.
        </p>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-4 justify-center items-center mb-10">
          <Link
            to="/app/contacts"
            className="w-full sm:w-auto px-8 py-4 rounded-xl text-sm font-bold text-white bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-600 hover:from-indigo-500 hover:to-purple-500 shadow-[0_8px_25px_rgba(79,70,229,0.35)] hover:shadow-[0_12px_32px_rgba(79,70,229,0.45)] transition-all transform hover:-translate-y-0.5 flex items-center justify-center gap-2"
          >
            <span>✦ Launch Marketing Studio</span>
            <span className="text-indigo-200">→</span>
          </Link>
          <Link
            to="/register"
            className="w-full sm:w-auto px-8 py-4 rounded-2xl text-sm font-semibold text-slate-700 bg-white/55 hover:bg-white/85 backdrop-blur-xl border border-white/85 shadow-[0_8px_24px_-6px_rgba(79,70,229,0.12),inset_0_1px_1px_rgba(255,255,255,0.9)] transition-all"
          >
            Create Free Account
          </Link>
          {!isLoggedIn && (
            <Link
              to="/login"
              className="w-full sm:w-auto px-6 py-4 text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors"
            >
              Sign In to Existing Workspace
            </Link>
          )}
        </div>

        {/* Trust Badges */}
        <div className="flex flex-wrap items-center justify-center gap-6 text-xs text-slate-600 mb-16">
          <div className="flex items-center gap-2">
            <span className="text-emerald-600 font-bold">✓</span> No complex IT setup required
          </div>
          <div className="flex items-center gap-2">
            <span className="text-emerald-600 font-bold">✓</span> Instant CSV audience import
          </div>
          <div className="flex items-center gap-2">
            <span className="text-emerald-600 font-bold">✓</span> Google Gmail & High-Volume gateway
          </div>
          <div className="flex items-center gap-2">
            <span className="text-emerald-600 font-bold">✓</span> 100% private data isolation
          </div>
        </div>

        {/* Interactive Liquid Glass Marketing Showcase */}
        <div
          id="studio"
          ref={heroCardRef}
          onMouseMove={handleHeroMouseMove}
          onMouseLeave={handleHeroMouseLeave}
          className="relative max-w-5xl mx-auto rounded-[32px] p-1 bg-gradient-to-b from-white/80 via-indigo-200/30 to-white/60 shadow-[0_28px_80px_-15px_rgba(79,70,229,0.2)]"
        >
          <div className="relative rounded-[28px] bg-white/50 p-5 sm:p-8 backdrop-blur-3xl backdrop-saturate-150 border border-white/85 shadow-[inset_0_1.5px_2px_rgba(255,255,255,0.95)] text-left overflow-hidden">
            {/* Cursor-Following Liquid Caustic Sheen */}
            <div
              className="pointer-events-none absolute -inset-px rounded-[28px] transition-opacity duration-300"
              style={{
                opacity: heroSheen.active ? 1 : 0,
                background: `radial-gradient(460px circle at ${heroSheen.x}% ${heroSheen.y}%, rgba(255, 255, 255, 0.7), rgba(255, 255, 255, 0.15) 45%, transparent 72%)`,
              }}
            />
            {/* Window Topbar */}
            <div className="flex items-center justify-between pb-5 mb-6 border-b border-slate-100 flex-wrap gap-3">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-rose-400"></span>
                  <span className="w-3 h-3 rounded-full bg-amber-400"></span>
                  <span className="w-3 h-3 rounded-full bg-emerald-400"></span>
                </div>
                <div className="flex items-center gap-2 pl-2">
                  <span className="text-xs font-bold text-slate-900 tracking-wide">
                    Visible Marketing Studio
                  </span>
                  <span className="text-slate-300 text-xs">•</span>
                  <span className="text-xs text-indigo-700 font-semibold bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-100">
                    Campaign: Autumn Product Drop
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('desktop')}
                  className={`text-xs px-2.5 py-1 rounded-md transition-all ${activeTab === 'desktop' ? 'bg-indigo-600 text-white font-semibold shadow-sm' : 'text-slate-500 hover:text-slate-900'}`}
                >
                  Desktop View
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('mobile')}
                  className={`text-xs px-2.5 py-1 rounded-md transition-all ${activeTab === 'mobile' ? 'bg-indigo-600 text-white font-semibold shadow-sm' : 'text-slate-500 hover:text-slate-900'}`}
                >
                  Mobile View
                </button>
                <div className="flex items-center gap-1.5 pl-3 border-l border-slate-200">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  <span className="text-xs text-emerald-700 font-semibold">Gateway Active</span>
                </div>
              </div>
            </div>

            {/* Futuristic Marketing KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/80 hover:border-indigo-300 transition-all shadow-sm">
                <span className="text-xs text-slate-500 block mb-1 font-semibold">Inbox Placement</span>
                <div className="text-2xl sm:text-3xl font-extrabold text-slate-900">99.9%</div>
                <span className="text-[11px] text-emerald-600 font-bold mt-1 inline-flex items-center gap-1">
                  ▲ +4.2% vs industry avg
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/80 hover:border-indigo-300 transition-all shadow-sm">
                <span className="text-xs text-slate-500 block mb-1 font-semibold">Predicted Open Rate</span>
                <div className="text-2xl sm:text-3xl font-extrabold text-indigo-600">48.7%</div>
                <span className="text-[11px] text-indigo-600 font-bold mt-1 inline-flex items-center gap-1">
                  ✦ AI-optimized subject
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/80 hover:border-indigo-300 transition-all shadow-sm">
                <span className="text-xs text-slate-500 block mb-1 font-semibold">Active Subscribers</span>
                <div className="text-2xl sm:text-3xl font-extrabold text-purple-600">18,420</div>
                <span className="text-[11px] text-purple-600 font-bold mt-1 inline-flex items-center gap-1">
                  ✓ Verified & Segmented
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/80 hover:border-indigo-300 transition-all shadow-sm">
                <span className="text-xs text-slate-500 block mb-1 font-semibold">Conversion Lift</span>
                <div className="text-2xl sm:text-3xl font-extrabold text-sky-600">3.8x</div>
                <span className="text-[11px] text-sky-600 font-bold mt-1 inline-flex items-center gap-1">
                  ✦ Multimodal visuals
                </span>
              </div>
            </div>

            {/* Campaign Visual Studio Preview */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Settings Column */}
              <div className="lg:col-span-5 space-y-4">
                <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/80 space-y-3 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800">Campaign Subject Line</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 font-semibold border border-purple-200">
                      AI Generated
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 font-medium shadow-sm">
                    ✨ Introducing our Autumn Collection: Crafted for Distinction
                  </div>
                  <p className="text-xs text-slate-500">
                    High emotional resonance score: <strong>92/100</strong>. Predicted to drive 38% higher click-throughs.
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/80 space-y-3 shadow-sm">
                  <span className="text-xs font-bold text-slate-800 block">Target Audience Segment</span>
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-white border border-slate-200 text-xs shadow-sm">
                    <span className="text-slate-800 font-medium">VIP Customers & Q4 Leads</span>
                    <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-700 font-bold">
                      2,450 recipients
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-emerald-600 font-semibold">
                    <span>✓</span> Individual recipient envelopes ready
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-gradient-to-br from-indigo-50 to-purple-50 border border-indigo-200 flex items-center justify-between shadow-sm">
                  <div>
                    <span className="text-xs font-bold text-slate-900 block">One-Click Dispatch</span>
                    <span className="text-[11px] text-slate-600">Google OAuth & High-Volume Gateway</span>
                  </div>
                  <Link
                    to="/app/mail"
                    className="action primary text-xs py-2 px-3.5 shadow-md shadow-indigo-500/25"
                  >
                    Broadcast Now
                  </Link>
                </div>
              </div>

              {/* Right Email Card Preview */}
              <div className={`lg:col-span-7 transition-all ${activeTab === 'mobile' ? 'max-w-sm mx-auto' : ''}`}>
                <div className="rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden">
                  {/* Email Envelope Bar */}
                  <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-100 text-xs flex items-center justify-between">
                    <span className="text-slate-600 truncate">From: <strong className="text-slate-900">Visible Marketing</strong> &lt;hello@visiblemarketing.com&gt;</span>
                    <span className="text-indigo-600 font-bold text-[11px]">Preview</span>
                  </div>

                  {/* Email Body */}
                  <div className="p-6 space-y-4">
                    {/* Simulated High-Res AI Hero Banner */}
                    <div className="relative rounded-xl overflow-hidden h-40 bg-gradient-to-tr from-indigo-600 via-purple-600 to-sky-500 flex items-center justify-center text-white shadow-md">
                      <div className="text-center p-4">
                        <span className="inline-block px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-white text-xs font-semibold mb-2 shadow-sm">
                          ✦ AI Creative Studio Asset
                        </span>
                        <h4 className="text-white text-lg font-bold">Timeless Modern Luxury</h4>
                      </div>
                      <div className="absolute top-2 right-2 px-2 py-0.5 rounded bg-black/40 backdrop-blur-sm text-[10px] text-white font-medium">
                        FLUX 4K
                      </div>
                    </div>

                    <div className="space-y-2 text-slate-700 text-sm leading-relaxed">
                      <p className="font-bold text-slate-900">Hi Sarah,</p>
                      <p>
                        We’re thrilled to unveil our latest collection. Every piece was designed with precision, blending modern minimalism with everyday performance.
                      </p>
                      <p>
                        As one of our preferred VIP members, you receive early access before the public release this Friday.
                      </p>
                    </div>

                    <div className="pt-2">
                      <button
                        type="button"
                        className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-bold text-xs shadow-md shadow-indigo-500/25"
                      >
                        Explore Exclusive Preview →
                      </button>
                    </div>

                    <div className="pt-4 border-t border-slate-100 text-[11px] text-slate-400 text-center">
                      Visible Marketing Inc. • Unsubscribe • Preference Center
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Matrix (Refined for Marketing Teams) */}
      <section id="capabilities" className="py-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 border-t border-slate-200/80">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <div className="inline-flex items-center gap-2 mb-3">
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 uppercase tracking-wider">
              ✦ Powerful Marketing Capabilities
            </span>
          </div>
          <h2 className="text-3xl sm:text-5xl font-extrabold text-slate-900 tracking-tight mb-4">
            Designed for Marketing Visionaries
          </h2>
          <p className="text-slate-600 text-base leading-relaxed">
            Eliminate complex IT roadblocks. Everything you need to craft, personal-scale, and dispatch world-class email campaigns is intuitive and ready on day one.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Card 1 */}
          <div className="panel hover:border-indigo-300 transition-all hover:shadow-[0_12px_36px_rgba(79,70,229,0.12)]">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600 text-2xl mb-5 shadow-sm">
              ✉️
            </div>
            <h3 className="text-xl font-bold text-slate-900 mb-2">Smart Campaign Delivery</h3>
            <p className="text-slate-600 text-sm leading-relaxed mb-4">
              Send personalized emails individually to every subscriber. Individual envelope dispatch ensures top-tier inbox placement and bypasses spam filters.
            </p>
            <span className="text-xs text-indigo-600 font-bold inline-flex items-center gap-1">
              Personalized Delivery →
            </span>
          </div>

          {/* Card 2 */}
          <div id="ai-creative" className="panel hover:border-purple-300 transition-all hover:shadow-[0_12px_36px_rgba(168,85,247,0.12)]">
            <div className="w-12 h-12 rounded-2xl bg-purple-50 border border-purple-200 flex items-center justify-center text-purple-600 text-2xl mb-5 shadow-sm">
              ✨
            </div>
            <h3 className="text-xl font-bold text-slate-900 mb-2">AI Creative Studio</h3>
            <p className="text-slate-600 text-sm leading-relaxed mb-4">
              Integrated multimodal AI generates high-converting marketing copy, persuasive subject lines, and studio-grade 4K imagery right inside your workspace.
            </p>
            <span className="text-xs text-purple-600 font-bold inline-flex items-center gap-1">
              Next-Gen Multimodal AI →
            </span>
          </div>

          {/* Card 3 */}
          <div className="panel hover:border-sky-300 transition-all hover:shadow-[0_12px_36px_rgba(56,189,248,0.12)]">
            <div className="w-12 h-12 rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-600 text-2xl mb-5 shadow-sm">
              ⚡
            </div>
            <h3 className="text-xl font-bold text-slate-900 mb-2">Flexible Dual Gateway</h3>
            <p className="text-slate-600 text-sm leading-relaxed mb-4">
              Connect your company Google Gmail account in one click with secure OAuth, or switch to high-volume EngineMailer with automatic bounce suppression.
            </p>
            <span className="text-xs text-sky-600 font-bold inline-flex items-center gap-1">
              Gmail & High Volume →
            </span>
          </div>

          {/* Card 4 */}
          <div className="panel hover:border-emerald-300 transition-all hover:shadow-[0_12px_36px_rgba(16,185,129,0.12)]">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 text-2xl mb-5 shadow-sm">
              👥
            </div>
            <h3 className="text-xl font-bold text-slate-900 mb-2">Audience Segmentation</h3>
            <p className="text-slate-600 text-sm leading-relaxed mb-4">
              Effortlessly import subscriber lists via CSV with automated deduplication, custom tag filtering (e.g. VIP, Q4-Lead), and instant unsubscribe protection.
            </p>
            <span className="text-xs text-emerald-600 font-bold inline-flex items-center gap-1">
              Drag-and-Drop Ingestion →
            </span>
          </div>

          {/* Card 5 */}
          <div className="panel hover:border-amber-300 transition-all hover:shadow-[0_12px_36px_rgba(245,158,11,0.12)]">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 text-2xl mb-5 shadow-sm">
              💬
            </div>
            <h3 className="text-xl font-bold text-slate-900 mb-2">Smart 24/7 Auto-Reply</h3>
            <p className="text-slate-600 text-sm leading-relaxed mb-4">
              Automated inbox assistant monitors incoming responses and dispatches personalized replies to engaged prospects, preserving sender deduplication.
            </p>
            <span className="text-xs text-amber-600 font-bold inline-flex items-center gap-1">
              Automated Engagement →
            </span>
          </div>

          {/* Card 6 */}
          <div className="panel hover:border-rose-300 transition-all hover:shadow-[0_12px_36px_rgba(244,63,94,0.12)]">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 text-2xl mb-5 shadow-sm">
              🔒
            </div>
            <h3 className="text-xl font-bold text-slate-900 mb-2">Private Data Sovereignty</h3>
            <p className="text-slate-600 text-sm leading-relaxed mb-4">
              Your contact database, email templates, and performance history reside in your private dedicated workspace with zero third-party cross-tenant sharing.
            </p>
            <span className="text-xs text-rose-600 font-bold inline-flex items-center gap-1">
              100% Data Confidentiality →
            </span>
          </div>
        </div>
      </section>

      {/* How It Works Workflow Section */}
      <section id="workflow" className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 border-t border-slate-200/80">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <span className="text-xs font-bold px-3 py-1 rounded-full bg-purple-50 border border-purple-200 text-purple-700 uppercase tracking-wider">
            ✦ Simple 3-Step Process
          </span>
          <h2 className="text-3xl sm:text-5xl font-extrabold text-slate-900 tracking-tight mt-3 mb-4">
            From Inspiration to Inbox in Minutes
          </h2>
          <p className="text-slate-600 text-base">
            Visible Marketing streamlines your entire marketing lifecycle into three intuitive steps.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative">
          <div className="p-6 rounded-3xl bg-white border border-slate-200/80 hover:border-indigo-300 transition-all shadow-sm">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-700 font-bold flex items-center justify-center text-sm mb-4 border border-indigo-200">
              01
            </div>
            <h4 className="text-lg font-bold text-slate-900 mb-2">Import & Segment List</h4>
            <p className="text-slate-600 text-sm leading-relaxed">
              Drop your CSV file containing customer names, companies, and emails. Visible automatically cleans, formats, and segments your audience.
            </p>
          </div>

          <div className="p-6 rounded-3xl bg-white border border-slate-200/80 hover:border-purple-300 transition-all shadow-sm">
            <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-700 font-bold flex items-center justify-center text-sm mb-4 border border-purple-200">
              02
            </div>
            <h4 className="text-lg font-bold text-slate-900 mb-2">Craft Copy & AI Visuals</h4>
            <p className="text-slate-600 text-sm leading-relaxed">
              Use the rich email composer and let the AI Studio draft persuasive copy, personalized merge fields, and stunning custom product banners.
            </p>
          </div>

          <div className="p-6 rounded-3xl bg-white border border-slate-200/80 hover:border-sky-300 transition-all shadow-sm">
            <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-700 font-bold flex items-center justify-center text-sm mb-4 border border-sky-200">
              03
            </div>
            <h4 className="text-lg font-bold text-slate-900 mb-2">Launch & Monitor</h4>
            <p className="text-slate-600 text-sm leading-relaxed">
              Hit broadcast. Visible delivers each message directly to individual inboxes with real-time delivery confirmation and automated auto-replies.
            </p>
          </div>
        </div>
      </section>

      {/* Marketing CTA Banner */}
      <section className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative rounded-3xl overflow-hidden p-8 sm:p-14 text-center bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-700 text-white shadow-[0_20px_50px_rgba(79,70,229,0.3)]">
          <div className="relative z-10 max-w-3xl mx-auto">
            <span className="inline-block text-xs font-bold px-3 py-1 rounded-full bg-white/20 text-white border border-white/30 mb-4">
              ✦ Ready for the Next Era of Marketing?
            </span>
            <h2 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight mb-4">
              Elevate Your Marketing Campaigns Today
            </h2>
            <p className="text-indigo-100 text-base sm:text-lg mb-8 leading-relaxed font-normal">
              Join growth leaders who use Visible Marketing to craft, personalize, and dispatch high-converting email campaigns with cutting-edge AI.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link
                to="/app/contacts"
                className="px-8 py-4 rounded-xl text-sm font-bold text-indigo-700 bg-white hover:bg-slate-50 shadow-xl transition-all transform hover:-translate-y-0.5"
              >
                ✦ Enter Marketing Studio Free
              </Link>
              {!isLoggedIn && (
                <Link
                  to="/login"
                  className="px-8 py-4 rounded-xl text-sm font-semibold text-white bg-white/15 hover:bg-white/20 border border-white/25 backdrop-blur-md transition-all"
                >
                  Sign In to Account
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Modern Futuristic Light Footer */}
      <footer className="border-t border-slate-200/80 py-12 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <span className="w-8 h-8 rounded-lg bg-gradient-to-tr from-indigo-600 to-purple-600 flex items-center justify-center text-white font-bold text-sm shadow-md shadow-indigo-500/20">
              ✦
            </span>
            <span className="font-bold text-slate-900 text-base">
              Visible <span className="text-indigo-600">Marketing</span>
            </span>
          </div>

          <div className="text-xs text-slate-500 text-center sm:text-right">
            &copy; {new Date().getFullYear()} Visible Marketing Platform. Designed for modern marketing teams.
          </div>
        </div>
      </footer>
    </div>
  );
}
