import { useEffect, useState } from 'react';
import { Loader2, Sparkles, Volume2 } from 'lucide-react';
import { LANGUAGES, translateUi } from '../../data/languages';
import { READING_STYLES, VOICE_PROFILES, audioEngine } from '../../utils/audioEngine';
import type { AppState, AudioStatusSnapshot, LanguageCode, ReadingStyleId } from '../../types/scholarship';

interface VoiceViewProps {
  portalLang: LanguageCode;
  speakLang: LanguageCode;
  transcript: string;
  saveTarget: AppState['voiceSaveTarget'];
  listenSource: AppState['voiceListenSource'];
  listenLang: LanguageCode;
  listenPreviewText: string;
  isTranslatingPreview: boolean;
  activeMicId: string | null;
  onChangeSpeakLang: (lang: LanguageCode) => void;
  onChangeTranscript: (val: string) => void;
  onTranslateTranscript: (targetLang: LanguageCode) => Promise<void>;
  onChangeSaveTarget: (target: AppState['voiceSaveTarget']) => void;
  onSaveTranscript: () => void;
  onDictateStudio: () => void;
  onChangeListenSource: (src: AppState['voiceListenSource']) => void;
  onChangeListenLang: (lang: LanguageCode) => void;
  onChangeListenCustomText: (txt: string) => void;
  onTranslateListenCustom: () => Promise<void>;
  onPlayListenStudio: () => void;
}

export function VoiceView({
  portalLang,
  speakLang,
  transcript,
  saveTarget,
  listenSource,
  listenLang,
  listenPreviewText,
  isTranslatingPreview,
  activeMicId,
  onChangeSpeakLang,
  onChangeTranscript,
  onTranslateTranscript,
  onChangeSaveTarget,
  onSaveTranscript,
  onDictateStudio,
  onChangeListenSource,
  onChangeListenLang,
  onChangeListenCustomText,
  onTranslateListenCustom,
  onPlayListenStudio,
}: VoiceViewProps) {
  const [translateTargetLang, setTranslateTargetLang] = useState<LanguageCode>('en');
  const [translatingTranscript, setTranslatingTranscript] = useState(false);
  const [translatingCustom, setTranslatingCustom] = useState(false);
  const [audioSnap, setAudioSnap] = useState<AudioStatusSnapshot>(() => audioEngine.getSnapshot());

  useEffect(() => {
    return audioEngine.subscribe(setAudioSnap);
  }, []);

  const listenLangObj = LANGUAGES.find((l) => l.code === listenLang) || LANGUAGES[0];
  const isRecording = activeMicId === 'voice-studio-transcript';
  const maleVoices = VOICE_PROFILES.filter((v) => v.gender === 'Male');
  const femaleVoices = VOICE_PROFILES.filter((v) => v.gender === 'Female');

  const handleTranslateSpeak = async () => {
    setTranslatingTranscript(true);
    try {
      await onTranslateTranscript(translateTargetLang);
    } finally {
      setTranslatingTranscript(false);
    }
  };

  const handleTranslateCustom = async () => {
    setTranslatingCustom(true);
    try {
      await onTranslateListenCustom();
    } finally {
      setTranslatingCustom(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 fade-up">
      {/* Left Pane: Speak (Speech-to-Text + Quick Translate) */}
      <div className="bg-white rounded-2xl border border-cream-3 p-6 shadow-xs space-y-4">
        <div>
          <h2 className="font-display text-lg font-bold text-ink">{translateUi(portalLang, 'speakTitle')}</h2>
          <p className="text-xs text-slate-500">{translateUi(portalLang, 'speakSubtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={speakLang}
            onChange={(e) => onChangeSpeakLang(e.target.value as LanguageCode)}
            aria-label="Dictation language"
            className="px-3.5 py-2.5 rounded-xl border border-cream-3 text-xs sm:text-sm font-semibold text-ink bg-white"
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.native}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onDictateStudio}
            className={`px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm flex items-center gap-2 shadow-xs transition ${
              isRecording
                ? 'bg-rose-600 text-white mic-recording'
                : 'bg-crimson hover:bg-crimson-2 text-white'
            }`}
          >
            <span>🎤</span>
            <span>{isRecording ? translateUi(portalLang, 'listening') : translateUi(portalLang, 'speak')}</span>
          </button>
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <label className="text-xs font-semibold text-slate-600">
              {translateUi(portalLang, 'transcriptLabel')}
            </label>
            <div className="flex items-center gap-1.5">
              <select
                value={translateTargetLang}
                onChange={(e) => setTranslateTargetLang(e.target.value as LanguageCode)}
                aria-label="Translate transcript target language"
                className="px-2.5 py-1 rounded-lg border border-cream-3 text-xs font-medium text-ink bg-white"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    → {l.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={translatingTranscript || !transcript.trim()}
                onClick={() => void handleTranslateSpeak()}
                className="px-2.5 py-1 rounded-lg bg-crimson-soft hover:bg-crimson hover:text-white disabled:opacity-50 text-crimson border border-crimson/25 text-xs font-semibold inline-flex items-center gap-1 transition"
              >
                {translatingTranscript && <Loader2 className="w-3 h-3 animate-spin" />}
                <span>{translateUi(portalLang, 'translateTextBtn')}</span>
              </button>
            </div>
          </div>
          <textarea
            rows={6}
            value={transcript}
            onChange={(e) => onChangeTranscript(e.target.value)}
            placeholder={translateUi(portalLang, 'transcriptPlaceholder')}
            className="w-full p-4 rounded-xl border border-cream-3 text-sm focus:outline-none focus:border-crimson"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <select
            value={saveTarget}
            onChange={(e) => onChangeSaveTarget(e.target.value as AppState['voiceSaveTarget'])}
            aria-label="Save target field"
            className="px-3 py-2 rounded-xl border border-cream-3 text-xs font-semibold text-ink bg-white"
          >
            <option value="achievements">{translateUi(portalLang, 'saveToAchievements')}</option>
            <option value="careerGoals">{translateUi(portalLang, 'saveToGoals')}</option>
          </select>

          <button
            type="button"
            onClick={onSaveTranscript}
            className="px-4 py-2 rounded-xl bg-ink hover:bg-ink-2 text-white text-xs font-semibold transition"
          >
            {translateUi(portalLang, 'saveToProfileBtn')}
          </button>
        </div>
      </div>

      {/* Right Pane: Listen (18 Male & Female Voices, Slang Styles, Interactive Narrator) */}
      <div className="bg-white rounded-2xl border border-cream-3 p-6 shadow-xs space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-ink">{translateUi(portalLang, 'listenTitle')}</h2>
            <p className="text-xs text-slate-500">
              Choose Male or Female voices, reading slang/cadence, and live interactive commentary.
            </p>
          </div>
          {isTranslatingPreview && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-crimson-soft text-crimson text-[11px] font-semibold shrink-0">
              <Loader2 className="w-3 h-3 animate-spin" />
              <span>Translating...</span>
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className="text-[11px] font-semibold text-slate-500 block mb-1">Content Source</label>
            <select
              value={listenSource}
              onChange={(e) => onChangeListenSource(e.target.value as AppState['voiceListenSource'])}
              aria-label="Audio source"
              className="w-full px-3 py-2 rounded-xl border border-cream-3 text-xs font-semibold text-ink bg-white"
            >
              <option value="draft">{translateUi(portalLang, 'listenSourceDraft')}</option>
              <option value="translated">{translateUi(portalLang, 'listenSourceTranslated')}</option>
              <option value="summary">{translateUi(portalLang, 'listenSourceSummary')}</option>
              <option value="custom">{translateUi(portalLang, 'listenSourceCustom')}</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-slate-500 block mb-1">Spoken Language</label>
            <select
              value={listenLang}
              onChange={(e) => onChangeListenLang(e.target.value as LanguageCode)}
              aria-label="Audio language"
              className="w-full px-3 py-2 rounded-xl border border-cream-3 text-xs font-semibold text-ink bg-white"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.native}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-slate-500 block mb-1">
              Voice Persona (9 Male · 9 Female)
            </label>
            <select
              value={audioSnap.selectedVoiceURI}
              onChange={(e) => audioEngine.setVoice(e.target.value)}
              aria-label="Voice Persona"
              className="w-full px-3 py-2 rounded-xl border border-crimson/40 bg-crimson-soft/40 text-xs font-bold text-ink"
            >
              <optgroup label="Male Voices (9)">
                {maleVoices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Female Voices (9)">
                {femaleVoices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-slate-500 block mb-1">
              Reading Slang &amp; Style
            </label>
            <select
              value={audioSnap.readingStyle}
              onChange={(e) => audioEngine.setReadingStyle(e.target.value as ReadingStyleId)}
              aria-label="Reading Style and Slang"
              className="w-full px-3 py-2 rounded-xl border border-cream-3 bg-cream/60 text-xs font-semibold text-ink"
            >
              {READING_STYLES.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Interactive Narration Toggle & Audition */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-cream border border-cream-3">
          <label className="flex items-center gap-2 text-xs font-semibold text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={audioSnap.interactiveNarration}
              onChange={(e) => audioEngine.setInteractiveNarration(e.target.checked)}
              className="w-4 h-4 accent-crimson rounded"
            />
            <Sparkles className="w-3.5 h-3.5 text-crimson shrink-0" />
            <span>Interactive Narrator (adds hooks, tips &amp; check-ins while reading)</span>
          </label>

          <button
            type="button"
            onClick={() =>
              audioEngine.startPlayback(
                listenPreviewText.trim() || 'Welcome to GrantDesk scholarship portal.',
                `Voice Test (${audioSnap.selectedVoiceURI})`,
                listenLang,
              )
            }
            className="px-3 py-1.5 rounded-lg bg-white border border-cream-3 hover:border-crimson text-xs font-bold text-ink inline-flex items-center gap-1 transition"
          >
            <Volume2 className="w-3.5 h-3.5 text-crimson" />
            <span>Test Voice</span>
          </button>
        </div>

        {listenSource === 'custom' && (
          <div className="flex justify-end">
            <button
              type="button"
              disabled={translatingCustom || !listenPreviewText.trim()}
              onClick={() => void handleTranslateCustom()}
              className="px-3.5 py-2 rounded-xl bg-ink hover:bg-ink-2 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition"
            >
              {translatingCustom && <Loader2 className="w-3 h-3 animate-spin" />}
              <span>{translateUi(portalLang, 'translateTextBtn')} ({listenLangObj.label})</span>
            </button>
          </div>
        )}

        <textarea
          rows={5}
          readOnly={listenSource !== 'custom'}
          value={listenPreviewText}
          onChange={(e) => {
            if (listenSource === 'custom') onChangeListenCustomText(e.target.value);
          }}
          placeholder={translateUi(portalLang, 'listenPlaceholder')}
          className="w-full p-4 rounded-xl border border-cream-3 bg-[#faf9f7] text-xs sm:text-sm leading-relaxed text-ink"
        />

        {audioSnap.currentLiveCaption && (
          <div className="p-3 rounded-xl bg-crimson-soft/60 border border-crimson/20 text-xs text-ink space-y-1">
            <div className="font-bold text-crimson flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Live Expressive Script ({audioSnap.selectedVoiceURI} · {audioSnap.readingStyle})</span>
            </div>
            <p className="leading-relaxed text-ink/90">{audioSnap.currentLiveCaption}</p>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="button"
            disabled={isTranslatingPreview}
            onClick={onPlayListenStudio}
            className="px-4 py-2 rounded-xl bg-crimson hover:bg-crimson-2 disabled:opacity-60 text-white text-xs font-bold shadow-xs transition"
          >
            🔊 {translateUi(portalLang, 'playAudioBtn')} ({listenLangObj.label})
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => audioEngine.pause()}
              className="px-3 py-1.5 rounded-lg border border-cream-3 text-xs font-semibold text-ink hover:bg-cream"
            >
              {translateUi(portalLang, 'pause')}
            </button>
            <button
              type="button"
              onClick={() => audioEngine.stop()}
              className="px-3 py-1.5 rounded-lg border border-cream-3 text-xs font-semibold text-crimson hover:bg-crimson-soft"
            >
              {translateUi(portalLang, 'stop')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

