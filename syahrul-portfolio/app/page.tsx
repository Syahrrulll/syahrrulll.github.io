import Link from 'next/link';

const SOCIALS = [
  { label: 'GitHub', href: 'https://github.com/Syahrrulll', color: '#24292e', text: '#fff', icon: 'GH' },
  { label: 'Discord', href: 'https://discord.gg/PhqzHDGggr', color: '#5865F2', text: '#fff', icon: 'DC' },
  { label: 'Instagram', href: 'https://www.instagram.com/syahrrull1/', color: '#E1306C', text: '#fff', icon: 'IG' },
  { label: 'YouTube', href: 'https://www.youtube.com/@SyahrulOfficialGaming', color: '#FF0000', text: '#fff', icon: 'YT' },
  { label: 'Steam', href: 'https://steamcommunity.com/profiles/76561199575736402/', color: '#1b2838', text: '#c5c3c0', icon: 'ST' },
  { label: 'TikTok', href: 'https://www.tiktok.com/@syahrulofficial21', color: '#010101', text: '#fff', icon: 'TK' },
];

const PROJECTS = [
  { name: 'Meambo.id', type: 'E-Gov', href: 'https://meambo.id/', color: '#22c55e' },
  { name: 'Library Book', type: 'React', href: 'https://library-book-sigma.vercel.app/', color: '#a855f7' },
  { name: 'Literise', type: 'UI/UX', href: 'http://literise.vercel.app/', color: '#3b82f6' },
  { name: 'We Care You', type: 'Health', href: 'https://we-care-you.vercel.app/', color: '#ef4444' },
];

export default function Home() {
  return (
    <div className="min-h-screen bg-[#080810] text-white overflow-x-hidden">
      {/* Animated gradient orbs in background */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-violet-600/20 rounded-full blur-3xl animate-pulse" />
        <div className="absolute top-1/2 -right-32 w-80 h-80 bg-cyan-500/15 rounded-full blur-3xl animate-pulse [animation-delay:2s]" />
        <div className="absolute -bottom-20 left-1/3 w-72 h-72 bg-pink-600/10 rounded-full blur-3xl animate-pulse [animation-delay:4s]" />
      </div>

      <div className="relative z-10 flex min-h-screen">

        {/* ── LEFT RAIL: Vertical identity strip ── */}
        <aside className="hidden lg:flex flex-col items-center justify-between w-20 py-8 border-r border-white/5 bg-white/[0.02] backdrop-blur-xl sticky top-0 h-screen">
          {/* Rotated name */}
          <span className="text-[10px] font-bold tracking-[0.3em] text-white/20 uppercase"
            style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}>
            Syahrul Official
          </span>

          {/* Nav icons */}
          <nav className="flex flex-col gap-5">
            {[
              { icon: '⌂', label: 'Home', active: true },
              { icon: '◈', label: 'Projects' },
              { icon: '✦', label: 'Skills' },
            ].map(({ icon, label, active }) => (
              <div key={label} className="group relative flex items-center justify-center">
                <button
                  className={`w-10 h-10 rounded-xl flex items-center justify-center text-lg transition-all
                    ${active ? 'bg-violet-500/30 text-violet-300 shadow-lg shadow-violet-500/20' : 'text-white/30 hover:text-white/70 hover:bg-white/5'}`}
                >
                  {icon}
                </button>
                <span className="absolute left-14 text-xs bg-gray-900 text-white px-2 py-1 rounded-md opacity-0 group-hover:opacity-100 pointer-events-none whitespace-nowrap transition-opacity border border-white/10">
                  {label}
                </span>
              </div>
            ))}
          </nav>

          {/* Year */}
          <span className="text-[10px] text-white/20 font-mono">2026</span>
        </aside>

        {/* ── MAIN CONTENT ── */}
        <div className="flex-1 p-6 lg:p-10 max-w-[1400px]">

          {/* Top bar */}
          <div className="flex items-center justify-between mb-10">
            <div className="flex items-center gap-3">
              <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
              <span className="text-xs text-white/40 font-mono tracking-wider">AVAILABLE FOR WORK</span>
            </div>
            <Link
              href="/chat"
              className="flex items-center gap-2 text-xs font-bold bg-violet-500/20 hover:bg-violet-500/30 border border-violet-500/40 text-violet-300 px-4 py-2 rounded-full transition-all hover:scale-105"
            >
              <span className="animate-pulse">●</span> AI CHAT
            </Link>
          </div>

          {/* BENTO GRID */}
          <div className="grid grid-cols-12 grid-rows-[auto] gap-4">

            {/* ── CELL 1: Identity — spans 8 cols ── */}
            <div className="col-span-12 lg:col-span-8 bg-white/[0.03] border border-white/8 rounded-3xl p-8 backdrop-blur-sm relative overflow-hidden group hover:border-white/15 transition-all">
              {/* Hover shine */}
              <div className="absolute inset-0 bg-gradient-to-br from-violet-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity rounded-3xl" />

              <div className="flex items-start gap-6">
                {/* Avatar — now top-left, hexagon-ish clip */}
                <div className="relative flex-shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="https://avatars.githubusercontent.com/u/150754023?v=4"
                    alt="Syahrul"
                    className="w-20 h-20 lg:w-24 lg:h-24 rounded-2xl object-cover border-2 border-violet-500/30 shadow-2xl shadow-violet-500/20"
                  />
                  <span className="absolute -bottom-1 -right-1 text-xs bg-green-500 text-black font-black px-2 py-0.5 rounded-full border-2 border-[#080810]">
                    ●
                  </span>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="text-[10px] font-mono text-violet-400 bg-violet-500/10 px-2 py-0.5 rounded-full border border-violet-500/20">
                      @syahrrulll
                    </span>
                    <span className="text-[10px] font-mono text-cyan-400 bg-cyan-500/10 px-2 py-0.5 rounded-full border border-cyan-500/20">
                      Sulawesi Tenggara 🌴
                    </span>
                  </div>
                  <h1 className="text-3xl lg:text-5xl font-black tracking-tight text-white leading-none mb-2">
                    Syahrul<br />
                    <span className="text-transparent bg-clip-text bg-gradient-to-r from-violet-400 to-cyan-400">
                      Official
                    </span>
                  </h1>
                  <p className="text-white/50 text-sm leading-relaxed max-w-sm">
                    Full Stack Dev · Competitive Gamer · UI crafter. Bikin website karena emang suka aja.
                  </p>
                </div>
              </div>

              {/* Skill chips — bottom of this cell */}
              <div className="flex flex-wrap gap-2 mt-6">
                {['React', 'Next.js', 'TypeScript', 'Python', 'UI/UX', 'Tailwind'].map(s => (
                  <span key={s} className="text-xs font-mono text-white/60 bg-white/5 border border-white/10 px-3 py-1 rounded-full hover:border-violet-500/40 hover:text-violet-300 transition-colors cursor-default">
                    {s}
                  </span>
                ))}
              </div>
            </div>

            {/* ── CELL 2: AI Chat CTA — 4 cols ── */}
            <div className="col-span-12 lg:col-span-4 relative rounded-3xl overflow-hidden group cursor-pointer">
              <div className="absolute inset-0 bg-gradient-to-br from-violet-600 to-cyan-600" />
              <div className="absolute inset-0 bg-gradient-to-br from-violet-600/80 to-cyan-600/80 group-hover:from-violet-500/90 group-hover:to-cyan-500/90 transition-all" />
              {/* Grid texture */}
              <div className="absolute inset-0 opacity-20"
                style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)', backgroundSize: '20px 20px' }} />

              <Link href="/chat" className="relative z-10 flex flex-col justify-between h-full min-h-[180px] p-7">
                <div className="flex items-start justify-between">
                  <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur flex items-center justify-center text-3xl border border-white/30">
                    🤖
                  </div>
                  <span className="text-white/60 text-2xl group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform">↗</span>
                </div>
                <div>
                  <p className="text-xs font-mono text-white/60 mb-1 uppercase tracking-wider">AI Assistant</p>
                  <h2 className="text-xl font-black text-white leading-tight">
                    Tanya Apa Aja<br />tentang Saya →
                  </h2>
                  <p className="text-xs text-white/50 mt-2">Gemini · Vercel AI SDK v7</p>
                </div>
              </Link>
            </div>

            {/* ── CELL 3: Projects mini list — 5 cols ── */}
            <div className="col-span-12 lg:col-span-5 bg-white/[0.03] border border-white/8 rounded-3xl p-6 hover:border-white/15 transition-all">
              <div className="flex items-center justify-between mb-5">
                <h3 className="text-xs font-mono text-white/40 uppercase tracking-widest">Projects</h3>
                <span className="text-xs text-violet-400 font-mono">{PROJECTS.length} karya</span>
              </div>
              <div className="space-y-2">
                {PROJECTS.map(({ name, type, href, color }) => (
                  <a
                    key={name}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.03] hover:bg-white/[0.07] border border-transparent hover:border-white/10 transition-all group/item"
                  >
                    <div className="w-8 h-8 rounded-lg flex-shrink-0" style={{ backgroundColor: color + '25', border: `1px solid ${color}40` }}>
                      <div className="w-full h-full rounded-lg flex items-center justify-center">
                        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
                      </div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-white/80 group-hover/item:text-white transition-colors truncate">{name}</p>
                    </div>
                    <span className="text-[10px] font-mono text-white/30 bg-white/5 px-2 py-0.5 rounded-full flex-shrink-0">{type}</span>
                    <span className="text-white/20 group-hover/item:text-white/60 transition-colors text-sm flex-shrink-0">↗</span>
                  </a>
                ))}
              </div>
            </div>

            {/* ── CELL 4: Stats — 3 cols ── */}
            <div className="col-span-6 lg:col-span-3 bg-white/[0.03] border border-white/8 rounded-3xl p-6 flex flex-col justify-between hover:border-white/15 transition-all">
              <h3 className="text-xs font-mono text-white/40 uppercase tracking-widest">Stats</h3>
              <div className="space-y-4 mt-4">
                {[
                  { label: 'Projects', value: '5+', color: 'text-violet-400' },
                  { label: 'ML Rank', value: 'Mythic', color: 'text-yellow-400' },
                  { label: 'Coffee/day', value: '4☕', color: 'text-orange-400' },
                ].map(({ label, value, color }) => (
                  <div key={label} className="flex items-center justify-between">
                    <span className="text-xs text-white/40 font-mono">{label}</span>
                    <span className={`text-sm font-black ${color}`}>{value}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* ── CELL 5: Setup — 4 cols ── */}
            <div className="col-span-6 lg:col-span-4 bg-white/[0.03] border border-white/8 rounded-3xl p-6 hover:border-white/15 transition-all">
              <h3 className="text-xs font-mono text-white/40 uppercase tracking-widest mb-4">Setup</h3>
              <div className="space-y-3 font-mono text-xs">
                {[
                  ['💻', 'Advan Workplus', 'Ryzen 5 6600H'],
                  ['🖱️', 'Rexus Daxa Air', 'Wireless'],
                  ['⌨️', 'Mech Custom', 'Red Switch'],
                  ['🖥️', 'Win 11 + WSL2', 'Ubuntu'],
                ].map(([icon, name, spec]) => (
                  <div key={name} className="flex items-center gap-2">
                    <span>{icon}</span>
                    <div className="flex-1">
                      <span className="text-white/70">{name}</span>
                      <span className="text-white/30 ml-2">{spec}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* ── CELL 6: Socials — full width ── */}
            <div className="col-span-12 bg-white/[0.03] border border-white/8 rounded-3xl p-6 hover:border-white/15 transition-all">
              <h3 className="text-xs font-mono text-white/40 uppercase tracking-widest mb-5">Socials & Contact</h3>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                {SOCIALS.map(({ label, href, color, text, icon }) => (
                  <a
                    key={label}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex flex-col items-center gap-2 p-3 rounded-2xl border border-white/5 hover:scale-105 transition-all group/social"
                    style={{ backgroundColor: color + '15' }}
                  >
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-xs font-black border"
                      style={{ backgroundColor: color, color: text, borderColor: color + '60' }}
                    >
                      {icon}
                    </div>
                    <span className="text-[10px] text-white/40 group-hover/social:text-white/70 transition-colors font-mono">{label}</span>
                  </a>
                ))}
              </div>
            </div>

          </div>

          {/* Footer */}
          <div className="mt-8 text-center text-[11px] text-white/20 font-mono">
            Built with Next.js · Vercel AI SDK v7 · Gemini
          </div>
        </div>
      </div>
    </div>
  );
}
