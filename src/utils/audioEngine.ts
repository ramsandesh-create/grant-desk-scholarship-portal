import { LANGUAGES } from '../data/languages';
import {
  enrichNarrationViaAi,
  synthesizeSpeechViaAi,
  transcribeAudioViaAi,
} from '../services/aiService';
import type {
  AudioStatusSnapshot,
  GeminiVoiceName,
  LanguageCode,
  ReadingStyleId,
} from '../types/scholarship';

type Listener = (snapshot: AudioStatusSnapshot) => void;

export interface VoiceAcousticProfile {
  voiceURI: GeminiVoiceName;
  name: string;
  gender: 'Male' | 'Female';
  lang: string;
  pitchSemitones: number;
  formantCents: number;
  paceMult: number;
  lowFreqHz: number;
  lowGainDb: number;
  midFreqHz: number;
  midGainDb: number;
  highGainDb: number;
}

export const READING_STYLES: Array<{
  id: ReadingStyleId;
  label: string;
  desc: string;
}> = [
  { id: 'standard', label: 'Standard Clear', desc: 'Reads text faithfully word-for-word' },
  {
    id: 'interactive_host',
    label: 'Interactive Host (Adds Live Tips)',
    desc: 'Adds warm hooks, listener check-ins & spotlight tips',
  },
  {
    id: 'campus_slang',
    label: 'Campus Slang (Casual Buddy)',
    desc: 'Relaxed college slang & approachable vibe',
  },
  {
    id: 'indian_mentor',
    label: 'Indian Mentor (Warm Desi Cadence)',
    desc: 'Relatable Indian guidance & encouraging remarks',
  },
  {
    id: 'storyteller',
    label: 'Expressive Storyteller',
    desc: 'Vivid narrative framing & rhythmic pacing',
  },
  {
    id: 'motivational',
    label: 'Motivational Coach',
    desc: 'Upbeat energy & encouraging pep-talk boosts',
  },
];

export const VOICE_PROFILES: VoiceAcousticProfile[] = [
  // Male Voices (9 distinct deep bass-baritone, warm scholar, authoritative, & lively male voices)
  { voiceURI: 'Fenrir', name: 'Fenrir — Deep Baritone (Male)', gender: 'Male', lang: 'Multilingual', pitchSemitones: -10.5, formantCents: -190, paceMult: 0.94, lowFreqHz: 135, lowGainDb: 9.0, midFreqHz: 540, midGainDb: 3.0, highGainDb: -6.0 },
  { voiceURI: 'Rasalgethi', name: 'Rasalgethi — Classic Gravitas (Male)', gender: 'Male', lang: 'Multilingual', pitchSemitones: -9.5, formantCents: -150, paceMult: 0.91, lowFreqHz: 150, lowGainDb: 8.0, midFreqHz: 660, midGainDb: 2.5, highGainDb: -4.5 },
  { voiceURI: 'Alnilam', name: 'Alnilam — Bold Broadcaster (Male)', gender: 'Male', lang: 'Multilingual', pitchSemitones: -8.5, formantCents: -120, paceMult: 1.03, lowFreqHz: 165, lowGainDb: 7.0, midFreqHz: 980, midGainDb: 4.5, highGainDb: -2.0 },
  { voiceURI: 'Charon', name: 'Charon — Warm Scholar (Male)', gender: 'Male', lang: 'Multilingual', pitchSemitones: -7.8, formantCents: -95, paceMult: 0.97, lowFreqHz: 185, lowGainDb: 6.0, midFreqHz: 820, midGainDb: 2.8, highGainDb: -3.2 },
  { voiceURI: 'Orus', name: 'Orus — Firm Academic (Male)', gender: 'Male', lang: 'Multilingual', pitchSemitones: -7.0, formantCents: -80, paceMult: 1.05, lowFreqHz: 190, lowGainDb: 5.0, midFreqHz: 1320, midGainDb: 4.0, highGainDb: -1.5 },
  { voiceURI: 'Iapetus', name: 'Iapetus — Calm Mentor (Male)', gender: 'Male', lang: 'Multilingual', pitchSemitones: -7.4, formantCents: -110, paceMult: 0.95, lowFreqHz: 175, lowGainDb: 5.8, midFreqHz: 900, midGainDb: 2.0, highGainDb: -3.5 },
  { voiceURI: 'Umbriel', name: 'Umbriel — Relaxed Companion (Male)', gender: 'Male', lang: 'Multilingual', pitchSemitones: -6.2, formantCents: -60, paceMult: 1.00, lowFreqHz: 200, lowGainDb: 4.5, midFreqHz: 1120, midGainDb: 2.4, highGainDb: -1.5 },
  { voiceURI: 'Enceladus', name: 'Enceladus — Smooth Tenor (Male)', gender: 'Male', lang: 'Multilingual', pitchSemitones: -5.4, formantCents: -35, paceMult: 1.04, lowFreqHz: 220, lowGainDb: 3.5, midFreqHz: 1480, midGainDb: 3.2, highGainDb: 0.8 },
  { voiceURI: 'Puck', name: 'Puck — Lively Campus Peer (Male)', gender: 'Male', lang: 'Multilingual', pitchSemitones: -4.6, formantCents: 10, paceMult: 1.11, lowFreqHz: 230, lowGainDb: 2.5, midFreqHz: 1760, midGainDb: 4.2, highGainDb: 2.2 },

  // Female Voices (9 distinct rich alto, studio, melodic, & bright soprano female voices)
  { voiceURI: 'Gacrux', name: 'Gacrux — Calm Poised Alto (Female)', gender: 'Female', lang: 'Multilingual', pitchSemitones: -2.0, formantCents: -35, paceMult: 0.94, lowFreqHz: 240, lowGainDb: 3.8, midFreqHz: 1450, midGainDb: 2.0, highGainDb: 0.5 },
  { voiceURI: 'Leda', name: 'Leda — Gentle Storyteller (Female)', gender: 'Female', lang: 'Multilingual', pitchSemitones: -0.9, formantCents: 15, paceMult: 0.96, lowFreqHz: 230, lowGainDb: 2.2, midFreqHz: 1720, midGainDb: 2.2, highGainDb: -0.5 },
  { voiceURI: 'Sulafat', name: 'Sulafat — Warm Advisor (Female)', gender: 'Female', lang: 'Multilingual', pitchSemitones: 0.2, formantCents: 35, paceMult: 1.00, lowFreqHz: 220, lowGainDb: 1.5, midFreqHz: 1850, midGainDb: 2.6, highGainDb: 1.5 },
  { voiceURI: 'Kore', name: 'Kore — Balanced Studio (Female)', gender: 'Female', lang: 'Multilingual', pitchSemitones: 1.1, formantCents: 60, paceMult: 1.02, lowFreqHz: 210, lowGainDb: -0.5, midFreqHz: 2150, midGainDb: 3.0, highGainDb: 2.2 },
  { voiceURI: 'Callirrhoe', name: 'Callirrhoe — Smooth Graceful (Female)', gender: 'Female', lang: 'Multilingual', pitchSemitones: 2.0, formantCents: 95, paceMult: 0.98, lowFreqHz: 205, lowGainDb: 0.5, midFreqHz: 2280, midGainDb: 3.2, highGainDb: 2.6 },
  { voiceURI: 'Aoede', name: 'Aoede — Melodic Clear (Female)', gender: 'Female', lang: 'Multilingual', pitchSemitones: 2.9, formantCents: 130, paceMult: 1.03, lowFreqHz: 200, lowGainDb: -1.5, midFreqHz: 2520, midGainDb: 3.8, highGainDb: 3.5 },
  { voiceURI: 'Despina', name: 'Despina — Friendly Campus Host (Female)', gender: 'Female', lang: 'Multilingual', pitchSemitones: 3.7, formantCents: 165, paceMult: 1.09, lowFreqHz: 195, lowGainDb: -2.0, midFreqHz: 2740, midGainDb: 4.0, highGainDb: 4.0 },
  { voiceURI: 'Zephyr', name: 'Zephyr — Crisp Energetic (Female)', gender: 'Female', lang: 'Multilingual', pitchSemitones: 4.5, formantCents: 195, paceMult: 1.13, lowFreqHz: 190, lowGainDb: -3.2, midFreqHz: 3050, midGainDb: 4.5, highGainDb: 4.8 },
  { voiceURI: 'Autonoe', name: 'Autonoe — Bright Soprano (Female)', gender: 'Female', lang: 'Multilingual', pitchSemitones: 5.3, formantCents: 225, paceMult: 1.07, lowFreqHz: 185, lowGainDb: -3.5, midFreqHz: 3250, midGainDb: 4.2, highGainDb: 5.2 },
];

const GEMINI_VOICES = VOICE_PROFILES.map(({ voiceURI, name, gender, lang }) => ({
  voiceURI,
  name,
  gender,
  lang,
}));

/**
 * Time-domain SOLA pitch shifter: shifts pitch by `pitchRatio` WITHOUT changing playback speed.
 * Preserves speech tempo while shifting fundamental vocal frequency into true Male/Female ranges.
 */
function shiftAudioBufferPitchSOLA(
  ctx: AudioContext,
  sourceBuffer: AudioBuffer,
  pitchRatio: number,
): AudioBuffer {
  if (Math.abs(pitchRatio - 1) < 0.02) return sourceBuffer;

  const sr = sourceBuffer.sampleRate;
  const channels = sourceBuffer.numberOfChannels;
  const inLen = sourceBuffer.length;
  const outBuf = ctx.createBuffer(channels, inLen, sr);

  const winSize = Math.max(256, Math.round(sr * 0.036));
  const halfWin = Math.floor(winSize / 2);
  const searchRadius = Math.max(32, Math.round(sr * 0.007));

  const hann = new Float32Array(winSize);
  for (let i = 0; i < winSize; i += 1) {
    hann[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (winSize - 1)));
  }

  // Step 1: Time-stretch by (1 / pitchRatio) via SOLA, then resample back by pitchRatio -> pitch shifted, original duration!
  const stretchRatio = 1 / pitchRatio;
  const stretchedLen = Math.max(winSize + 4, Math.round(inLen * stretchRatio));
  const synHop = halfWin;
  const anaHop = Math.max(16, Math.round(synHop / stretchRatio));

  for (let ch = 0; ch < channels; ch += 1) {
    const input = sourceBuffer.getChannelData(ch);
    const stretched = new Float32Array(stretchedLen + winSize);
    const norm = new Float32Array(stretchedLen + winSize);

    // Seed first frame
    for (let i = 0; i < winSize && i < inLen; i += 1) {
      stretched[i] += input[i] * hann[i];
      norm[i] += hann[i];
    }

    let inPos = anaHop;
    let outPos = synHop;
    while (outPos + winSize < stretchedLen && inPos + winSize + searchRadius < inLen) {
      // Cross-correlation search for phase alignment in the overlap region
      let bestOffset = 0;
      let bestCorr = -Infinity;
      const corrStep = 3;
      const overlapCheckLen = Math.min(halfWin, 240);

      for (let lag = -searchRadius; lag <= searchRadius; lag += 2) {
        const candStart = inPos + lag;
        if (candStart < 0 || candStart + winSize >= inLen) continue;
        let corr = 0;
        for (let k = 0; k < overlapCheckLen; k += corrStep) {
          corr += (stretched[outPos + k] || 0) * input[candStart + k];
        }
        if (corr > bestCorr) {
          bestCorr = corr;
          bestOffset = lag;
        }
      }

      const alignedIn = Math.max(0, Math.min(inLen - winSize - 1, inPos + bestOffset));
      for (let i = 0; i < winSize; i += 1) {
        const w = hann[i];
        stretched[outPos + i] += input[alignedIn + i] * w;
        norm[outPos + i] += w;
      }

      inPos += anaHop;
      outPos += synHop;
    }

    for (let i = 0; i < stretchedLen; i += 1) {
      if (norm[i] > 0.001) stretched[i] /= norm[i];
    }

    // Step 2: Linear resampling from stretchedLen back to inLen
    const out = outBuf.getChannelData(ch);
    for (let i = 0; i < inLen; i += 1) {
      const srcIdx = i * stretchRatio;
      const idx0 = Math.floor(srcIdx);
      const frac = srcIdx - idx0;
      const s0 = stretched[Math.min(stretchedLen - 1, idx0)] || 0;
      const s1 = stretched[Math.min(stretchedLen - 1, idx0 + 1)] || s0;
      out[i] = s0 + (s1 - s0) * frac;
    }
  }

  return outBuf;
}

interface CachedAudioEntry {
  objectUrl: string;
  arrayBuffer: ArrayBuffer;
  voiceSource: 'gemini' | 'fallback';
  rawDecodedBuffer?: AudioBuffer;
  transformedByVoice?: Map<string, AudioBuffer>;
}

class AudioPlaybackController {
  private chunks: string[] = [];
  private currentIndex = 0;
  private isPlaying = false;
  private isPaused = false;
  private isLoading = false;
  private rate = 1.0;
  private volume = 1.0;
  private muted = false;
  private selectedVoiceURI: GeminiVoiceName = 'Fenrir';
  private readingStyle: ReadingStyleId = 'interactive_host';
  private interactiveNarration = true;
  private currentLiveCaption = '';
  private langCode: LanguageCode = 'en';
  private langBcp47 = 'en-IN';
  private title = '';
  private elapsedSec = 0;
  private totalEstSec = 0;
  private audioEl: HTMLAudioElement | null = null;
  private playSessionId = 0;
  private audioCache = new Map<string, CachedAudioEntry>();
  private scriptCache = new Map<string, string>();
  private listeners = new Set<Listener>();
  private errorListeners = new Set<(message: string) => void>();
  private fallbackTimer: number | null = null;

  // Web Audio graph for real-time Male/Female pitch & formant EQ shaping
  private audioCtx: AudioContext | null = null;
  private activeSource: AudioBufferSourceNode | null = null;
  private activeGain: GainNode | null = null;
  private webAudioStartCtxTime = 0;
  private webAudioPauseOffset = 0;
  private webAudioChunkDuration = 0;
  private webAudioTickTimer: number | null = null;
  private activeEntry: CachedAudioEntry | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      const audio = new Audio();
      audio.preload = 'auto';
      audio.ontimeupdate = () => {
        if (this.isPlaying && !this.isPaused && Number.isFinite(audio.duration) && audio.duration > 0) {
          const perChunkEst = this.totalEstSec / Math.max(1, this.chunks.length);
          const beforeSec = this.currentIndex * perChunkEst;
          this.elapsedSec = Math.min(this.totalEstSec, Math.round(beforeSec + audio.currentTime));
          this.emit();
        }
      };
      audio.onended = () => {
        if (!this.isPlaying || this.isPaused) return;
        if (this.currentIndex + 1 < this.chunks.length) {
          void this.speakChunkAt(this.currentIndex + 1, this.playSessionId);
        } else {
          this.stop();
        }
      };
      audio.onerror = () => {
        if (!this.isPlaying || this.isPaused) return;
        const currentChunk = this.currentLiveCaption || this.chunks[this.currentIndex];
        if (currentChunk) {
          this.speakWithBrowserFallback(currentChunk, this.playSessionId);
        } else {
          this.stop();
        }
      };
      this.audioEl = audio;
    }
  }

  onError(listener: (message: string) => void): () => void {
    this.errorListeners.add(listener);
    return () => {
      this.errorListeners.delete(listener);
    };
  }

  private emitError(message: string) {
    this.errorListeners.forEach((fn) => fn(message));
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  getSnapshot(): AudioStatusSnapshot {
    return {
      chunks: this.chunks,
      currentIndex: this.currentIndex,
      isPlaying: this.isPlaying,
      isPaused: this.isPaused,
      isLoading: this.isLoading,
      rate: this.rate,
      volume: this.volume,
      muted: this.muted,
      selectedVoiceURI: this.selectedVoiceURI,
      readingStyle: this.readingStyle,
      interactiveNarration: this.interactiveNarration,
      currentLiveCaption: this.currentLiveCaption,
      langBcp47: this.langBcp47,
      title: this.title,
      elapsedSec: this.elapsedSec,
      totalEstSec: this.totalEstSec,
      voices: GEMINI_VOICES,
    };
  }

  private emit() {
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => fn(snap));
  }

  private getProfile(voice: GeminiVoiceName): VoiceAcousticProfile {
    return VOICE_PROFILES.find((v) => v.voiceURI === voice) || VOICE_PROFILES[0];
  }

  private splitChunks(text: string): string[] {
    const cleaned = String(text || '').replace(/\s+/g, ' ').trim();
    if (!cleaned) return [];
    const raw = cleaned.match(/[^.!?।\n]+[.!?।\n]*/g) || [cleaned];
    const merged: string[] = [];
    let buffer = '';
    for (const part of raw) {
      const p = part.trim();
      if (!p) continue;
      if ((buffer + ' ' + p).trim().length <= 1400) {
        buffer = (buffer ? buffer + ' ' : '') + p;
      } else {
        if (buffer) merged.push(buffer);
        buffer = p;
      }
    }
    if (buffer) merged.push(buffer);
    return merged;
  }

  private base64ToArrayBuffer(base64: string): ArrayBuffer {
    const binary = window.atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
  }

  private async resolveSpokenScript(chunkText: string): Promise<string> {
    if (this.readingStyle === 'standard' && !this.interactiveNarration) {
      return chunkText;
    }
    const cacheKey = `${this.langCode}::${this.selectedVoiceURI}::${this.readingStyle}::${this.interactiveNarration}::${chunkText}`;
    const hit = this.scriptCache.get(cacheKey);
    if (hit) return hit;

    try {
      const { narratedText } = await enrichNarrationViaAi({
        text: chunkText,
        langCode: this.langCode,
        voiceName: this.selectedVoiceURI,
        readingStyle: this.readingStyle,
        interactiveNarration: this.interactiveNarration,
      });
      const out = (narratedText || chunkText).trim();
      if (this.scriptCache.size > 40) {
        const firstKey = this.scriptCache.keys().next().value;
        if (firstKey) this.scriptCache.delete(firstKey);
      }
      this.scriptCache.set(cacheKey, out);
      return out;
    } catch {
      return chunkText;
    }
  }

  private async fetchAudioEntry(
    spokenText: string,
    langCode: LanguageCode,
    voice: GeminiVoiceName,
    style: ReadingStyleId,
  ): Promise<CachedAudioEntry> {
    const voiceKey = `${langCode}::${voice}::${style}::${spokenText}`;
    const fallbackKey = `FALLBACK::${langCode}::${spokenText}`;
    const exactHit = this.audioCache.get(voiceKey) || this.audioCache.get(fallbackKey);
    if (exactHit) return exactHit;

    const result = await synthesizeSpeechViaAi({
      text: spokenText,
      langCode,
      voiceName: voice,
      readingStyle: style,
    });
    const arrayBuffer = this.base64ToArrayBuffer(result.audioBase64);
    const blob = new Blob([arrayBuffer], { type: result.mimeType || 'audio/wav' });
    const objectUrl = URL.createObjectURL(blob);
    const voiceSource: 'gemini' | 'fallback' = result.voiceSource === 'gemini' ? 'gemini' : 'fallback';
    const entry: CachedAudioEntry = { objectUrl, arrayBuffer, voiceSource };

    if (this.audioCache.size > 50) {
      const oldestKey = this.audioCache.keys().next().value;
      if (oldestKey) {
        const old = this.audioCache.get(oldestKey);
        if (old?.objectUrl.startsWith('blob:')) URL.revokeObjectURL(old.objectUrl);
        this.audioCache.delete(oldestKey);
      }
    }

    this.audioCache.set(voiceSource === 'gemini' ? voiceKey : fallbackKey, entry);
    return entry;
  }

  private prefetchNextChunk(nextIdx: number, sessionId: number) {
    if (nextIdx >= this.chunks.length || sessionId !== this.playSessionId) return;
    const rawText = this.chunks[nextIdx];
    void this.resolveSpokenScript(rawText)
      .then((spoken) =>
        this.fetchAudioEntry(spoken, this.langCode, this.selectedVoiceURI, this.readingStyle),
      )
      .catch(() => {
        // ignore prefetch errors
      });
  }

  private teardownWebAudioNode() {
    if (this.webAudioTickTimer) {
      window.clearInterval(this.webAudioTickTimer);
      this.webAudioTickTimer = null;
    }
    if (this.activeSource) {
      try {
        this.activeSource.onended = null;
        this.activeSource.stop();
        this.activeSource.disconnect();
      } catch {
        // ignore
      }
      this.activeSource = null;
    }
    if (this.activeGain) {
      try {
        this.activeGain.disconnect();
      } catch {
        // ignore
      }
      this.activeGain = null;
    }
  }

  private async playViaWebAudio(
    entry: CachedAudioEntry,
    sessionId: number,
    offsetSec = 0,
  ): Promise<boolean> {
    if (typeof window === 'undefined') return false;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;

    try {
      if (!this.audioCtx) {
        this.audioCtx = new AudioCtx();
      }
      if (this.audioCtx.state === 'suspended') {
        await this.audioCtx.resume();
      }
      if (sessionId !== this.playSessionId || !this.isPlaying || this.isPaused) return true;

      if (!entry.rawDecodedBuffer) {
        entry.rawDecodedBuffer = await this.audioCtx.decodeAudioData(entry.arrayBuffer.slice(0));
      }
      if (sessionId !== this.playSessionId || !this.isPlaying || this.isPaused) return true;

      this.teardownWebAudioNode();
      this.activeEntry = entry;

      const profile = this.getProfile(this.selectedVoiceURI);
      let decoded = entry.rawDecodedBuffer;

      if (entry.voiceSource !== 'gemini') {
        if (!entry.transformedByVoice) entry.transformedByVoice = new Map();
        const cachedTransformed = entry.transformedByVoice.get(profile.voiceURI);
        if (cachedTransformed) {
          decoded = cachedTransformed;
        } else {
          const pitchRatio = Math.pow(2, profile.pitchSemitones / 12);
          decoded = shiftAudioBufferPitchSOLA(this.audioCtx, entry.rawDecodedBuffer, pitchRatio);
          entry.transformedByVoice.set(profile.voiceURI, decoded);
        }
      }

      const safeOffset = Math.max(0, Math.min(Math.max(0, decoded.duration - 0.05), offsetSec));
      this.webAudioChunkDuration = decoded.duration;
      this.webAudioPauseOffset = safeOffset;

      const source = this.audioCtx.createBufferSource();
      source.buffer = decoded;
      const effectiveSpeed = entry.voiceSource === 'gemini' ? this.rate : this.rate * profile.paceMult;
      source.playbackRate.value = effectiveSpeed;
      // Shift vocal tract formants subtly while SOLA handles primary Male/Female pitch shift
      source.detune.value = entry.voiceSource === 'gemini' ? 0 : profile.formantCents;

      const lowShelf = this.audioCtx.createBiquadFilter();
      lowShelf.type = 'lowshelf';
      lowShelf.frequency.value = profile.lowFreqHz;
      lowShelf.gain.value = entry.voiceSource === 'gemini' ? 0 : profile.lowGainDb;

      const midPeak = this.audioCtx.createBiquadFilter();
      midPeak.type = 'peaking';
      midPeak.frequency.value = profile.midFreqHz;
      midPeak.Q.value = 1.3;
      midPeak.gain.value = entry.voiceSource === 'gemini' ? 0 : profile.midGainDb;

      const highShelf = this.audioCtx.createBiquadFilter();
      highShelf.type = 'highshelf';
      highShelf.frequency.value = 3900;
      highShelf.gain.value = entry.voiceSource === 'gemini' ? 0 : profile.highGainDb;

      const gainNode = this.audioCtx.createGain();
      gainNode.gain.value = this.muted ? 0 : this.volume;

      source.connect(lowShelf);
      lowShelf.connect(midPeak);
      midPeak.connect(highShelf);
      highShelf.connect(gainNode);
      gainNode.connect(this.audioCtx.destination);

      this.activeSource = source;
      this.activeGain = gainNode;
      this.webAudioStartCtxTime = this.audioCtx.currentTime;

      source.onended = () => {
        if (sessionId !== this.playSessionId || !this.isPlaying || this.isPaused) return;
        this.teardownWebAudioNode();
        this.webAudioPauseOffset = 0;
        if (this.currentIndex + 1 < this.chunks.length) {
          void this.speakChunkAt(this.currentIndex + 1, sessionId);
        } else {
          this.stop();
        }
      };

      this.webAudioTickTimer = window.setInterval(() => {
        if (!this.audioCtx || !this.isPlaying || this.isPaused) return;
        const speedMult =
          effectiveSpeed *
          (entry.voiceSource === 'gemini' ? 1 : Math.pow(2, profile.formantCents / 1200));
        const chunkElapsed =
          this.webAudioPauseOffset +
          (this.audioCtx.currentTime - this.webAudioStartCtxTime) * speedMult;
        const perChunkEst = this.totalEstSec / Math.max(1, this.chunks.length);
        const beforeSec = this.currentIndex * perChunkEst;
        this.elapsedSec = Math.min(this.totalEstSec, Math.round(beforeSec + chunkElapsed));
        this.emit();
      }, 250);

      source.start(0, safeOffset);
      return true;
    } catch {
      this.teardownWebAudioNode();
      return false;
    }
  }

  startPlayback(text: string, title = 'Reading Aloud', langCode: LanguageCode = 'en'): boolean {
    const chunks = this.splitChunks(text);
    if (!chunks.length) return false;
    const langObj = LANGUAGES.find((l) => l.code === langCode) || LANGUAGES[0];

    this.stop(true);
    this.playSessionId += 1;
    const sessionId = this.playSessionId;

    this.chunks = chunks;
    this.currentIndex = 0;
    this.title = title;
    this.langCode = langObj.code;
    this.langBcp47 = langObj.bcp47;
    this.isPlaying = true;
    this.isPaused = false;
    this.isLoading = true;
    this.elapsedSec = 0;
    this.webAudioPauseOffset = 0;
    this.currentLiveCaption = chunks[0];
    const words = text.split(/\s+/).length;
    this.totalEstSec = Math.max(4, Math.round(words / 2.1 / this.rate));

    this.emit();
    void this.speakChunkAt(0, sessionId);
    return true;
  }

  private async speakChunkAt(index: number, sessionId: number, startOffsetSec = 0) {
    if (sessionId !== this.playSessionId) return;
    if (index >= this.chunks.length) {
      this.stop();
      return;
    }

    this.currentIndex = index;
    this.isLoading = true;
    this.emit();

    const rawChunk = this.chunks[index];

    try {
      const spokenText = await this.resolveSpokenScript(rawChunk);
      if (sessionId !== this.playSessionId || !this.isPlaying || this.isPaused) return;
      this.currentLiveCaption = spokenText;

      const entry = await this.fetchAudioEntry(
        spokenText,
        this.langCode,
        this.selectedVoiceURI,
        this.readingStyle,
      );
      if (sessionId !== this.playSessionId || !this.isPlaying || this.isPaused) return;

      this.isLoading = false;
      this.emit();

      const webAudioOk = await this.playViaWebAudio(entry, sessionId, startOffsetSec);
      if (webAudioOk) {
        this.prefetchNextChunk(index + 1, sessionId);
        return;
      }

      if (this.audioEl) {
        this.audioEl.pause();
        this.audioEl.src = entry.objectUrl;
        this.audioEl.playbackRate = this.rate;
        this.audioEl.volume = this.muted ? 0 : this.volume;
        await this.audioEl.play();
        this.prefetchNextChunk(index + 1, sessionId);
      }
    } catch (err) {
      if (sessionId !== this.playSessionId) return;
      this.isLoading = false;
      this.emit();
      const msg = err instanceof Error ? err.message : 'Voice synthesis failed';
      this.speakWithBrowserFallback(this.currentLiveCaption || rawChunk, sessionId, msg);
    }
  }

  private speakWithBrowserFallback(chunkText: string, sessionId: number, upstreamError?: string) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      this.emitError(upstreamError || 'Audio playback unavailable in this browser.');
      this.stop();
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const voices = window.speechSynthesis.getVoices();
      const prefix = this.langBcp47.split('-')[0].toLowerCase();
      const matchingVoices = voices.filter(
        (v) =>
          v.lang.toLowerCase() === this.langBcp47.toLowerCase() ||
          v.lang.toLowerCase().startsWith(prefix),
      );
      const profile = this.getProfile(this.selectedVoiceURI);
      const maleHints = ['male', 'david', 'mark', 'daniel', 'rishi', 'prabhat', 'madhur', 'george', 'alex', 'guy', 'james', 'ravi'];
      const femaleHints = ['female', 'zira', 'samantha', 'heera', 'swara', 'neerja', 'hazel', 'susan', 'aria', 'jenny', 'veena', 'kalpana'];
      const genderedVoices = matchingVoices.filter((v) => {
        const lower = v.name.toLowerCase();
        return profile.gender === 'Male'
          ? maleHints.some((h) => lower.includes(h))
          : femaleHints.some((h) => lower.includes(h));
      });
      const pool = genderedVoices.length ? genderedVoices : matchingVoices;
      const voiceIdx = Math.max(
        0,
        VOICE_PROFILES.findIndex((p) => p.voiceURI === this.selectedVoiceURI),
      );
      const match = pool.length ? pool[voiceIdx % pool.length] : undefined;

      if (!match && prefix !== 'en') {
        this.emitError(
          upstreamError ||
            `Could not synthesize ${this.langBcp47} voice. Please try again in a moment.`,
        );
        this.stop();
        return;
      }

      const utter = new SpeechSynthesisUtterance(chunkText);
      utter.lang = this.langBcp47;
      utter.rate = this.rate * profile.paceMult;
      utter.pitch = Math.max(0.45, Math.min(1.6, 1 + profile.pitchSemitones / 14));
      utter.volume = this.muted ? 0 : this.volume;
      if (match) utter.voice = match;

      if (this.fallbackTimer) window.clearInterval(this.fallbackTimer);
      this.fallbackTimer = window.setInterval(() => {
        if (this.isPlaying && !this.isPaused) {
          this.elapsedSec = Math.min(this.totalEstSec, this.elapsedSec + 1);
          this.emit();
        }
      }, 1000);

      utter.onend = () => {
        if (this.fallbackTimer) {
          window.clearInterval(this.fallbackTimer);
          this.fallbackTimer = null;
        }
        if (sessionId === this.playSessionId && this.isPlaying && !this.isPaused) {
          if (this.currentIndex + 1 < this.chunks.length) {
            void this.speakChunkAt(this.currentIndex + 1, sessionId);
          } else {
            this.stop();
          }
        }
      };

      utter.onerror = () => {
        if (this.fallbackTimer) {
          window.clearInterval(this.fallbackTimer);
          this.fallbackTimer = null;
        }
        this.emitError(upstreamError || 'Audio playback failed.');
        this.stop();
      };

      window.speechSynthesis.speak(utter);
    } catch {
      this.emitError(upstreamError || 'Audio playback failed.');
      this.stop();
    }
  }

  playOrResume(defaultText?: string, defaultTitle = 'Overview Summary', defaultLang: LanguageCode = 'en') {
    if (!this.chunks.length) {
      if (defaultText) {
        this.startPlayback(defaultText, defaultTitle, defaultLang);
      }
      return;
    }
    if (this.isPaused) {
      this.isPaused = false;
      this.isPlaying = true;
      if (this.activeEntry) {
        this.playSessionId += 1;
        void this.playViaWebAudio(this.activeEntry, this.playSessionId, this.webAudioPauseOffset);
      } else if (this.audioEl && this.audioEl.src) {
        this.audioEl.playbackRate = this.rate;
        this.audioEl.volume = this.muted ? 0 : this.volume;
        void this.audioEl.play().catch(() => {
          void this.speakChunkAt(this.currentIndex, this.playSessionId);
        });
      } else {
        this.playSessionId += 1;
        void this.speakChunkAt(this.currentIndex, this.playSessionId);
      }
      this.emit();
    } else if (!this.isPlaying) {
      this.playSessionId += 1;
      this.isPlaying = true;
      this.isPaused = false;
      this.webAudioPauseOffset = 0;
      void this.speakChunkAt(this.currentIndex, this.playSessionId);
      this.emit();
    }
  }

  pause() {
    if (!this.isPlaying && !this.isLoading) return;
    if (this.audioCtx && this.activeSource && this.activeEntry) {
      const profile = this.getProfile(this.selectedVoiceURI);
      const speedMult =
        this.rate *
        (this.activeEntry.voiceSource === 'gemini'
          ? 1
          : profile.paceMult * Math.pow(2, profile.formantCents / 1200));
      this.webAudioPauseOffset = Math.min(
        Math.max(0, this.webAudioChunkDuration - 0.1),
        this.webAudioPauseOffset + (this.audioCtx.currentTime - this.webAudioStartCtxTime) * speedMult,
      );
    }
    this.isPaused = true;
    this.isPlaying = false;
    this.isLoading = false;
    this.teardownWebAudioNode();
    if (this.audioEl) {
      this.audioEl.pause();
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.pause();
      } catch {
        // ignore
      }
    }
    this.emit();
  }

  stop(silent = false) {
    this.playSessionId += 1;
    this.isPlaying = false;
    this.isPaused = false;
    this.isLoading = false;
    this.currentIndex = 0;
    this.elapsedSec = 0;
    this.webAudioPauseOffset = 0;
    this.currentLiveCaption = '';
    this.activeEntry = null;
    this.teardownWebAudioNode();
    if (this.fallbackTimer) {
      window.clearInterval(this.fallbackTimer);
      this.fallbackTimer = null;
    }
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.removeAttribute('src');
      this.audioEl.load();
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    if (!silent) this.emit();
  }

  seekRelative(delta: number) {
    if (!this.chunks.length) return;
    const target = Math.max(0, Math.min(this.chunks.length - 1, this.currentIndex + delta));
    this.elapsedSec = Math.round((target / this.chunks.length) * this.totalEstSec);
    this.webAudioPauseOffset = 0;
    if (this.isPlaying || this.isPaused) {
      this.playSessionId += 1;
      this.isPlaying = true;
      this.isPaused = false;
      void this.speakChunkAt(target, this.playSessionId);
    } else {
      this.currentIndex = target;
      this.emit();
    }
  }

  scrubTo(percent: number) {
    if (!this.chunks.length) return;
    const pct = Math.max(0, Math.min(1, percent / 100));
    if (this.chunks.length === 1 && this.activeEntry && this.webAudioChunkDuration > 0) {
      const targetOffset = pct * this.webAudioChunkDuration;
      this.webAudioPauseOffset = targetOffset;
      this.elapsedSec = Math.round(pct * this.totalEstSec);
      if (this.isPlaying) {
        this.playSessionId += 1;
        void this.playViaWebAudio(this.activeEntry, this.playSessionId, targetOffset);
      } else {
        this.emit();
      }
      return;
    }
    if (this.chunks.length === 1 && this.audioEl && Number.isFinite(this.audioEl.duration) && this.audioEl.duration > 0) {
      this.audioEl.currentTime = pct * this.audioEl.duration;
      this.elapsedSec = Math.round(this.audioEl.currentTime);
      this.emit();
      return;
    }
    const target = Math.min(this.chunks.length - 1, Math.floor(pct * this.chunks.length));
    this.elapsedSec = Math.round(pct * this.totalEstSec);
    this.webAudioPauseOffset = 0;
    if (this.isPlaying || this.isPaused) {
      this.playSessionId += 1;
      this.isPlaying = true;
      this.isPaused = false;
      void this.speakChunkAt(target, this.playSessionId);
    } else {
      this.currentIndex = target;
      this.emit();
    }
  }

  setRate(rate: number) {
    this.rate = rate || 1.0;
    if (this.activeSource) {
      const profile = this.getProfile(this.selectedVoiceURI);
      this.activeSource.playbackRate.value =
        this.activeEntry?.voiceSource === 'gemini' ? this.rate : this.rate * profile.paceMult;
    }
    if (this.audioEl) {
      this.audioEl.playbackRate = this.rate;
    }
    this.emit();
  }

  setVoice(uri: string) {
    this.selectedVoiceURI = (uri || 'Fenrir') as GeminiVoiceName;
    if (this.isPlaying || (this.isPaused && this.chunks.length)) {
      this.isPaused = false;
      this.isPlaying = true;
      this.playSessionId += 1;
      this.webAudioPauseOffset = 0;
      void this.speakChunkAt(this.currentIndex, this.playSessionId);
    } else {
      this.emit();
    }
  }

  setReadingStyle(style: ReadingStyleId) {
    this.readingStyle = style;
    if (this.isPlaying || (this.isPaused && this.chunks.length)) {
      this.isPaused = false;
      this.isPlaying = true;
      this.playSessionId += 1;
      this.webAudioPauseOffset = 0;
      void this.speakChunkAt(this.currentIndex, this.playSessionId);
    } else {
      this.emit();
    }
  }

  setInteractiveNarration(enabled: boolean) {
    this.interactiveNarration = enabled;
    if (this.isPlaying || (this.isPaused && this.chunks.length)) {
      this.isPaused = false;
      this.isPlaying = true;
      this.playSessionId += 1;
      this.webAudioPauseOffset = 0;
      void this.speakChunkAt(this.currentIndex, this.playSessionId);
    } else {
      this.emit();
    }
  }

  setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    this.muted = this.volume === 0;
    if (this.activeGain) {
      this.activeGain.gain.value = this.muted ? 0 : this.volume;
    }
    if (this.audioEl) {
      this.audioEl.volume = this.muted ? 0 : this.volume;
    }
    this.emit();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.activeGain) {
      this.activeGain.gain.value = this.muted ? 0 : this.volume;
    }
    if (this.audioEl) {
      this.audioEl.volume = this.muted ? 0 : this.volume;
    }
    this.emit();
  }
}

export const audioEngine = new AudioPlaybackController();

export function formatSeconds(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mins = String(Math.floor(s / 60)).padStart(2, '0');
  const secs = String(s % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionResultEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface SpeechRecognitionResultEvent {
  resultIndex: number;
  results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
}

let activeRecognition: SpeechRecognitionInstance | null = null;
let activeMediaRecorder: MediaRecorder | null = null;
let activeMediaStream: MediaStream | null = null;

export function stopActiveSpeechRecognition() {
  if (activeRecognition) {
    try {
      activeRecognition.stop();
    } catch {
      // ignore
    }
    activeRecognition = null;
  }
  if (activeMediaRecorder && activeMediaRecorder.state !== 'inactive') {
    try {
      activeMediaRecorder.stop();
    } catch {
      // ignore
    }
  }
}

function cleanupMediaStream() {
  if (activeMediaStream) {
    activeMediaStream.getTracks().forEach((t) => t.stop());
    activeMediaStream = null;
  }
  activeMediaRecorder = null;
}

async function startGeminiAudioCapture(
  langCode: LanguageCode,
  callbacks: {
    onResult: (transcript: string, isFinal: boolean) => void;
    onEnd: () => void;
    onError: (msg: string) => void;
  },
) {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
    callbacks.onError('Microphone capture is not supported in this browser.');
    callbacks.onEnd();
    return;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    activeMediaStream = stream;
    const chunks: BlobPart[] = [];
    const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4';
    const recorder = new MediaRecorder(stream, { mimeType });
    activeMediaRecorder = recorder;

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    recorder.onstop = async () => {
      const blob = new Blob(chunks, { type: mimeType });
      cleanupMediaStream();
      if (blob.size < 200) {
        callbacks.onEnd();
        return;
      }
      try {
        const reader = new FileReader();
        const base64 = await new Promise<string>((resolve, reject) => {
          reader.onload = () => {
            const res = typeof reader.result === 'string' ? reader.result : '';
            resolve(res.includes(',') ? res.split(',')[1] : '');
          };
          reader.onerror = () => reject(new Error('Failed to read audio buffer'));
          reader.readAsDataURL(blob);
        });
        const transcript = await transcribeAudioViaAi({ audioBase64: base64, mimeType, langCode });
        if (transcript.trim()) {
          callbacks.onResult(transcript.trim(), true);
        } else {
          callbacks.onError('No speech detected. Please speak clearly and try again.');
        }
      } catch (err) {
        callbacks.onError(err instanceof Error ? err.message : 'Transcription failed.');
      } finally {
        callbacks.onEnd();
      }
    };

    recorder.start();
  } catch {
    cleanupMediaStream();
    callbacks.onError('Microphone permission denied or unavailable. Check browser permissions or type directly.');
    callbacks.onEnd();
  }
}

export function startSpeechDictation(
  langCode: LanguageCode,
  callbacks: {
    onResult: (transcript: string, isFinal: boolean) => void;
    onEnd: () => void;
    onError: (msg: string) => void;
  },
) {
  const langObj = LANGUAGES.find((l) => l.code === langCode) || LANGUAGES[0];
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  };
  const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

  // Prefer Gemini neural transcription via MediaRecorder for regional/non-EN languages or if Web Speech API fails
  if (!SpeechRec || (langCode !== 'en' && langCode !== 'hi')) {
    void startGeminiAudioCapture(langCode, callbacks);
    return;
  }

  try {
    const recognition = new SpeechRec();
    recognition.lang = langObj.bcp47;
    recognition.interimResults = true;
    recognition.continuous = false;
    activeRecognition = recognition;
    let receivedTranscript = false;

    recognition.onresult = (event) => {
      let transcript = '';
      let isFinal = false;
      for (let i = event.resultIndex; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
        if (event.results[i].isFinal) isFinal = true;
      }
      if (transcript.trim()) {
        receivedTranscript = true;
        callbacks.onResult(transcript.trim(), isFinal);
      }
    };

    recognition.onerror = (ev) => {
      activeRecognition = null;
      if (
        !receivedTranscript &&
        (ev.error === 'network' || ev.error === 'language-not-supported' || ev.error === 'service-not-allowed')
      ) {
        void startGeminiAudioCapture(langCode, callbacks);
        return;
      }
      callbacks.onError('Microphone unavailable or permission denied — check permissions or type directly.');
      callbacks.onEnd();
    };

    recognition.onend = () => {
      activeRecognition = null;
      callbacks.onEnd();
    };

    recognition.start();
  } catch {
    activeRecognition = null;
    void startGeminiAudioCapture(langCode, callbacks);
  }
}
