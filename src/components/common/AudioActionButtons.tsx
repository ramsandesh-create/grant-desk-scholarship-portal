import { Volume2 } from 'lucide-react';
import { translateUi } from '../../data/languages';
import type { LanguageCode } from '../../types/scholarship';

interface ReadAloudButtonProps {
  text: string;
  title: string;
  langCode: LanguageCode;
  portalLang: LanguageCode;
  onPlay: (text: string, title: string, lang: LanguageCode) => void;
  className?: string;
}

export function ReadAloudButton({
  text,
  title,
  langCode,
  portalLang,
  onPlay,
  className = '',
}: ReadAloudButtonProps) {
  return (
    <button
      type="button"
      onClick={() => onPlay(text, title, langCode)}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-gold/40 bg-gold-soft hover:bg-gold/25 text-ink text-xs font-semibold transition ${className}`}
    >
      <Volume2 className="w-3.5 h-3.5 text-gold-2 shrink-0" />
      <span>{translateUi(portalLang, 'readAloud')}</span>
    </button>
  );
}

interface DictateButtonProps {
  isRecording: boolean;
  portalLang: LanguageCode;
  languageLabel?: string;
  onClick: () => void;
  className?: string;
}

export function DictateButton({
  isRecording,
  portalLang,
  languageLabel,
  onClick,
  className = '',
}: DictateButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition ${
        isRecording
          ? 'bg-rose-600 text-white mic-recording'
          : 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
      } ${className}`}
    >
      <span>🎤</span>
      <span>
        {isRecording
          ? translateUi(portalLang, 'listening')
          : languageLabel
          ? `${translateUi(portalLang, 'speak')} (${languageLabel})`
          : translateUi(portalLang, 'speak')}
      </span>
    </button>
  );
}
