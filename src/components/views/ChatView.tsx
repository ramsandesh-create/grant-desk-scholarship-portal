import { useRef, useState } from 'react';
import { LANGUAGES, translateUi } from '../../data/languages';
import type { ChatMessage, LanguageCode } from '../../types/scholarship';
import { DictateButton, ReadAloudButton } from '../common/AudioActionButtons';

interface ChatViewProps {
  messages: ChatMessage[];
  autoRead: boolean;
  portalLang: LanguageCode;
  activeMicId: string | null;
  onToggleAutoRead: (val: boolean) => void;
  onSendMessage: (text: string) => Promise<void>;
  onClearChat: () => void;
  onDictateChat: (onFinalText: (txt: string) => void) => void;
  onReadAloud: (text: string, title: string, lang: LanguageCode) => void;
}

export function ChatView({
  messages,
  autoRead,
  portalLang,
  activeMicId,
  onToggleAutoRead,
  onSendMessage,
  onClearChat,
  onDictateChat,
  onReadAloud,
}: ChatViewProps) {
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const streamRef = useRef<HTMLDivElement | null>(null);
  const currentLangObj = LANGUAGES.find((l) => l.code === portalLang) || LANGUAGES[0];

  const quickPrompts = [
    translateUi(portalLang, 'qp1'),
    translateUi(portalLang, 'qp2'),
    translateUi(portalLang, 'qp3'),
    translateUi(portalLang, 'qp4'),
  ];

  const submitPrompt = async (text: string) => {
    const clean = text.trim();
    if (!clean || sending) return;
    setInput('');
    setSending(true);
    try {
      await onSendMessage(clean);
      window.setTimeout(() => {
        if (streamRef.current) {
          streamRef.current.scrollTop = streamRef.current.scrollHeight;
        }
      }, 40);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-col h-[calc(100vh-230px)] min-h-[500px] fade-up">
      {/* Chat Top Bar */}
      <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">{translateUi(portalLang, 'chatTitle')}</h2>
          <p className="text-xs text-slate-500">
            {translateUi(portalLang, 'chatSubtitle')} ({currentLangObj.native})
          </p>
        </div>

        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={autoRead}
              onChange={(e) => onToggleAutoRead(e.target.checked)}
              className="w-4 h-4 rounded text-indigo-600"
            />
            <span>{translateUi(portalLang, 'autoReadToggle')}</span>
          </label>
          <button
            type="button"
            onClick={onClearChat}
            className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-600"
          >
            {translateUi(portalLang, 'clearChat')}
          </button>
        </div>
      </div>

      {/* Quick Prompt Chips */}
      <div className="px-6 py-2.5 bg-slate-50 border-b border-slate-100 flex flex-wrap gap-2">
        {quickPrompts.map((pr) => (
          <button
            key={pr}
            type="button"
            disabled={sending}
            onClick={() => void submitPrompt(pr)}
            className="px-3 py-1 rounded-full bg-white border border-slate-200 hover:border-indigo-400 hover:text-indigo-700 text-xs font-medium text-slate-700 transition"
          >
            {pr}
          </button>
        ))}
      </div>

      {/* Messages Stream */}
      <div ref={streamRef} className="flex-1 overflow-y-auto p-6 space-y-4">
        {messages.map((m) => {
          const isUser = m.sender === 'user';
          return (
            <div key={m.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-2xl rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  isUser ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-800 border border-slate-200'
                }`}
              >
                <div className="whitespace-pre-wrap">{m.text}</div>
                {!isUser && (
                  <div className="mt-2 pt-2 border-t border-slate-200/80 flex justify-end">
                    <ReadAloudButton
                      text={m.text}
                      title="Chat Assistant Reply"
                      langCode={portalLang}
                      portalLang={portalLang}
                      onPlay={onReadAloud}
                    />
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {sending && (
          <div className="flex justify-start">
            <div className="rounded-2xl px-4 py-3 text-xs font-medium bg-slate-100 text-slate-600 border border-slate-200">
              {translateUi(portalLang, 'thinkingLabel')}
            </div>
          </div>
        )}
      </div>

      {/* Input Bar with Multi-Language STT */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submitPrompt(input);
        }}
        className="p-4 border-t border-slate-200 bg-white rounded-b-2xl flex items-center gap-2.5"
      >
        <DictateButton
          isRecording={activeMicId === 'chat-input'}
          portalLang={portalLang}
          onClick={() =>
            onDictateChat((txt) => {
              setInput(txt);
            })
          }
          className="px-3.5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 border-0"
        />

        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={translateUi(portalLang, 'chatPlaceholder')}
          className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-indigo-500"
        />

        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold transition"
        >
          {translateUi(portalLang, 'sendBtn')}
        </button>
      </form>
    </div>
  );
}
