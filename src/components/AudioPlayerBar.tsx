import {
  Play,
  Pause,
  Square,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { translateUi } from '../data/languages';
import { READING_STYLES, audioEngine, formatSeconds } from '../utils/audioEngine';
import type { AudioStatusSnapshot, LanguageCode, ReadingStyleId } from '../types/scholarship';

interface AudioPlayerBarProps {
  snapshot: AudioStatusSnapshot;
  portalLang: LanguageCode;
  fallbackText: string;
  onPlayDefault?: () => void;
}

export function AudioPlayerBar({ snapshot, portalLang, fallbackText, onPlayDefault }: AudioPlayerBarProps) {
  const hasChunks = snapshot.chunks.length > 0;
  const pct = !hasChunks
    ? 0
    : snapshot.chunks.length > 1
    ? Math.min(
        100,
        Math.max(
          0,
          Math.round(((snapshot.currentIndex + (snapshot.isPlaying ? 0.5 : 0)) / snapshot.chunks.length) * 100),
        ),
      )
    : snapshot.totalEstSec > 0
    ? Math.min(100, Math.round((snapshot.elapsedSec / snapshot.totalEstSec) * 100))
    : snapshot.isPlaying
    ? 50
    : 0;

  const statusText = snapshot.isLoading
    ? 'Preparing Voice'
    : snapshot.isPlaying
    ? 'Playing'
    : snapshot.isPaused
    ? 'Paused'
    : 'Stopped';

  const maleVoices = snapshot.voices.filter((v) => v.gender === 'Male');
  const femaleVoices = snapshot.voices.filter((v) => v.gender === 'Female');

  return (
    <div className="fixed bottom-0 left-0 lg:left-[264px] right-0 z-30 bg-white/95 backdrop-blur-md border-t border-cream-3 shadow-[0_-4px_20px_-4px_rgba(21,34,56,0.12)] px-4 sm:px-6 py-2.5 transition-all">
      <div className="max-w-[1380px] mx-auto flex flex-col xl:flex-row items-center gap-3">
        {/* Track Info, Equaliser Bars & Live Narration Caption */}
        <div className="flex items-center gap-3 w-full xl:w-80 shrink-0">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
              snapshot.isPlaying
                ? 'bg-crimson-soft text-crimson border-crimson/40 animate-pulse'
                : 'bg-cream text-ink border-cream-3'
            }`}
          >
            {snapshot.isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin text-crimson" />
            ) : (
              <div className="flex items-end gap-[2px] h-6 px-0.5">
                <span className="w-[3px] h-2 bg-ink rounded-full wave-bar" style={{ animationDelay: '0s' }} />
                <span className="w-[3px] h-4 bg-crimson rounded-full wave-bar" style={{ animationDelay: '0.15s' }} />
                <span className="w-[3px] h-3 bg-ink rounded-full wave-bar" style={{ animationDelay: '0.3s' }} />
                <span className="w-[3px] h-5 bg-crimson rounded-full wave-bar" style={{ animationDelay: '0.45s' }} />
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-ink truncate">
              {hasChunks ? `${statusText}: ${snapshot.title}` : '18 Male & Female Voices · Interactive Narrator'}
            </div>
            <div className="text-[11px] text-slate-600 truncate">
              {snapshot.currentLiveCaption
                ? snapshot.currentLiveCaption
                : hasChunks
                ? `Part ${snapshot.currentIndex + 1}/${snapshot.chunks.length} · ${snapshot.langBcp47} · ${snapshot.rate}x`
                : 'Select Male/Female voice, slang style & press Play'}
            </div>
          </div>
        </div>

        {/* Transport Controls & Timeline Scrubber */}
        <div className="flex-1 flex flex-col gap-1 w-full">
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => audioEngine.seekRelative(-1)}
              title="Previous sentence"
              aria-label="Previous sentence"
              className="p-1.5 rounded-lg text-slate-500 hover:text-crimson hover:bg-slate-100 transition"
            >
              <SkipBack className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                if (!hasChunks && onPlayDefault) {
                  onPlayDefault();
                } else {
                  audioEngine.playOrResume(fallbackText, 'Page Overview', portalLang);
                }
              }}
              title="Play / Resume"
              className="px-3.5 py-1.5 rounded-xl bg-crimson hover:bg-crimson-2 text-white text-xs font-bold flex items-center gap-1.5 shadow-2xs transition"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>{translateUi(portalLang, 'play')}</span>
            </button>

            <button
              type="button"
              onClick={() => audioEngine.pause()}
              title="Pause"
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1 transition"
            >
              <Pause className="w-3.5 h-3.5 fill-current" />
              <span>{translateUi(portalLang, 'pause')}</span>
            </button>

            <button
              type="button"
              onClick={() => audioEngine.stop()}
              title="Stop"
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-slate-700 text-xs font-semibold flex items-center gap-1 transition"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>{translateUi(portalLang, 'stop')}</span>
            </button>

            <button
              type="button"
              onClick={() => audioEngine.seekRelative(1)}
              title="Next sentence"
              aria-label="Next sentence"
              className="p-1.5 rounded-lg text-slate-500 hover:text-crimson hover:bg-slate-100 transition"
            >
              <SkipForward className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2.5 text-[11px] font-mono text-slate-500">
            <span>{formatSeconds(snapshot.elapsedSec)}</span>
            <input
              type="range"
              min={0}
              max={100}
              value={pct}
              onChange={(e) => audioEngine.scrubTo(Number(e.target.value))}
              aria-label="Audio scrubber"
              className="flex-1 h-1.5 bg-slate-200 rounded-lg cursor-pointer"
            />
            <span>{formatSeconds(snapshot.totalEstSec)}</span>
          </div>
        </div>

        {/* Speed, Male/Female Voice Selector, Reading Slang/Style & Interactive Toggle */}
        <div className="flex items-center gap-2 shrink-0 flex-wrap justify-center">
          <select
            value={String(snapshot.rate)}
            onChange={(e) => audioEngine.setRate(parseFloat(e.target.value))}
            title="Playback Speed"
            className="text-xs font-semibold bg-cream border border-cream-3 rounded-lg px-2 py-1.5 text-ink"
          >
            <option value="0.75">0.75x</option>
            <option value="1">1.0x</option>
            <option value="1.25">1.25x</option>
            <option value="1.5">1.5x</option>
            <option value="2">2.0x</option>
          </select>

          <select
            value={snapshot.selectedVoiceURI}
            onChange={(e) => audioEngine.setVoice(e.target.value)}
            title="Choose Male or Female Voice Persona (18 Voices)"
            aria-label="Voice Persona Selection"
            className="text-xs font-semibold bg-cream border border-cream-3 hover:border-crimson rounded-lg px-2.5 py-1.5 text-ink max-w-[185px] truncate"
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

          <select
            value={snapshot.readingStyle}
            onChange={(e) => audioEngine.setReadingStyle(e.target.value as ReadingStyleId)}
            title="Reading Style, Slang & Cadence"
            aria-label="Reading Style Selection"
            className="text-xs font-semibold bg-cream border border-cream-3 hover:border-crimson rounded-lg px-2.5 py-1.5 text-ink max-w-[165px] truncate"
          >
            {READING_STYLES.map((st) => (
              <option key={st.id} value={st.id}>
                {st.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => audioEngine.setInteractiveNarration(!snapshot.interactiveNarration)}
            title="Toggle Interactive Live Remarks (voice adds helpful tips, hooks & questions while reading)"
            className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 transition ${
              snapshot.interactiveNarration
                ? 'bg-crimson-soft border-crimson/40 text-crimson'
                : 'bg-white border-cream-3 text-slate-600'
            }`}
          >
            <Sparkles className="w-3 h-3" />
            <span className="hidden md:inline">
              {snapshot.interactiveNarration ? 'Interactive On' : 'Literal Only'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => audioEngine.toggleMute()}
            title="Mute / Unmute"
            aria-label={snapshot.muted ? 'Unmute' : 'Mute'}
            className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
          >
            {snapshot.muted ? <VolumeX className="w-4 h-4 text-rose-600" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={snapshot.muted ? 0 : snapshot.volume}
            onChange={(e) => audioEngine.setVolume(parseFloat(e.target.value))}
            title="Volume"
            className="w-14 h-1.5 bg-slate-200 rounded-lg cursor-pointer hidden sm:block"
          />
        </div>
      </div>
    </div>
  );
}
