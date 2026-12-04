'use client';

import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { useState, useRef, useEffect, useCallback } from 'react';
import Link from 'next/link';
import type { PortfolioAgentUIMessage } from '@/lib/agent';

const CHIPS = [
  { icon: '🚀', text: 'Project terbaru?' },
  { icon: '💻', text: 'Skill apa aja?' },
  { icon: '🎮', text: 'Main game apa?' },
  { icon: '⚙️', text: 'Setup-nya apa?' },
  { icon: '📱', text: 'Ada mobile app?' },
  { icon: '🔗', text: 'Cara contact?' },
];

const INFO_CARDS = [
  { label: 'Stack', value: 'React · Next.js · Python', icon: '🛠' },
  { label: 'Game Rank', value: 'ML Mythic Immortal', icon: '🏆' },
  { label: 'Location', value: 'Sulawesi Tenggara', icon: '📍' },
  { label: 'Status', value: 'Open to collab', icon: '✅' },
];

export default function AiChat() {
  const [input, setInput] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const { messages, sendMessage, status, stop, error } = useChat<PortfolioAgentUIMessage>({
    transport: new DefaultChatTransport({ api: '/api/chat' }),
    throttle: 50,
  });

  const isStreaming = status === 'streaming' || status === 'submitted';

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Auto-resize textarea
  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = Math.min(ta.scrollHeight, 160) + 'px';
  }, [input]);

  const submit = useCallback(() => {
    if (!input.trim() || status !== 'ready') return;
    sendMessage({ text: input.trim() });
    setInput('');
  }, [input, status, sendMessage]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <div className="flex h-screen bg-[#06060f] text-white overflow-hidden font-sans">

      {/* ── SIDEBAR OVERLAY (mobile) ── */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-20 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ── LEFT PANEL: Context sidebar ── */}
      <aside className={`
        fixed lg:relative z-30 lg:z-auto
        flex flex-col w-72 h-full
        bg-[#0d0d1a] border-r border-white/[0.06]
        transition-transform duration-300
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>
        {/* Sidebar header */}
        <div className="p-5 border-b border-white/[0.06]">
          <Link href="/" className="flex items-center gap-3 group mb-5">
            <div className="w-8 h-8 rounded-lg bg-violet-500/20 border border-violet-500/30 flex items-center justify-center text-xs text-violet-400 font-black group-hover:bg-violet-500/30 transition-colors">
              ←
            </div>
            <span className="text-xs text-white/40 group-hover:text-white/70 transition-colors font-mono uppercase tracking-wider">
              Back to Portfolio
            </span>
          </Link>

          {/* Profile block */}
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="https://avatars.githubusercontent.com/u/150754023?v=4"
              alt="Syahrul"
              className="w-11 h-11 rounded-xl border border-violet-500/30 object-cover flex-shrink-0"
            />
            <div>
              <p className="text-sm font-bold text-white leading-tight">Syahrul Mubarak</p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <div className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
                <span className="text-[10px] text-green-400 font-mono">Online</span>
              </div>
            </div>
          </div>
        </div>

        {/* Info cards */}
        <div className="p-4 space-y-2 border-b border-white/[0.06]">
          <p className="text-[10px] text-white/30 font-mono uppercase tracking-widest px-1 mb-3">Quick Info</p>
          {INFO_CARDS.map(({ label, value, icon }) => (
            <div key={label} className="flex items-center gap-3 p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.05]">
              <span className="text-base w-7 text-center flex-shrink-0">{icon}</span>
              <div className="min-w-0">
                <p className="text-[9px] text-white/30 font-mono uppercase tracking-wider">{label}</p>
                <p className="text-xs text-white/70 truncate">{value}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Suggested questions as a list */}
        <div className="flex-1 p-4 overflow-y-auto">
          <p className="text-[10px] text-white/30 font-mono uppercase tracking-widest px-1 mb-3">Pertanyaan Populer</p>
          <div className="space-y-1.5">
            {CHIPS.map(({ icon, text }) => (
              <button
                key={text}
                disabled={status !== 'ready'}
                onClick={() => {
                  if (status !== 'ready') return;
                  sendMessage({ text: `${icon} ${text}` });
                  setSidebarOpen(false);
                }}
                className="w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs text-white/50 hover:text-white hover:bg-white/[0.06] border border-transparent hover:border-white/[0.08] transition-all disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <span className="text-base w-6 text-center">{icon}</span>
                <span>{text}</span>
              </button>
            ))}
          </div>
        </div>

        {/* SDK badge */}
        <div className="p-4 border-t border-white/[0.06]">
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-gradient-to-r from-violet-500/10 to-cyan-500/10 border border-violet-500/20">
            <span className="text-sm">✦</span>
            <div>
              <p className="text-[10px] font-mono text-violet-400">Vercel AI SDK v7</p>
              <p className="text-[9px] text-white/30">Powered by Gemini</p>
            </div>
          </div>
        </div>
      </aside>

      {/* ── RIGHT PANEL: Chat area ── */}
      <div className="flex-1 flex flex-col min-w-0">

        {/* Chat top bar */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-white/[0.06] bg-[#06060f]/80 backdrop-blur-sm flex-shrink-0">
          {/* Mobile sidebar toggle */}
          <button
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden w-9 h-9 rounded-xl bg-white/[0.05] border border-white/[0.08] flex items-center justify-center text-white/60 hover:text-white transition-colors flex-shrink-0"
          >
            ☰
          </button>

          {/* AI indicator */}
          <div className="flex items-center gap-2.5 flex-1 min-w-0">
            <div className="relative flex-shrink-0">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-cyan-500 flex items-center justify-center text-sm font-black text-black shadow-lg shadow-violet-500/30">
                AI
              </div>
              {isStreaming && (
                <span className="absolute -top-1 -right-1 w-3 h-3 bg-green-400 rounded-full border-2 border-[#06060f] animate-ping" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-white truncate">Portfolio Assistant</p>
              <p className="text-[10px] font-mono text-white/30 truncate">
                {isStreaming ? (
                  <span className="text-cyan-400">▍ Generating response...</span>
                ) : messages.length > 0 ? (
                  `${messages.length} messages`
                ) : (
                  'Ask anything about Syahrul'
                )}
              </p>
            </div>
          </div>

          {/* Clear hint */}
          {messages.length > 0 && (
            <div className="text-[10px] text-white/20 font-mono hidden sm:block flex-shrink-0">
              {messages.length} msgs
            </div>
          )}
        </div>

        {/* ── MESSAGES AREA ── */}
        <div className="flex-1 overflow-y-auto">
          {messages.length === 0 ? (
            /* Empty state — DIFFERENT from before: big centered hero with terminal-like text */
            <div className="flex flex-col items-center justify-center h-full px-6 py-12 text-center">
              <div className="max-w-md">
                {/* Terminal-style welcome */}
                <div className="inline-flex items-center gap-2 bg-white/[0.03] border border-white/[0.08] rounded-full px-4 py-2 mb-8">
                  <div className="flex gap-1">
                    <span className="w-2 h-2 rounded-full bg-red-500" />
                    <span className="w-2 h-2 rounded-full bg-yellow-500" />
                    <span className="w-2 h-2 rounded-full bg-green-500" />
                  </div>
                  <span className="text-xs font-mono text-white/40">portfolio_assistant.exe</span>
                </div>

                <div className="font-mono text-left bg-white/[0.02] border border-white/[0.06] rounded-2xl p-6 mb-8 space-y-2">
                  <p className="text-green-400 text-sm">&gt; Initializing AI assistant...</p>
                  <p className="text-cyan-400 text-sm">&gt; Loading portfolio data...</p>
                  <p className="text-violet-400 text-sm">&gt; Connected to Gemini API</p>
                  <p className="text-white/60 text-sm">&gt; Ready. Ask me anything about Syahrul <span className="animate-pulse">▍</span></p>
                </div>

                {/* Chip grid — 3 columns, horizontal */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {CHIPS.map(({ icon, text }) => (
                    <button
                      key={text}
                      onClick={() => sendMessage({ text: `${icon} ${text}` })}
                      className="flex flex-col items-center gap-2 p-4 rounded-2xl bg-white/[0.03] border border-white/[0.08] hover:bg-white/[0.07] hover:border-violet-500/40 transition-all group text-center"
                    >
                      <span className="text-2xl group-hover:scale-110 transition-transform">{icon}</span>
                      <span className="text-[11px] text-white/50 group-hover:text-white/80 transition-colors leading-snug">{text}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            /* Message list */
            <div className="p-4 lg:p-6 space-y-6 max-w-3xl mx-auto w-full">
              {messages.map((message, idx) => {
                const isUser = message.role === 'user';
                return (
                  <div key={message.id} className={`flex gap-3 ${isUser ? 'flex-row-reverse' : ''}`}>
                    {/* Avatar dot */}
                    <div className={`flex-shrink-0 mt-1 w-7 h-7 rounded-lg flex items-center justify-center text-[10px] font-black border
                      ${isUser
                        ? 'bg-violet-500/20 border-violet-500/40 text-violet-300'
                        : 'bg-cyan-500/20 border-cyan-500/40 text-cyan-300'
                      }`}
                    >
                      {isUser ? 'U' : 'AI'}
                    </div>

                    {/* Message block */}
                    <div className={`flex-1 ${isUser ? 'flex flex-col items-end' : ''}`}>
                      <div className={`inline-block max-w-[85%] lg:max-w-[75%] ${isUser ? '' : 'w-full'}`}>
                        {/* Role label */}
                        <p className={`text-[9px] font-mono uppercase tracking-widest mb-1.5 ${isUser ? 'text-right text-violet-400/60' : 'text-cyan-400/60'}`}>
                          {isUser ? 'you' : 'syahrul-ai'} · {idx + 1}
                        </p>

                        {/* Bubble */}
                        <div className={`rounded-2xl px-4 py-3 text-sm leading-relaxed
                          ${isUser
                            ? 'bg-violet-500/20 border border-violet-500/30 text-white rounded-tr-sm'
                            : 'bg-white/[0.04] border border-white/[0.08] text-white/85 rounded-tl-sm'
                          }`}
                        >
                          {message.parts.map((part, i) => {
                            if (part.type === 'text') {
                              return (
                                <span key={i} className="whitespace-pre-wrap">{part.text}</span>
                              );
                            }
                            if (part.type.startsWith('tool-')) {
                              return (
                                <div key={i} className="inline-flex items-center gap-1.5 text-xs text-cyan-400/70 my-1 font-mono">
                                  <span className="animate-spin">◌</span>
                                  <span>Fetching data...</span>
                                </div>
                              );
                            }
                            return null;
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Typing indicator */}
              {status === 'submitted' && (
                <div className="flex gap-3">
                  <div className="w-7 h-7 rounded-lg bg-cyan-500/20 border border-cyan-500/40 flex items-center justify-center text-[10px] font-black text-cyan-300 flex-shrink-0 mt-1">
                    AI
                  </div>
                  <div className="bg-white/[0.04] border border-white/[0.08] rounded-2xl rounded-tl-sm px-5 py-4">
                    <div className="flex items-center gap-1.5">
                      {[0, 150, 300].map(delay => (
                        <span
                          key={delay}
                          className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-bounce"
                          style={{ animationDelay: `${delay}ms` }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Error */}
              {error && (
                <div className="flex items-center gap-3 p-4 rounded-2xl bg-red-500/10 border border-red-500/20">
                  <span className="text-xl">⚠️</span>
                  <div>
                    <p className="text-sm font-semibold text-red-400">Terjadi kesalahan</p>
                    <p className="text-xs text-white/40 mt-0.5">Pastikan API key sudah dikonfigurasi dan coba lagi.</p>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* ── INPUT AREA — redesigned: full-width glassmorphism bar ── */}
        <div className="flex-shrink-0 p-3 lg:p-4 border-t border-white/[0.06] bg-[#06060f]/80 backdrop-blur-sm">
          <div className="max-w-3xl mx-auto">
            {/* Quick chips (after first message) */}
            {messages.length >= 2 && status === 'ready' && (
              <div className="flex gap-2 overflow-x-auto pb-2 mb-2 scrollbar-none">
                {CHIPS.slice(0, 4).map(({ icon, text }) => (
                  <button
                    key={text}
                    onClick={() => sendMessage({ text: `${icon} ${text}` })}
                    className="flex-shrink-0 flex items-center gap-1.5 text-[11px] text-white/40 hover:text-white px-3 py-1.5 rounded-full border border-white/[0.08] hover:border-violet-500/40 hover:bg-violet-500/10 transition-all"
                  >
                    <span>{icon}</span> {text}
                  </button>
                ))}
              </div>
            )}

            {/* Input bar */}
            <div className="flex items-end gap-2 bg-white/[0.04] border border-white/[0.1] rounded-2xl px-4 py-2 focus-within:border-violet-500/50 focus-within:bg-white/[0.06] transition-all">
              <textarea
                ref={textareaRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={isStreaming}
                placeholder="Ketik pertanyaanmu... (Enter kirim)"
                rows={1}
                className="flex-1 bg-transparent text-sm text-white placeholder-white/25 focus:outline-none resize-none disabled:opacity-40 leading-relaxed py-1.5"
                style={{ maxHeight: '160px' }}
              />

              <div className="flex items-center gap-1.5 flex-shrink-0 pb-1">
                {/* Character count */}
                {input.length > 0 && (
                  <span className="text-[10px] text-white/20 font-mono">{input.length}</span>
                )}

                {isStreaming ? (
                  <button
                    type="button"
                    onClick={stop}
                    className="w-9 h-9 rounded-xl bg-red-500/20 border border-red-500/40 text-red-400 hover:bg-red-500/30 flex items-center justify-center transition-all"
                    title="Stop"
                  >
                    <svg viewBox="0 0 24 24" fill="currentColor" className="w-3.5 h-3.5">
                      <rect x="6" y="6" width="12" height="12" rx="2" />
                    </svg>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={submit}
                    disabled={!input.trim()}
                    className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-cyan-500 text-black font-black flex items-center justify-center transition-all disabled:opacity-30 disabled:cursor-not-allowed hover:scale-105 hover:shadow-lg hover:shadow-violet-500/30 disabled:hover:scale-100 disabled:hover:shadow-none shadow-md shadow-violet-500/20"
                    title="Send (Enter)"
                  >
                    <svg viewBox="0 0 24 24" fill="currentColor" className="w-3.5 h-3.5 rotate-90">
                      <path d="M12 4l8 8H4l8-8z" />
                    </svg>
                  </button>
                )}
              </div>
            </div>

            <p className="text-[10px] text-white/15 font-mono text-center mt-2">
              Enter = kirim · Shift+Enter = baris baru · AI bisa salah, verifikasi info penting
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
