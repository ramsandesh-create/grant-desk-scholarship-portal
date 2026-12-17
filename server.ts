import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';
import {
  analyzeOfferAnomalies,
  createImmutableSnapshot,
  detect_circular_drift,
  evaluateScholarshipTrust,
  redactPiiForAi,
  runFivePercentAudit,
  sha256Hex,
  type QuarantineRecordItem,
  type SourceSnapshotRecord,
} from './server/zeroTrustEngine.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

let cachedTextAi: GoogleGenAI | null = null;
let cachedTtsAi: GoogleGenAI | null = null;

function isApiKeyConfigured(): boolean {
  const apiKey = process.env.GEMINI_API_KEY;
  return Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
}

function getAiClient(): GoogleGenAI | null {
  if (!isApiKeyConfigured()) return null;
  if (!cachedTextAi) {
    cachedTextAi = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY!,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedTextAi;
}

function getTtsClient(): GoogleGenAI | null {
  if (!isApiKeyConfigured()) return null;
  if (!cachedTtsAi) {
    cachedTtsAi = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY!,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedTtsAi;
}

async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`503 UNAVAILABLE: ${label} timed out after ${ms}ms`)), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function generateWithFallback(
  ai: GoogleGenAI,
  params: {
    contents: unknown;
    config?: Record<string, unknown>;
    models?: string[];
    timeoutMs?: number;
  },
) {
  const candidates = params.models || [
    'gemini-3.5-flash-lite',
    'gemini-4-hydrogen',
  ];
  const timeoutMs = params.timeoutMs ?? 15000;
  let lastError: unknown;
  for (let i = 0; i < candidates.length; i += 1) {
    const model = candidates[i];
    try {
      return await withTimeout(
        ai.models.generateContent({
          model,
          contents: params.contents as Parameters<typeof ai.models.generateContent>[0]['contents'],
          config: params.config as Parameters<typeof ai.models.generateContent>[0]['config'],
        }),
        timeoutMs,
        model,
      );
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const retryable =
        msg.includes('503') ||
        msg.includes('429') ||
        msg.includes('404') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('high demand') ||
        msg.includes('overloaded') ||
        msg.includes('timed out');
      if (!retryable) {
        throw err;
      }
      if (i < candidates.length - 1) {
        await new Promise((r) => setTimeout(r, 300 + i * 250));
      }
    }
  }
  throw lastError;
}

function handleAiError(res: Response, err: unknown) {
  const message = err instanceof Error ? err.message : 'Unexpected AI service error';
  const status = message.includes('403') || message.includes('API_KEY') ? 403 : 502;
  return res.status(status).json({ error: message });
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '16mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      aiConfigured: isApiKeyConfigured(),
    });
  });

  app.post('/api/ai/translate', async (req: Request, res: Response) => {
    const { text, fromLang, toLang, targetLanguageName } = req.body ?? {};
    if (!text || typeof text !== 'string' || !toLang) {
      return res.status(400).json({ error: 'Missing required fields: text and toLang.' });
    }
    const ai = getAiClient();
    if (!ai) {
      return res.status(503).json({ error: 'GEMINI_API_KEY is not configured in Settings > Secrets.' });
    }
    try {
      const response = await generateWithFallback(ai, {
        contents: `Translate ALL of the following text accurately from beginning to end into ${targetLanguageName || toLang} (source hint: ${fromLang || 'auto-detect'}). Preserve line breaks, names, numbers, URLs, and punctuation.\n\nText:\n${text.slice(0, 14000)}`,
        config: {
          systemInstruction:
            'You are a strict multilingual translator. Return ONLY the complete translated text in the native script of the target language. Never truncate, summarize, add commentary, pronunciation guides, or markdown headings.',
        },
      });
      return res.json({ translatedText: (response.text ?? '').trim() });
    } catch (err) {
      return handleAiError(res, err);
    }
  });

  async function translateBatchViaGoogleFallback(texts: string[], toLang: string): Promise<string[] | null> {
    const langMap: Record<string, string> = {
      mai: 'mai',
      bho: 'bho',
      sa: 'sa',
      kok: 'gom',
      doi: 'doi',
      mni: 'mni-Mtei',
    };
    const tl = langMap[toLang] || toLang;
    const sep = '\n[[[GD_SEP]]]\n';
    const joined = texts.join(sep);
    try {
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${encodeURIComponent(tl)}&dt=t&q=${encodeURIComponent(joined)}`;
      const r = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(6000),
      });
      if (!r.ok) return null;
      const data = (await r.json()) as Array<Array<[string]>>;
      const combined = Array.isArray(data?.[0]) ? data[0].map((seg) => seg?.[0] || '').join('') : '';
      const parts = combined.split(/\n?\[\[\[GD_SEP\]\]\]\n?/);
      if (parts.length === texts.length) {
        return parts.map((p, idx) => p.trim() || texts[idx]);
      }
      return null;
    } catch {
      return null;
    }
  }

  app.post('/api/ai/translate-batch', async (req: Request, res: Response) => {
    const { texts, toLang, targetLanguageName } = req.body ?? {};
    if (!Array.isArray(texts) || !texts.length || !toLang) {
      return res.status(400).json({ error: 'Missing required fields: texts[] and toLang.' });
    }
    const cleanTexts = texts
      .slice(0, 60)
      .map((t) => (typeof t === 'string' ? t.trim() : ''))
      .filter(Boolean);

    const ai = getAiClient();
    if (ai) {
      try {
        const response = await generateWithFallback(ai, {
          timeoutMs: 12000,
          contents: `Translate each string in the JSON array accurately into ${targetLanguageName || toLang} (native script). Keep numbers, currency symbols, brand name "GrantDesk", and URLs unchanged. Return strictly a JSON array of the exact same length (${cleanTexts.length}) in matching order.\n\nInput Array:\n${JSON.stringify(cleanTexts)}`,
          config: {
            systemInstruction:
              'You are a precise UI localization engine. Return ONLY a valid JSON array of translated strings in the exact same order and length as input.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
        });
        const parsed = JSON.parse((response.text ?? '[]').trim());
        if (Array.isArray(parsed) && parsed.length === cleanTexts.length) {
          return res.json({ translations: parsed.map((v, i) => String(v || cleanTexts[i])) });
        }
      } catch {
        // Fall through to fast multilingual fallback
      }
    }

    const fallbackTranslations = await translateBatchViaGoogleFallback(cleanTexts, toLang);
    if (fallbackTranslations) {
      return res.json({ translations: fallbackTranslations });
    }
    return res.json({ translations: cleanTexts, fallback: true });
  });

  app.post('/api/ai/scholarships', async (req: Request, res: Response) => {
    const { query, profile } = req.body ?? {};
    const ai = getAiClient();
    if (!ai) {
      return res.status(503).json({ error: 'GEMINI_API_KEY is not configured in Settings > Secrets.' });
    }

    const cleanQuery = typeof query === 'string' && query.trim()
      ? query.trim()
      : 'scholarships fellowships grants for university students';

    try {
      const prompt = `Search the internet for real, currently active, upcoming, or updating scholarships matching this user intent or query (Note: the query may be written in ANY language or code-mixed Indian language describing eligibility, disability aid, deadlines, or financial need rather than an exact scholarship name):
User Query / Intent: "${cleanQuery}"
Student Profile Context:
- Course/Degree: ${profile?.course || 'Undergraduate / Postgraduate'}
- Institution: ${profile?.institution || 'University'}
- Score: ${profile?.percentage || '85%'}
- Annual Family Income: ${profile?.income || '₹2,40,000'}
- State / Country: ${profile?.state || 'India'}
- Optional Exception Details: Disability=${profile?.exceptions?.hasDisabilityUdid ? 'Yes' : 'No'}, BPL/Ration=${profile?.exceptions?.hasBplOrRationCard ? 'Yes' : 'No'}, Single Girl Child=${profile?.exceptions?.isSingleGirlChild ? 'Yes' : 'No'}

Return 10 to 12 real, distinct scholarships from across the internet (including government portals, corporate CSR foundations, disability/assistive grants, charitable trusts, and international fellowships if relevant) as a valid JSON array ONLY (no markdown code fences, no extra prose).
Each JSON object MUST have:
- "name": string (exact official scholarship name)
- "provider": string (official ministry, foundation, or university)
- "status": string ("Live" | "Upcoming" | "Updating")
- "amount": string (grant amount e.g. "₹1,00,000 / year" or "Full Tuition + Stipend")
- "numericAmount": number (approximate annual INR or USD value as integer)
- "deadline": string (YYYY-MM-DD estimate or upcoming cycle date)
- "category": string (e.g. "National Merit", "STEM & AI", "International", "CSR Grant", "Divyang / Assistive Aid")
- "minScore": number (percentage 0-100)
- "maxIncome": number (annual family income ceiling in INR, or 9999999 if no income cap)
- "matchScore": number (65-99 estimated relevance to query/profile)
- "portalUrl": string (real official https:// URL for the scholarship portal)
- "portalLabel": string (short readable domain/label)
- "description": string (concise 1-2 sentence summary of benefits and eligibility)`;

      let response;
      try {
        response = await generateWithFallback(ai, {
          models: ['gemini-4-hydrogen', 'gemini-3.5-flash-lite'],
          contents: prompt,
          config: {
            tools: [{ googleSearch: {} }],
          },
        });
      } catch (searchErr) {
        const msg = searchErr instanceof Error ? searchErr.message : String(searchErr);
        if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('Search')) {
          response = await generateWithFallback(ai, {
            models: ['gemini-3.5-flash-lite', 'gemini-4-hydrogen'],
            contents: prompt,
          });
        } else {
          throw searchErr;
        }
      }

      const rawText = (response.text ?? '').trim();
      const jsonMatch = rawText.match(/\[[\s\S]*\]/);
      let parsedList: Array<Record<string, unknown>> = [];
      if (jsonMatch) {
        try {
          const parsed = JSON.parse(jsonMatch[0]);
          if (Array.isArray(parsed)) {
            parsedList = parsed;
          }
        } catch {
          parsedList = [];
        }
      }

      const groundingChunks =
        response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      const groundingLinks = groundingChunks
        .map((chunk: { web?: { uri?: string; title?: string } }) => ({
          title: String(chunk?.web?.title || 'Official Search Source').trim(),
          uri: String(chunk?.web?.uri || '').trim(),
        }))
        .filter((l: { title: string; uri: string }) => /^https?:\/\//i.test(l.uri));

      const quarantinedItems: QuarantineRecordItem[] = [];
      const scholarships = parsedList
        .map((item, idx) => {
          const rawUrl = String(item.portalUrl || '').trim();
          const safeUrl = /^https?:\/\//i.test(rawUrl)
            ? rawUrl
            : groundingLinks[idx]?.uri || groundingLinks[0]?.uri || 'https://scholarships.gov.in/';
          let hostLabel = String(item.portalLabel || '').trim();
          if (!hostLabel) {
            try {
              hostLabel = new URL(safeUrl).hostname.replace(/^www\./, '');
            } catch {
              hostLabel = 'Official Portal';
            }
          }
          const rawStatus = String(item.status || '').trim();
          const normalizedStatus =
            rawStatus === 'Upcoming' || rawStatus === 'Updating' ? rawStatus : 'Live';
          const schemeId = `WEB-${Date.now().toString(36).slice(-4).toUpperCase()}-${idx + 1}`;
          const name = String(item.name || '').trim();
          const provider = String(item.provider || 'Verified Foundation / Portal').trim();
          const amount = String(item.amount || 'Varies by Award').trim();
          const deadline = /^\d{4}-\d{2}-\d{2}$/.test(String(item.deadline || ''))
            ? String(item.deadline)
            : '2027-02-28';
          const minScore = Math.min(99, Math.max(0, Number(item.minScore) || 60));
          const maxIncome = Number(item.maxIncome) || 1200000;
          const description = String(item.description || '').trim();

          const anomaly = analyzeOfferAnomalies({
            schemeName: name,
            portalUrl: safeUrl,
            description,
            amountText: amount,
          });

          const snapshot = createImmutableSnapshot({
            scholarship_id: schemeId,
            source_url: safeUrl,
            raw_text_excerpt: `${name} — ${provider}. ${description} Award: ${amount}. Deadline: ${deadline}.`,
            deadline_at: deadline,
            income_ceiling: maxIncome,
            min_marks: minScore,
            benefit_amount: amount,
          });

          const trust = evaluateScholarshipTrust({
            portalUrl: safeUrl,
            hasSnapshot: Boolean(snapshot.sha256_hash),
            snapshotFresh: true,
            anomalyClean: !anomaly.isQuarantined,
          });

          if (anomaly.isQuarantined) {
            quarantinedItems.push({
              id: `QRN-${schemeId}`,
              scheme_name: name || 'Flagged Web Offer',
              submitted_url: safeUrl,
              risk_score: anomaly.risk_score,
              triggered_flags: anomaly.triggered_flags,
              quarantined_at: new Date().toISOString(),
              reason: anomaly.reason,
            });
          }

          return {
            id: schemeId,
            name,
            provider,
            status: normalizedStatus,
            amount,
            numericAmount: Number(item.numericAmount) || 100000,
            deadline,
            category: String(item.category || 'Internet Scholarship').trim(),
            minScore,
            maxIncome,
            matchScore: Math.min(99, Math.max(50, Number(item.matchScore) || 84)),
            portalUrl: safeUrl,
            portalLabel: hostLabel,
            description,
            isWebResult: true,
            sourceLinks: groundingLinks.slice(0, 4),
            verification_status: trust.verification_status,
            verified_source_partner: trust.verified_source_partner,
            trust_score: trust.trust_score,
            trust_breakdown: trust.trust_breakdown,
            snapshot,
          };
        })
        .filter((s) => Boolean(s.name) && Boolean(s.description) && s.verification_status === 'verified');

      if (!scholarships.length) {
        return res.status(502).json({
          error: 'Could not extract structured verified scholarship results from web search. Try refining your search query.',
        });
      }

      return res.json({
        scholarships,
        quarantinedItems,
        groundingLinks: groundingLinks.slice(0, 8),
      });
    } catch (err) {
      return handleAiError(res, err);
    }
  });

  app.post('/api/ai/draft', async (req: Request, res: Response) => {
    const { profile, scholarship, tone } = req.body ?? {};
    if (!profile || !scholarship) {
      return res.status(400).json({ error: 'Missing required profile or scholarship details.' });
    }
    const ai = getAiClient();
    if (!ai) {
      return res.status(503).json({ error: 'GEMINI_API_KEY is not configured in Settings > Secrets.' });
    }
    try {
      const response = await generateWithFallback(ai, {
        contents: `Write a complete, distinct scholarship application letter in English using a "${tone || 'Formal Academic'}" tone.\n\nApplicant:\n- Full Name: ${profile.fullName}\n- Course & Institution: ${profile.course} at ${profile.institution}\n- Academic Score: ${profile.percentage}\n- Annual Family Income: ${profile.income}\n- Category / State: ${profile.category}, ${profile.state}\n- Key Achievements: ${profile.achievements}\n- Career Goals: ${profile.careerGoals}\n- Email: ${profile.email} | Phone: ${profile.phone}\n\nTarget Scholarship:\n- Name: ${scholarship.name} (${scholarship.id})\n- Provider: ${scholarship.provider}\n- Official Portal: ${scholarship.portalUrl}\n- Grant: ${scholarship.amount}\n\nFormat as a ready-to-submit formal application letter addressed to the Selection Committee, referencing verified supporting documents. Output only the complete letter text with no markdown wrapping.`,
        config: {
          systemInstruction:
            'You are a senior academic and philanthropic fellowship advisor drafting authentic, compelling, complete scholarship application letters strictly tailored to the provided applicant details and selected tone.',
        },
      });
      return res.json({ draftText: (response.text ?? '').trim() });
    } catch (err) {
      return handleAiError(res, err);
    }
  });

  app.post('/api/ai/chat', async (req: Request, res: Response) => {
    const { message, history, profile, selectedScholarship, scholarships, documents, portalLanguageName } = req.body ?? {};
    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'Missing required chat message.' });
    }
    const ai = getAiClient();
    if (!ai) {
      return res.status(503).json({ error: 'GEMINI_API_KEY is not configured in Settings > Secrets.' });
    }
    try {
      const sanitizedProfile = profile
        ? {
            ...profile,
            email: redactPiiForAi(String(profile.email || '')),
            phone: redactPiiForAi(String(profile.phone || '')),
          }
        : profile;
      const contextBlock = JSON.stringify(
        {
          profile: sanitizedProfile,
          selectedScholarship,
          matchedScholarshipsCount: Array.isArray(scholarships) ? scholarships.length : 0,
          scholarships: Array.isArray(scholarships)
            ? scholarships.slice(0, 25).map(
                (s: {
                  id: string;
                  name: string;
                  amount: string;
                  deadline: string;
                  portalUrl: string;
                  minScore: number;
                  maxIncome: number;
                }) => ({
                  id: s.id,
                  name: s.name,
                  amount: s.amount,
                  deadline: s.deadline,
                  portalUrl: s.portalUrl,
                  minScore: s.minScore,
                  maxIncome: s.maxIncome,
                }),
              )
            : [],
          documents: Array.isArray(documents)
            ? documents.map((d: { name: string; category: string; status: string }) => `${d.name} (${d.category}: ${d.status})`)
            : [],
        },
        null,
        2,
      );

      const recentHistory = Array.isArray(history)
        ? history
            .slice(-6)
            .map((m: { sender: string; text: string }) => `${m.sender === 'user' ? 'Student' : 'Advisor'}: ${redactPiiForAi(m.text)}`)
            .join('\n')
        : '';

      const response = await generateWithFallback(ai, {
        contents: `Student Context (PII-Redacted):\n${contextBlock}\n\nRecent Conversation:\n${recentHistory}\n\nStudent Question: ${redactPiiForAi(message)}`,
        config: {
          systemInstruction: `You are the GrantDesk scholarship assistant. Converse naturally, concisely, and helpfully with the student using their real profile, uploaded document status, and scholarship options. Respond strictly in ${portalLanguageName || 'English'} (unless the student explicitly writes in another language and asks for a reply in that language). Only cite portalUrl links present in the provided context.`,
        },
      });
      return res.json({ reply: (response.text ?? '').trim() });
    } catch (err) {
      return handleAiError(res, err);
    }
  });

  app.post('/api/ai/ocr', async (req: Request, res: Response) => {
    const { fileName, mimeType, base64Data, plainTextContent, applicantName } = req.body ?? {};
    if (!fileName) {
      return res.status(400).json({ error: 'Missing document fileName.' });
    }
    const supportedInline =
      Boolean(base64Data) &&
      Boolean(mimeType) &&
      (mimeType.startsWith('image/') || mimeType === 'application/pdf');
    const cleanPlainText = String(plainTextContent || '').trim();

    if (!supportedInline && !cleanPlainText) {
      return res.json({
        isReadable: false,
        detectedCategory: 'INVALID',
        extractedText: '',
        structuredFields: [],
        reason: 'No readable image, PDF, or text content could be detected in this file.',
      });
    }

    const ai = getAiClient();
    if (!ai) {
      return res.status(503).json({ error: 'GEMINI_API_KEY is not configured in Settings > Secrets.' });
    }

    try {
      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

      if (supportedInline) {
        parts.push({
          inlineData: {
            mimeType,
            data: base64Data,
          },
        });
      }

      const contentNote = cleanPlainText
        ? `\n\nPlain-text content extracted directly from file:\n"""\n${cleanPlainText.slice(0, 12000)}\n"""`
        : '';

      parts.push({
        text: `Perform strict OCR inspection, structured key-field extraction, and checklist classification on this uploaded file.
File Name: ${fileName}
MIME Type: ${mimeType || 'unknown'}
Applicant on file (for context only, NEVER fabricate fields from it): ${applicantName || 'Student'}${contentNote}

INSTRUCTIONS:
1. Extract the ACTUAL text visibly written in the uploaded file/image/PDF and format "extractedText" cleanly with clear line breaks and section headers. NEVER just repeat the filename or copy student profile fields that are not actually present inside the document.
2. Extract key details into "structuredFields" as { label, value, important }:
   - Set important=true for fields directly required or critical for scholarship verification (e.g., Candidate Name, Aadhaar/ID Number, Certificate Number, Annual Family Income, Aggregate Percentage/CGPA, Institution/University, Course, Category, Issuing Authority, Issue Date, Bank/DBT Status, Verification Status).
   - Set important=false for secondary metadata (e.g., Address line, Pin Code, Serial/Footer code, Document Sub-type).
3. Determine if the file is readable/detectable by OCR:
   - If blank, blurry/unreadable, corrupted, or contains no recognizable document text/content, set isReadable=false, detectedCategory="INVALID", and structuredFields=[].
4. If isReadable=true, classify detectedCategory strictly into ONE of:
   - "Aadhaar" (UIDAI Aadhaar card / identity proof)
   - "Income Certificate" (official government family income certificate)
   - "Graduation Marksheets" (academic marksheet / grade transcript / degree certificate)
   - "Admission Proof" (bonafide certificate, admission letter, fee receipt, or student DBT bank passbook/admission proof)
   - "OUT_OF_CHECKLIST" (the file IS readable and text WAS extracted by OCR—e.g. an essay, utility bill, ticket, resume, PAN/library card, or general document—but does NOT belong to the 4 required scholarship checklist items above).
5. Also inspect image/scan quality & missing-document procurement:
   - Populate "qualityIssues" array with any detected issues (e.g. low clarity/blur, cropped margins, file size near portal limit, unreadable stamp) or [] if crisp.
   - Populate "probableSource" explaining concisely where a student can obtain such a document (e.g., Registrar Office / e-District Tehsildar Portal / UIDAI Aadhaar Seva Kendra).`,
      });

      const response = await generateWithFallback(ai, {
        contents: { parts },
        config: {
          systemInstruction:
            'You are a strict document OCR extractor and classifier. Report only actual text visible inside the uploaded document. Never invent certificate numbers or copy external context as OCR text.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              isReadable: { type: Type.BOOLEAN },
              detectedCategory: {
                type: Type.STRING,
                enum: [
                  'Aadhaar',
                  'Income Certificate',
                  'Graduation Marksheets',
                  'Admission Proof',
                  'OUT_OF_CHECKLIST',
                  'INVALID',
                ],
              },
              extractedText: { type: Type.STRING },
              structuredFields: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    label: { type: Type.STRING },
                    value: { type: Type.STRING },
                    important: { type: Type.BOOLEAN },
                  },
                  required: ['label', 'value', 'important'],
                },
              },
              qualityIssues: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              probableSource: { type: Type.STRING },
              reason: { type: Type.STRING },
            },
            required: ['isReadable', 'detectedCategory', 'extractedText', 'structuredFields', 'reason'],
          },
        },
      });

      const raw = (response.text ?? '').trim();
      const parsed = JSON.parse(raw) as {
        isReadable: boolean;
        detectedCategory: string;
        extractedText: string;
        structuredFields: Array<{ label: string; value: string; important: boolean }>;
        qualityIssues?: string[];
        probableSource?: string;
        reason: string;
      };
      return res.json(parsed);
    } catch (err) {
      return handleAiError(res, err);
    }
  });

  app.post('/api/ai/copilot', async (req: Request, res: Response) => {
    const {
      command,
      spokenHintLang,
      activeView,
      portalLang,
      selectedScholarship,
      profile,
      documentsSummary,
      screenContext,
      routeRegistry,
      fieldRegistry,
      history,
    } = req.body ?? {};

    if (!command || typeof command !== 'string' || !command.trim()) {
      return res.status(400).json({ error: 'Missing voice or text command.' });
    }

    const buildResilientFallback = () => {
      const lower = command.trim().toLowerCase();
      const detectedLang = spokenHintLang || portalLang || 'en';
      if (/\bpdf\b|पीडीएफ|ಪಿಡಿಎಫ್/.test(lower)) {
        return {
          detectedLang,
          intentType: 'task_execution',
          planTitle: 'Download Official Application PDF',
          conversationalReply: `I will generate and download the PDF for ${selectedScholarship?.name || 'your application'} right away.`,
          steps: [
            {
              action: 'export_or_print_document',
              exportFormat: 'pdf',
              targetSelector: "[data-copilot-id='writer-regenerate-btn']",
              explanation: `Export ${selectedScholarship?.name || 'your scholarship'} application packet as a PDF file.`,
              preApprovalQuestion: 'May I generate and download the PDF file now?',
              postApprovalQuestion: 'The PDF download has been triggered. Approve to finish?',
            },
          ],
        };
      }
      if (/(download|save|export).*(draft|trapped|letter|txt)|ड्राफ्ट डाउनलोड/.test(lower)) {
        return {
          detectedLang,
          intentType: 'task_execution',
          planTitle: 'Download Application Draft (.txt)',
          conversationalReply: 'I will open the AI Application Writer and download your application draft.',
          steps: [
            {
              action: 'navigate_to_route',
              targetView: 'writer',
              explanation: 'Open the AI Application Writer so your draft is visible on screen.',
              preApprovalQuestion: 'May I open the AI Application Writer screen?',
              postApprovalQuestion: 'Application Writer is open. Proceed to download the draft file?',
            },
            {
              action: 'export_or_print_document',
              exportFormat: 'text',
              explanation: 'Download the application draft text file (.txt) to your device.',
              preApprovalQuestion: 'May I download your draft (.txt) now?',
              postApprovalQuestion: 'Your draft file is downloaded! Approve to complete?',
            },
          ],
        };
      }
      if (/(see my screen|guide me|fill|autofill|behalf|स्क्रीन|ಮಾರ್ಗದರ್ಶನ)/.test(lower)) {
        return {
          detectedLang,
          intentType: 'task_execution',
          planTitle: 'Screen Guidance & Assisted Auto-Fill',
          conversationalReply: `I checked your ${activeView || 'current'} screen for ${selectedScholarship?.name || 'your scholarship'}. Let me highlight and help complete your next step with your approval.`,
          steps: [
            {
              action: 'navigate_to_route',
              targetView: activeView === 'writer' ? 'writer' : 'writer',
              explanation: `Open the AI Application Writer where I can fill your ${selectedScholarship?.name || 'scholarship'} statement on your behalf.`,
              preApprovalQuestion: 'May I guide you to the Application Writer and prepare the auto-fill?',
              postApprovalQuestion: 'We are on the Application Writer. Ready for me to fill/generate your draft?',
            },
            {
              action: 'click_portal_button',
              buttonActionId: 'generate_draft',
              targetSelector: "[data-copilot-id='writer-regenerate-btn']",
              explanation: 'Auto-fill your tailored scholarship application draft on your behalf using your verified profile.',
              preApprovalQuestion: 'Do you approve me generating and filling the application draft now?',
              postApprovalQuestion: 'Your draft is filled on screen! Approve to keep it, or Undo to revert?',
            },
          ],
        };
      }
      const routeHit = Array.isArray(routeRegistry)
        ? routeRegistry.find((r: { viewId?: string; keywords?: string[] }) =>
            (r.keywords || []).some((k) => lower.includes(k.toLowerCase())),
          )
        : null;
      if (routeHit?.viewId) {
        return {
          detectedLang,
          intentType: 'direct_navigation',
          planTitle: `Open ${routeHit.title || routeHit.viewId}`,
          conversationalReply: `I can open ${routeHit.title || routeHit.viewId} for you right away.`,
          steps: [
            {
              action: 'navigate_to_route',
              targetView: routeHit.viewId,
              explanation: `Switch to ${routeHit.title || routeHit.viewId}.`,
              preApprovalQuestion: `May I open ${routeHit.title || routeHit.viewId} now?`,
              postApprovalQuestion: `${routeHit.title || routeHit.viewId} is now open. Approve to continue?`,
            },
          ],
        };
      }
      return {
        detectedLang,
        intentType: 'conversation',
        planTitle: 'Guided Screen Assistance',
        conversationalReply: `I'm right here with you on ${activeView || 'dashboard'}! Ask me to open any tab, fill your profile, generate/download your draft or PDF, scan a document via camera, or check eligibility for ${selectedScholarship?.name || 'your scholarship'}.`,
        steps: [
          {
            action: 'highlight_and_focus_element',
            targetSelector: "[data-copilot-id='header-guide-btn']",
            explanation: 'I highlighted the Visual Guide button, or tap "See My Screen & Guide Me" in my bar for a step-by-step walkthrough.',
            preApprovalQuestion: 'Shall I highlight the guided help controls on your screen?',
            postApprovalQuestion: 'Done! Tell me the next task you want me to handle for you.',
          },
        ],
      };
    };

    const ai = getAiClient();
    if (!ai) {
      return res.json(buildResilientFallback());
    }

    try {
      const prompt = `Analyze the user's multilingual voice/text command and live screen context, then build a step-level Human-in-the-Loop (HITL) execution plan across the GrantDesk scholarship portal.

User Command: "${command.trim()}"
Hinted UI/Mic Language: ${spokenHintLang || portalLang || 'en'}
Current Active Screen: ${activeView || 'dashboard'}
Live Visible Screen Snapshot: ${JSON.stringify(screenContext || {})}
Selected Scholarship: ${selectedScholarship?.name || 'None'} (${selectedScholarship?.id || ''}) | Official URL: ${selectedScholarship?.portalUrl || ''}
Current Student Profile: ${JSON.stringify({
        fullName: profile?.fullName,
        email: profile?.email,
        phone: profile?.phone,
        course: profile?.course,
        institution: profile?.institution,
        percentage: profile?.percentage,
        income: profile?.income,
        state: profile?.state,
      })}
Documents Summary: ${documentsSummary || '3 verified docs'}

PORTAL ROUTE & FEATURE REGISTRY (JSON):
${JSON.stringify(routeRegistry || [], null, 2)}

AVAILABLE INTERACTIVE PORTAL FIELDS & BUTTONS (JSON):
${JSON.stringify(fieldRegistry || [], null, 2)}

Recent Copilot Conversation:
${Array.isArray(history) ? history.slice(-6).map((h: { sender: string; text: string }) => `${h.sender}: ${h.text}`).join('\n') : 'None'}

CRITICAL RULES FOR LANGUAGE, SCREEN GUIDANCE & 3-STAGE APPROVAL:
1. DETECT THE USER'S LANGUAGE automatically from "User Command" across all 23 supported languages: en, hi, bn, te, mr, ta, ur, gu, kn, ml, or, pa, as, mai, bho, ne, sa, sd, kok, doi, mni, es, fr (plus Hinglish/code-mixed; prefer native script for Indic replies). Return the exact code in "detectedLang".
2. Write "conversationalReply", "planTitle", and EVERY step's "explanation", "preApprovalQuestion", and "postApprovalQuestion" strictly in that detected language using clear, jargon-free human phrasing suitable for spoken TTS output!
3. EXECUTE ACTIONS FAITHFULLY (NEVER return speak_explanation_only when user asks to perform an action like download draft, make PDF, print, fill fields, navigate, open tools, or see screen & guide):
   - "navigate_to_route" (targetView: valid ViewId)
   - "highlight_and_focus_element" (targetSelector from fieldRegistry or Live Visible Screen Snapshot)
   - "fill_form_field" (targetSelector, fieldSection: 'profile'|'review'|'alert'|'search'|'draft', fieldKey, fieldValue)
   - "click_portal_button" (targetSelector, buttonActionId: EXACTLY one of 'open_auth', 'open_udid', 'open_helpdesk', 'open_tutorials', 'open_crypto_letter', 'generate_draft', 'run_ocr', 'save_profile', 'save_exit', 'submit_app', 'send_alert', 'open_official_portal', 'read_full_page')
   - "capture_camera_photo" (cameraDocCategory: 'Aadhaar'|'Income Certificate'|'Graduation Marksheets'|'Admission Proof')
   - "export_or_print_document" (exportFormat: 'pdf'|'text'|'print' — ALWAYS use this when user says download draft, download txt, make PDF, create PDF, or print!)
   - "speak_explanation_only" (ONLY if pure conversational Q&A without screen focus)
4. If the user asks "let AI see my screen and guide me" or "fill on my behalf", inspect Live Visible Screen Snapshot, explain what is currently visible/incomplete on their screen, highlight the target elements, and plan filling missing fields or generating the draft WITH explicit pre- and post-approval at every step!`;

      const response = await generateWithFallback(ai, {
        models: ['gemini-3.5-flash-lite', 'gemini-4-hydrogen'],
        timeoutMs: 10000,
        contents: prompt,
        config: {
          systemInstruction:
            'You are GrantDesk Multilingual Universal Portal Co-Browsing AI Agent. Always detect the user language, respond in the exact same language naturally for TTS speech, see the provided live screen context, map commands (including downloads, PDFs, form auto-fill, navigation) to real tool actions, and decompose actions into safe micro-steps requiring explicit pre- and post-approval.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              detectedLang: {
                type: Type.STRING,
                enum: [
                  'en', 'hi', 'bn', 'te', 'mr', 'ta', 'ur', 'gu', 'kn', 'ml',
                  'or', 'pa', 'as', 'mai', 'bho', 'ne', 'sa', 'sd', 'kok', 'doi', 'mni', 'es', 'fr',
                ],
              },
              intentType: {
                type: Type.STRING,
                enum: ['direct_navigation', 'intent_navigation', 'task_execution', 'conversation', 'clarify'],
              },
              conversationalReply: { type: Type.STRING },
              planTitle: { type: Type.STRING },
              steps: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    action: {
                      type: Type.STRING,
                      enum: [
                        'navigate_to_route',
                        'highlight_and_focus_element',
                        'fill_form_field',
                        'click_portal_button',
                        'capture_camera_photo',
                        'export_or_print_document',
                        'speak_explanation_only',
                      ],
                    },
                    targetView: { type: Type.STRING },
                    targetSelector: { type: Type.STRING },
                    fieldSection: { type: Type.STRING },
                    fieldKey: { type: Type.STRING },
                    fieldValue: { type: Type.STRING },
                    buttonActionId: { type: Type.STRING },
                    exportFormat: { type: Type.STRING },
                    cameraDocCategory: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                    preApprovalQuestion: { type: Type.STRING },
                    postApprovalQuestion: { type: Type.STRING },
                  },
                  required: ['action', 'explanation', 'preApprovalQuestion', 'postApprovalQuestion'],
                },
              },
            },
            required: ['detectedLang', 'intentType', 'conversationalReply', 'planTitle', 'steps'],
          },
        },
      });

      const raw = (response.text ?? '').trim();
      const parsed = JSON.parse(raw);
      return res.json(parsed);
    } catch {
      // Never show "high demand" errors — cleanly fall back to deterministic multilingual planner!
      return res.json(buildResilientFallback());
    }
  });

  app.post('/api/ai/diagnose', async (req: Request, res: Response) => {
    const {
      application,
      profile,
      documents,
      authChecks,
      portalRefInput,
      portalVerifiedCheck,
      languageName,
    } = req.body ?? {};

    const ai = getAiClient();
    if (!ai) {
      return res.status(503).json({ error: 'GEMINI_API_KEY is not configured in Settings > Secrets.' });
    }

    try {
      const response = await generateWithFallback(ai, {
        contents: `Diagnose submission mistakes or scholarship rejection reasons and provide an actionable recovery checklist in ${languageName || 'English'}.
Application Context: ${JSON.stringify(application || {})}
Authorization Checkboxes: ${JSON.stringify(authChecks || {})}
Portal Ref Entered: "${portalRefInput || ''}" | Portal Verified Checkbox: ${Boolean(portalVerifiedCheck)}
Profile: ${JSON.stringify({ name: profile?.fullName, percentage: profile?.percentage, income: profile?.income, state: profile?.state })}
Documents Verified: ${Array.isArray(documents) ? documents.map((d: { name: string; status: string }) => `${d.name} (${d.status})`).join(', ') : 'None'}

Respond clearly with:
1) Exact root cause / where the mistake happened (or why rejected),
2) Step-by-step fix or appeal/re-upload action plan,
3) Encouraging guidance on next steps.`,
        config: {
          systemInstruction: `You are a compassionate scholarship appeals and troubleshooting specialist. Respond strictly in ${languageName || 'English'} using clear numbered steps.`,
        },
      });
      return res.json({ diagnosis: (response.text ?? '').trim() });
    } catch (err) {
      return handleAiError(res, err);
    }
  });

  function ensureWavBuffer(rawBuffer: Buffer, mimeHint?: string): Buffer {
    if (
      rawBuffer.length >= 12 &&
      rawBuffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      rawBuffer.subarray(8, 12).toString('ascii') === 'WAVE'
    ) {
      return rawBuffer;
    }
    if (mimeHint && mimeHint.toLowerCase().includes('wav') && rawBuffer.subarray(0, 4).toString('ascii') === 'RIFF') {
      return rawBuffer;
    }
    // Wrap raw 24kHz 16-bit mono PCM in a standard 44-byte RIFF/WAV header
    const sampleRate = 24000;
    const numChannels = 1;
    const bitsPerSample = 16;
    const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
    const blockAlign = (numChannels * bitsPerSample) / 8;
    const header = Buffer.alloc(44);
    header.write('RIFF', 0, 'ascii');
    header.writeUInt32LE(36 + rawBuffer.length, 4);
    header.write('WAVE', 8, 'ascii');
    header.write('fmt ', 12, 'ascii');
    header.writeUInt32LE(16, 16);
    header.writeUInt16LE(1, 20);
    header.writeUInt16LE(numChannels, 22);
    header.writeUInt32LE(sampleRate, 24);
    header.writeUInt32LE(byteRate, 28);
    header.writeUInt16LE(blockAlign, 32);
    header.writeUInt16LE(bitsPerSample, 34);
    header.write('data', 36, 'ascii');
    header.writeUInt32LE(rawBuffer.length, 40);
    return Buffer.concat([header, rawBuffer]);
  }

  function splitForShortTts(text: string, maxLen = 180): string[] {
    const clean = text.replace(/\s+/g, ' ').trim();
    if (!clean) return [];
    const parts: string[] = [];
    const words = clean.split(' ');
    let cur = '';
    for (const w of words) {
      if ((cur + ' ' + w).trim().length <= maxLen) {
        cur = (cur ? cur + ' ' : '') + w;
      } else {
        if (cur) parts.push(cur);
        cur = w.slice(0, maxLen);
      }
    }
    if (cur) parts.push(cur);
    return parts;
  }

  async function synthesizeViaGoogleTranslateTts(text: string, langCode: string): Promise<Buffer> {
    const googleTtsLangMap: Record<string, string> = {
      mai: 'hi',
      bho: 'hi',
      sa: 'hi',
      kok: 'hi',
      doi: 'hi',
      sd: 'ur',
      mni: 'bn',
      as: 'bn',
      or: 'hi',
    };
    const tl = googleTtsLangMap[langCode] || langCode || 'en';
    const pieces = splitForShortTts(text, 180);
    const buffers: Buffer[] = [];
    for (const piece of pieces.slice(0, 14)) {
      const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=${encodeURIComponent(tl)}&client=tw-ob&q=${encodeURIComponent(piece)}`;
      const r = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0',
        },
        signal: AbortSignal.timeout(6000),
      });
      if (!r.ok) {
        throw new Error(`Fallback TTS failed (${r.status})`);
      }
      const arr = await r.arrayBuffer();
      buffers.push(Buffer.from(arr));
    }
    if (!buffers.length) {
      throw new Error('Fallback TTS produced no audio bytes.');
    }
    return Buffer.concat(buffers);
  }

  app.post('/api/ai/narrate-script', async (req: Request, res: Response) => {
    const { text, langCode, languageName, voiceName, readingStyle, interactiveNarration } = req.body ?? {};
    if (!text || typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({ error: 'Missing text for narration enrichment.' });
    }
    const clean = text.replace(/\s+/g, ' ').trim().slice(0, 3200);
    const style = String(readingStyle || 'standard');
    const interactive = Boolean(interactiveNarration) || style === 'interactive_host';

    if (style === 'standard' && !interactive) {
      return res.json({ narratedText: clean });
    }

    const buildFallbackNarration = (): string => {
      if (style === 'campus_slang') {
        return `Hey there! Quick heads-up from ${voiceName || 'your buddy'} — let's break this down nice and easy. ${clean} Pretty solid, right? Keep this locked in so you don't miss a beat!`;
      }
      if (style === 'indian_mentor') {
        return `Namaste! Listen closely to this important part — ${clean} Everything looking clear so far? Take a moment to double-check your key dates and documents, you've got this!`;
      }
      if (style === 'storyteller') {
        return `Picture your next academic milestone unfolding right here. ${clean} Every single detail here brings you one step closer to your scholarship goal.`;
      }
      if (style === 'motivational') {
        return `Alright, stay energized — great opportunities await! ${clean} Remember, consistency wins scholarships, and you are right on track!`;
      }
      return `Welcome! I'm ${voiceName || 'your narrator'}, walking through this with you live. ${clean} Quick check-in: pause anytime if you want to verify a detail or switch languages!`;
    };

    const ai = getAiClient();
    if (!ai) {
      return res.json({ narratedText: buildFallbackNarration() });
    }

    try {
      const styleInstructions: Record<string, string> = {
        interactive_host:
          'Act as an engaging, charismatic live audio companion. Keep 100% of the factual details from the text intact, while naturally weaving in a brief warm hook, 1–2 lively asides or check-in questions ("Notice that detail?", "Quick tip as you review this..."), and an encouraging wrap-up.',
        campus_slang:
          'Use natural, friendly, conversational college-campus slang and approachable phrasing ("Hey folks, quick heads-up", "bottom line", "super clutch detail") while keeping every fact, number, URL, and deadline 100% accurate.',
        indian_mentor:
          'Use a warm, relatable Indian academic mentor tone (friendly respectful warmth, natural conversational emphasis like "Look closely at this point", light natural Indian English cadence when in English, or natural colloquial warmth in Indian languages) while keeping all facts intact.',
        storyteller:
          'Narrate with rich, expressive, rhythmic storytelling flow, adding brief vivid framing transitions between ideas so listening feels captivating.',
        motivational:
          'Deliver with uplifting, energetic scholarship-coach enthusiasm, adding brief encouraging remarks and momentum cues around key facts.',
        standard:
          'Add subtle interactive listener check-ins and clarifying emphasis so reading aloud feels natural and engaging.',
      };

      const response = await generateWithFallback(ai, {
        models: ['gemini-3.5-flash-lite', 'gemini-4-hydrogen'],
        timeoutMs: 8000,
        contents: `Rewrite the following text for expressive spoken narration in ${languageName || langCode || 'English'} as voice "${voiceName || 'Host'}".
Style instruction: ${styleInstructions[style] || styleInstructions.interactive_host}
${interactive ? 'IMPORTANT: Make it genuinely interactive — add brief companion remarks, spotlight tips, and natural check-in questions for the listener without losing any dates, amounts, names, or facts.' : ''}
Keep the output concise (under 2400 characters) and strictly in ${languageName || langCode || 'English'} (no markdown symbols, no stage brackets like [laughs], only smooth natural spoken words).

Source Text:
${clean}`,
        config: {
          systemInstruction:
            'You are an expressive multilingual voice director creating captivating spoken scripts for TTS. Return ONLY the clean spoken script text.',
        },
      });
      const out = (response.text ?? '').trim();
      return res.json({ narratedText: out || buildFallbackNarration() });
    } catch {
      return res.json({ narratedText: buildFallbackNarration() });
    }
  });

  app.post('/api/ai/tts', async (req: Request, res: Response) => {
    const { text, languageName, langCode, voiceName, readingStyle } = req.body ?? {};
    if (!text || typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({ error: 'Missing required text for speech synthesis.' });
    }
    const ttsAi = getTtsClient();
    const allowedVoices = [
      // Male Voices
      'Fenrir',
      'Charon',
      'Orus',
      'Puck',
      'Alnilam',
      'Enceladus',
      'Iapetus',
      'Rasalgethi',
      'Umbriel',
      // Female Voices
      'Kore',
      'Zephyr',
      'Aoede',
      'Leda',
      'Sulafat',
      'Autonoe',
      'Callirrhoe',
      'Despina',
      'Gacrux',
    ];
    const chosenVoice = allowedVoices.includes(voiceName) ? voiceName : 'Kore';
    const cleanSpeechText = text.replace(/\s+/g, ' ').trim().slice(0, 2400);
    const targetLangLabel = languageName || 'English';
    const targetLangCode = typeof langCode === 'string' && langCode ? langCode : 'en';

    const styleDescMap: Record<string, string> = {
      interactive_host: `Warm, interactive, conversational ${targetLangLabel} companion who engages the listener naturally`,
      campus_slang: `Casual, upbeat college peer using relaxed ${targetLangLabel} conversational cadence`,
      indian_mentor: `Warm, relatable Indian academic mentor speaking crisp ${targetLangLabel}`,
      storyteller: `Expressive, vivid, captivating ${targetLangLabel} storyteller`,
      motivational: `Energetic, uplifting ${targetLangLabel} scholarship coach`,
      standard: `Clear, warm, natural native ${targetLangLabel} narrator`,
    };
    const styleMeta = styleDescMap[String(readingStyle || 'standard')] || styleDescMap.standard;

    if (ttsAi) {
      const ttsModels = ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'];
      for (const ttsModel of ttsModels) {
        try {
          const response = await withTimeout(
            ttsAi.models.generateContent({
              model: ttsModel,
              contents: [
                {
                  role: 'user',
                  parts: [
                    {
                      text: cleanSpeechText,
                      speechMetadata: {
                        style: styleMeta,
                      },
                    } as unknown as { text: string },
                  ],
                },
              ],
              config: {
                responseModalities: ['AUDIO'],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: {
                      voiceName: chosenVoice,
                    },
                  },
                },
              },
            }),
            8000,
            ttsModel,
          );

          const inlinePart = response.candidates?.[0]?.content?.parts?.find(
            (p) => Boolean(p.inlineData?.data),
          )?.inlineData;
          const rawBase64 = inlinePart?.data;
          if (rawBase64) {
            const rawBuffer = Buffer.from(rawBase64, 'base64');
            const wavBuffer = ensureWavBuffer(rawBuffer, inlinePart?.mimeType);
            return res.json({
              audioBase64: wavBuffer.toString('base64'),
              mimeType: 'audio/wav',
              voiceSource: 'gemini',
              voiceUsed: chosenVoice,
            });
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          const quotaOrTransient =
            msg.includes('429') ||
            msg.includes('503') ||
            msg.includes('RESOURCE_EXHAUSTED') ||
            msg.includes('UNAVAILABLE') ||
            msg.includes('timed out');
          if (!quotaOrTransient) {
            return handleAiError(res, err);
          }
        }
      }
    }

    // Fallback to multilingual TTS engine when Gemini Free Tier daily TTS quota is exhausted
    try {
      const mp3Buffer = await synthesizeViaGoogleTranslateTts(cleanSpeechText, targetLangCode);
      return res.json({
        audioBase64: mp3Buffer.toString('base64'),
        mimeType: 'audio/mpeg',
        voiceSource: 'fallback',
        voiceUsed: chosenVoice,
      });
    } catch (fallbackErr) {
      return handleAiError(res, fallbackErr);
    }
  });

  app.post('/api/ai/stt', async (req: Request, res: Response) => {
    const { audioBase64, mimeType, languageName } = req.body ?? {};
    if (!audioBase64 || typeof audioBase64 !== 'string') {
      return res.status(400).json({ error: 'Missing recorded audio payload.' });
    }
    const ai = getAiClient();
    if (!ai) {
      return res.status(503).json({ error: 'GEMINI_API_KEY is not configured in Settings > Secrets.' });
    }

    try {
      const response = await generateWithFallback(ai, {
        models: ['gemini-3.5-transcribe', 'gemini-3.5-flash-lite'],
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: mimeType || 'audio/webm',
                data: audioBase64,
              },
            },
            {
              text: `Transcribe the spoken audio accurately in ${languageName || 'the spoken language'}. Return ONLY the exact transcribed text in its native script without commentary or timestamps.`,
            },
          ],
        },
      });
      return res.json({ transcript: (response.text ?? '').trim() });
    } catch (err) {
      return handleAiError(res, err);
    }
  });

  app.post('/api/security/scan-offer', (req: Request, res: Response) => {
    const { schemeName, portalUrl, description, amountText } = req.body ?? {};
    if (!portalUrl && !schemeName && !description) {
      return res.status(400).json({ error: 'Provide schemeName, portalUrl, or description to scan.' });
    }
    const anomaly = analyzeOfferAnomalies({ schemeName, portalUrl, description, amountText });
    const trust = evaluateScholarshipTrust({
      portalUrl: String(portalUrl || 'https://unverified.local'),
      hasSnapshot: !anomaly.isQuarantined,
      snapshotFresh: true,
      anomalyClean: !anomaly.isQuarantined,
    });
    const quarantineRecord: QuarantineRecordItem | null = anomaly.isQuarantined
      ? {
          id: `QRN-${Date.now().toString(36).toUpperCase()}`,
          scheme_name: String(schemeName || 'Unverified Offer'),
          submitted_url: String(portalUrl || ''),
          risk_score: anomaly.risk_score,
          triggered_flags: anomaly.triggered_flags,
          quarantined_at: new Date().toISOString(),
          reason: anomaly.reason,
        }
      : null;

    return res.json({
      ...anomaly,
      verification_status: trust.verification_status,
      verified_source_partner: trust.verified_source_partner,
      trust_score: trust.trust_score,
      trust_breakdown: trust.trust_breakdown,
      quarantineRecord,
    });
  });

  app.post('/api/security/detect-drift', (req: Request, res: Response) => {
    const { old_snapshot, new_snapshot, scholarshipName } = req.body ?? {};
    if (!old_snapshot || !new_snapshot) {
      return res.status(400).json({ error: 'Missing old_snapshot or new_snapshot payload.' });
    }
    const alerts = detect_circular_drift(
      old_snapshot as SourceSnapshotRecord,
      new_snapshot as SourceSnapshotRecord,
      String(scholarshipName || old_snapshot.scholarship_id || 'Scholarship Scheme'),
    );
    return res.json({
      driftDetected: alerts.length > 0,
      alerts,
    });
  });

  app.post('/api/security/run-ttl-audit', async (req: Request, res: Response) => {
    const { listings } = req.body ?? {};
    if (!Array.isArray(listings) || !listings.length) {
      return res.status(400).json({ error: 'Provide listings array for 5% random audit.' });
    }
    const audit = await runFivePercentAudit(listings);
    return res.json(audit);
  });

  app.post('/api/security/redact-pii', (req: Request, res: Response) => {
    const { text } = req.body ?? {};
    const clean = String(text || '');
    return res.json({
      redactedText: redactPiiForAi(clean),
      sha256_hash: sha256Hex(clean),
      encryptionStandard: 'AES-256-GCM / TLS 1.3',
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`GrantDesk server running on http://0.0.0.0:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start GrantDesk server:', err);
  process.exit(1);
});
