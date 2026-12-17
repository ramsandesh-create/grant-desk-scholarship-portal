import { LANGUAGES } from '../data/languages';
import { translateBatchViaAi } from '../services/aiService';
import type { LanguageCode } from '../types/scholarship';

const originalTextMap = new WeakMap<Text, string>();
const memoryCache = new Map<string, string>();
const STORAGE_CACHE_KEY = 'grantdesk_dom_tx_cache_v1';

let storageLoaded = false;
function ensureCacheLoaded() {
  if (storageLoaded || typeof window === 'undefined') return;
  storageLoaded = true;
  try {
    const raw = localStorage.getItem(STORAGE_CACHE_KEY);
    if (!raw) return;
    const obj = JSON.parse(raw) as Record<string, string>;
    Object.entries(obj).forEach(([k, v]) => {
      if (typeof v === 'string' && v.trim()) {
        memoryCache.set(k, v);
      }
    });
  } catch {
    // ignore
  }
}

function persistCache() {
  if (typeof window === 'undefined') return;
  try {
    const obj: Record<string, string> = {};
    const entries = Array.from(memoryCache.entries()).slice(-500);
    for (const [k, v] of entries) {
      obj[k] = v;
    }
    localStorage.setItem(STORAGE_CACHE_KEY, JSON.stringify(obj));
  } catch {
    // ignore quota
  }
}

function shouldSkipElement(el: Element | null): boolean {
  if (!el) return true;
  if (
    el.closest('[data-no-translate="true"]') ||
    el.closest('script, style, noscript, code, pre, select, option, textarea, input, svg')
  ) {
    return true;
  }
  return false;
}

function hasTranslatableLetters(text: string): boolean {
  const clean = text.trim();
  if (clean.length < 2) return false;
  // Skip pure numbers, currency figures, punctuation, or URLs
  if (/^[\d\s₹$€%.,:/+\-–—()[\]|•✓✕★]+$/.test(clean)) return false;
  if (/^https?:\/\//i.test(clean)) return false;
  // Needs at least 2 ASCII letters (meaning English text left untranslated by static UI_STRINGS)
  return /[a-zA-Z]{2,}/.test(clean);
}

export async function translateEntireDomPage(
  root: HTMLElement | null,
  targetLang: LanguageCode,
): Promise<void> {
  if (!root || typeof window === 'undefined') return;
  ensureCacheLoaded();

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const textNodes: Text[] = [];
  let node = walker.nextNode();
  while (node) {
    const textNode = node as Text;
    if (!shouldSkipElement(textNode.parentElement)) {
      const currentVal = textNode.nodeValue || '';
      if (currentVal.trim()) {
        if (!originalTextMap.has(textNode)) {
          originalTextMap.set(textNode, currentVal);
        }
        textNodes.push(textNode);
      }
    }
    node = walker.nextNode();
  }

  // Restore clean English whenever switching back to 'en'
  if (targetLang === 'en') {
    for (const tn of textNodes) {
      const orig = originalTextMap.get(tn);
      if (orig && tn.nodeValue !== orig) {
        tn.nodeValue = orig;
      }
    }
    return;
  }

  const missingSet = new Set<string>();
  const pendingNodes: Array<{ tn: Text; orig: string; trimmed: string }> = [];

  for (const tn of textNodes) {
    const orig = originalTextMap.get(tn) ?? tn.nodeValue ?? '';
    const trimmed = orig.trim();
    if (!hasTranslatableLetters(trimmed)) {
      continue;
    }
    const cacheKey = `${targetLang}::${trimmed}`;
    const cached = memoryCache.get(cacheKey);
    if (cached) {
      const leading = orig.match(/^\s*/)?.[0] || '';
      const trailing = orig.match(/\s*$/)?.[0] || '';
      const nextVal = `${leading}${cached}${trailing}`;
      if (tn.nodeValue !== nextVal) {
        tn.nodeValue = nextVal;
      }
    } else {
      pendingNodes.push({ tn, orig, trimmed });
      missingSet.add(trimmed);
    }
  }

  const uniqueMissing = Array.from(missingSet);
  if (!uniqueMissing.length) return;

  const langObj = LANGUAGES.find((l) => l.code === targetLang);
  const targetLangName = langObj?.label || targetLang;

  // Batch translate up to 45 strings per chunk
  const chunkSize = 45;
  for (let i = 0; i < uniqueMissing.length; i += chunkSize) {
    const batch = uniqueMissing.slice(i, i + chunkSize);
    try {
      const translatedBatch = await translateBatchViaAi(batch, targetLang, targetLangName);
      batch.forEach((src, idx) => {
        const out = (translatedBatch[idx] || '').trim();
        if (out && (out !== src || targetLang === 'es' || targetLang === 'fr')) {
          memoryCache.set(`${targetLang}::${src}`, out);
        }
      });
      persistCache();
    } catch {
      // keep English cleanly if network fails
    }
  }

  // Apply freshly fetched translations
  for (const item of pendingNodes) {
    const translated = memoryCache.get(`${targetLang}::${item.trimmed}`);
    if (translated) {
      const leading = item.orig.match(/^\s*/)?.[0] || '';
      const trailing = item.orig.match(/\s*$/)?.[0] || '';
      const nextVal = `${leading}${translated}${trailing}`;
      if (item.tn.nodeValue !== nextVal) {
        item.tn.nodeValue = nextVal;
      }
    }
  }
}
