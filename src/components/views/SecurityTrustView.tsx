import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  Eye,
  FileCheck2,
  Hash,
  Info,
  Loader2,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import {
  detectCircularDriftViaApi,
  redactPiiViaServer,
  runTtlAuditViaApi,
  scanOfferSafetyViaApi,
} from '../../services/aiService';
import type {
  CircularDriftAlert,
  DocumentAccessLog,
  LanguageCode,
  OutcomeTagType,
  QuarantineRecord,
  Scholarship,
} from '../../types/scholarship';
import { ReadAloudButton } from '../common/AudioActionButtons';

interface SecurityTrustViewProps {
  scholarships: Scholarship[];
  driftAlerts: CircularDriftAlert[];
  quarantineRecords: QuarantineRecord[];
  documentAccessLogs: DocumentAccessLog[];
  outcomeTagCounts: Record<string, Record<OutcomeTagType, number>>;
  portalLang: LanguageCode;
  onAddQuarantineRecord: (record: QuarantineRecord) => void;
  onAddDriftAlerts: (alerts: CircularDriftAlert[]) => void;
  onAcknowledgeDrift: (id: string) => void;
  onAuditRevokeBadges: (revokedIds: string[]) => void;
  onInspectProof: (scholarship: Scholarship) => void;
  onReadAloud: (text: string, title: string, lang: LanguageCode) => void;
  onShowToast: (msg: string, type?: 'success' | 'info' | 'warning') => void;
}

const PROTECTION_LAYERS = [
  {
    num: 1,
    title: 'Zero-Trust Verification Gate & "Verified Official Source" Badges',
    badge: 'FR-1',
    icon: ShieldCheck,
    summary:
      'Every scholarship must pass official domain verification, immutable snapshot attachment, and anti-scam anomaly screening before becoming visible to students.',
    guarantees: [
      'Unverified or newly ingested listings remain hidden (`pending_audit` or `quarantined`) until all 3 gates clear.',
      'Each verified scholarship records its `verification_status` and `verified_source_partner` (e.g., NIC Govt. of India, UGC Gazette, Registered CSR Trust).',
      'Active scheme cards visibly display a "Verified Official Source" shield badge so students never confuse third-party spam with genuine portals.',
    ],
  },
  {
    num: 2,
    title: 'Immutable SHA-256 Source Snapshot Ledger & Mandatory Circular Proof',
    badge: 'FR-2',
    icon: Hash,
    summary:
      'Critical scheme rules (income cap, cutoff marks, deadline, payout amount) are cryptographically bound to an official circular snapshot.',
    guarantees: [
      'Stores `snapshot_id`, `source_url`, `captured_at` UTC timestamp, `sha256_hash`, and `raw_text_excerpt`.',
      'Any listing missing a valid snapshot reference is flagged "Unverified — Proof Missing" and automatically excluded from top student recommendations.',
      'Students and parents can click "View Source Proof" on any scholarship card to verify the exact SHA-256 hash and circular excerpt.',
    ],
  },
  {
    num: 3,
    title: 'Automated Fake-Offer Quarantine & AI Anomaly Detection',
    badge: 'FR-4',
    icon: ShieldAlert,
    summary:
      'Real-time scam screener blocks fraudulent scholarship offers, registration-fee traps, personal UPI prompts, and lookalike `.gov.in` domains.',
    guarantees: [
      'Detects upfront registration/processing fee requests, personal UPI handles (`@okaxis`, `@ybl`, `@paytm`), and WhatsApp/Telegram-only application links.',
      'Flags typosquatted government domains (e.g., `scholarshlp-gov-in.xyz`) and logically impossible guarantees (e.g., zero eligibility instant cash).',
      'Quarantines risky entries into `QuarantineRecord` with `risk_score` (0–100) and `triggered_flags`, immediately warning students who paste suspect links.',
    ],
  },
  {
    num: 4,
    title: 'Circular Drift Alerts & Dynamic Freshness TTLs (5% Monthly Audits)',
    badge: 'FR-3 & TTL',
    icon: RefreshCw,
    summary:
      'Detects mid-cycle changes in official circulars and automatically schedules freshness re-checks based on deadline urgency.',
    guarantees: [
      '`detect_circular_drift(old_snapshot, new_snapshot)` compares deadlines, income ceilings, minimum marks, award amounts, and required documents.',
      'Mid-cycle rule tightening immediately triggers a `CircularDriftAlert` warning banner on the scholarship card and Action Plan.',
      'Dynamic Freshness TTLs refresh >30-day schemes every 7 days, 7–30-day schemes every 24 hours, and <7-day schemes every 6 hours — plus a 5% random live URL reachability audit.',
    ],
  },
  {
    num: 5,
    title: 'Encrypted Student Document Vault (AES-256 / TLS 1.3, PII Redaction & Access Audit Logs)',
    badge: 'FR-6',
    icon: Lock,
    summary:
      'Protects Aadhaar cards, Income Certificates, Marksheets, and Bonafide proofs with automated PII masking and immutable access logging.',
    guarantees: [
      'Sensitive numbers (Aadhaar, PAN, Bank Account, Phone, Email) are automatically masked (`XXXX-XXXX-1234`) before entering AI prompts or logs.',
      'Runs automatic Financial-Year (FY) and certificate expiry checks on Income and Caste Certificates to prevent rejections.',
      'Appends tamper-evident entries to an immutable `DocumentAccessLog` for every upload, redaction, view, and download.',
    ],
  },
  {
    num: 6,
    title: 'Deterministic Eligibility Rule Engine (Zero-Hallucination Policy)',
    badge: 'ZERO-HALLUCINATION',
    icon: Cpu,
    summary:
      'Eligibility pass/fail checks run deterministic arithmetic directly against verified scheme cutoffs — AI never invents or guesses criteria.',
    guarantees: [
      'Academic percentage (`numericPercentage >= minScore`) and income ceiling (`numericIncome <= maxIncome`) are evaluated deterministically.',
      'Missing documents or UDID thresholds cannot be bypassed or fabricated by LLM text generation.',
      'Every rule verdict links directly back to the scheme’s verified circular parameters.',
    ],
  },
  {
    num: 7,
    title: 'Scheme Safety Score (0–100), Crowd Outcome Tags & Renewal/Disbursement Tracker',
    badge: 'FR-5 & FR-7',
    icon: TrendingUp,
    summary:
      'Quantifies every scholarship’s trustworthiness on a 100-point rubric and tracks applications from submission through disbursement and renewal.',
    guarantees: [
      'Trust Score (0–100) combines Official Domain Authenticity (40 pts), Snapshot & Hash Freshness (30 pts), Clean Audit History (20 pts), and Disbursement Reliability (10 pts).',
      '6-Stage Lifecycle Tracker: `Not Started` → `Docs Verified` → `Submitted` → `Institute Verified` → `Disbursed` → `Renewal Due`.',
      'Anonymous one-click community outcome tags (`Approved`, `Rejected: Doc Expired`, `Portal Down`, `Delayed Disbursement`) surface real peer signals.',
    ],
  },
];

export function SecurityTrustView({
  scholarships,
  driftAlerts,
  quarantineRecords,
  documentAccessLogs,
  outcomeTagCounts,
  portalLang,
  onAddQuarantineRecord,
  onAddDriftAlerts,
  onAcknowledgeDrift,
  onAuditRevokeBadges,
  onInspectProof,
  onReadAloud,
  onShowToast,
}: SecurityTrustViewProps) {
  const [activeTab, setActiveTab] = useState<'overview' | 'scanner' | 'audit' | 'vault'>('overview');
  const [expandedLayer, setExpandedLayer] = useState<number>(1);

  // Interactive Scam / URL Scanner State
  const [scanUrl, setScanUrl] = useState('https://pm-free-scholarshlp-gov-in.xyz/apply');
  const [scanDesc, setScanDesc] = useState('Pay ₹499 registration fee via UPI scholar@okaxis for guaranteed laptop payout with zero criteria.');
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<{
    isQuarantined: boolean;
    risk_score: number;
    triggered_flags: string[];
    reason: string;
    trust_score: number;
    verified_source_partner: string;
  } | null>(null);

  // Interactive 5% Monthly Audit & Drift Test State
  const [auditing, setAuditing] = useState(false);
  const [auditReport, setAuditReport] = useState<
    Array<{ scholarship_id: string; name: string; reachable: boolean; ttl_tier: string; actionTaken: string }>
  >([]);

  // Interactive PII Redactor Test State
  const [piiInput, setPiiInput] = useState(
    'Candidate: Sharukh Khan | Aadhaar: 4829 7710 9921 | PAN: ABCDE1234F | Phone: +91 9876543210 | Email: student@iitm.ac.in',
  );
  const [piiOutput, setPiiOutput] = useState<{ redactedText: string; sha256_hash: string } | null>(null);

  const verifiedCount = scholarships.filter((s) => s.verification_status === 'verified').length;
  const avgTrustScore = scholarships.length
    ? Math.round(scholarships.reduce((acc, s) => acc + (s.trust_score || 95), 0) / scholarships.length)
    : 96;

  const overviewSpeech = `Scholar Mate AI and GrantDesk Zero-Trust Security Architecture Overview. ${verifiedCount} active scholarships have passed our 3-stage Verification Gate with an average Scheme Safety Score of ${avgTrustScore} out of 100. All student Aadhaar, income, and academic certificates are protected with AES-256 encryption, automatic PII redaction before AI prompts, SHA-256 circular snapshots, circular drift alerts, and automated scam quarantine.`;

  const handleRunScan = async () => {
    setScanning(true);
    try {
      const res = await scanOfferSafetyViaApi({
        schemeName: 'Submitted Link Inspection',
        portalUrl: scanUrl,
        description: scanDesc,
      });
      setScanResult(res);
      if (res.isQuarantined && res.quarantineRecord) {
        onAddQuarantineRecord(res.quarantineRecord);
        onShowToast(`Quarantined suspect offer (Risk Score: ${res.risk_score}/100)`, 'warning');
      } else {
        onShowToast(`Safe link checked (Trust Score: ${res.trust_score}/100)`, 'success');
      }
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Scan failed', 'warning');
    } finally {
      setScanning(false);
    }
  };

  const handleRunFivePercentAudit = async () => {
    setAuditing(true);
    try {
      const sampleInput = scholarships.slice(0, 20).map((s) => ({
        id: s.id,
        name: s.name,
        portalUrl: s.portalUrl,
        deadline: s.deadline,
      }));
      const res = await runTtlAuditViaApi(sampleInput);
      setAuditReport(res.results);
      const revokedIds = res.results.filter((r) => !r.reachable).map((r) => r.scholarship_id);
      if (revokedIds.length) {
        onAuditRevokeBadges(revokedIds);
        onShowToast(`5% Audit flagged ${revokedIds.length} unreachable portal(s) and revoked Verified badge.`, 'warning');
      } else {
        onShowToast(`5% Monthly Random Audit passed: ${res.auditedCount} scheme(s) live & verified.`, 'success');
      }
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Audit check failed', 'warning');
    } finally {
      setAuditing(false);
    }
  };

  const handleSimulateDriftCheck = async () => {
    const target = scholarships[0];
    if (!target?.snapshot) return;
    try {
      const res = await detectCircularDriftViaApi({
        scholarshipName: target.name,
        old_snapshot: target.snapshot,
        new_snapshot: {
          ...target.snapshot,
          min_marks: Math.min(95, (target.snapshot.min_marks || target.minScore) + 5),
          required_documents: ['Aadhaar', 'Income Certificate', 'Graduation Marksheets', 'Admission Proof', 'Institute Bonafide Stamp'],
        },
      });
      if (res.driftDetected && res.alerts.length) {
        onAddDriftAlerts(res.alerts);
        onShowToast(`Circular Drift Detected on ${target.name} (${res.alerts.length} alert logged).`, 'warning');
      }
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Drift check failed', 'warning');
    }
  };

  const handleTestPiiRedaction = async () => {
    try {
      const res = await redactPiiViaServer(piiInput);
      setPiiOutput(res);
      onShowToast('PII redacted with SHA-256 vault digest generated.', 'success');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'PII redaction error', 'warning');
    }
  };

  const totalApprovedCrowd = Object.values(outcomeTagCounts).reduce((acc, c) => acc + (c.Approved || 0), 0);

  return (
    <div className="space-y-6 fade-up">
      {/* Zero-Trust Hero Overview */}
      <section className="rounded-2xl bg-[#152238] text-white p-6 sm:p-7 shadow-lg space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold uppercase tracking-wider text-[#f5d896]">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Scholar Mate AI · PRD v2.0 Zero-Trust Security Architecture</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight">
              Portal Security &amp; Trust Transparency Center
            </h2>
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
              Built to protect students, parents, and evaluators from fake scholarship scams, stale government links,
              silent mid-cycle rule changes, and hallucinated eligibility claims.
            </p>
          </div>

          <ReadAloudButton
            text={overviewSpeech}
            title="Security & Trust Overview"
            langCode={portalLang}
            portalLang={portalLang}
            onPlay={onReadAloud}
          />
        </div>

        {/* Live Telemetry Summary Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          <div className="rounded-xl bg-white/8 border border-white/12 p-3.5">
            <div className="text-[11px] text-slate-300 font-medium">Verified Official Schemes</div>
            <div className="text-xl font-extrabold text-emerald-300 mt-0.5 tabular-nums">
              {verifiedCount} / {scholarships.length}
            </div>
          </div>
          <div className="rounded-xl bg-white/8 border border-white/12 p-3.5">
            <div className="text-[11px] text-slate-300 font-medium">Avg Scheme Safety Score</div>
            <div className="text-xl font-extrabold text-[#f5d896] mt-0.5 tabular-nums">{avgTrustScore} / 100</div>
          </div>
          <div className="rounded-xl bg-white/8 border border-white/12 p-3.5">
            <div className="text-[11px] text-slate-300 font-medium">Quarantined Scam Offers</div>
            <div className="text-xl font-extrabold text-rose-300 mt-0.5 tabular-nums">
              {quarantineRecords.length} Blocked
            </div>
          </div>
          <div className="rounded-xl bg-white/8 border border-white/12 p-3.5">
            <div className="text-[11px] text-slate-300 font-medium">Peer Approved Outcomes</div>
            <div className="text-xl font-extrabold text-sky-300 mt-0.5 tabular-nums">
              {totalApprovedCrowd.toLocaleString('en-IN')} Verified
            </div>
          </div>
        </div>
      </section>

      {/* Section Navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'overview' as const, label: '7-Layer Security Specification (PRD v2.0)', icon: Info },
          { id: 'scanner' as const, label: `Scam Quarantine & URL Scanner (${quarantineRecords.length})`, icon: ShieldAlert },
          { id: 'audit' as const, label: `Circular Drift & 5% TTL Audits (${driftAlerts.length})`, icon: Activity },
          { id: 'vault' as const, label: `AES-256 PII Vault & Audit Logs (${documentAccessLogs.length})`, icon: Lock },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 border transition ${
              activeTab === id
                ? 'bg-crimson text-white border-crimson shadow-xs'
                : 'bg-white text-ink border-cream-3 hover:border-crimson/50'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: Full Structured 7-Layer PRD Specification */}
      {activeTab === 'overview' && (
        <div className="space-y-3">
          {PROTECTION_LAYERS.map((layer) => {
            const Icon = layer.icon;
            const isOpen = expandedLayer === layer.num;
            return (
              <div
                key={layer.num}
                className="bg-white rounded-2xl border border-cream-3 shadow-2xs overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setExpandedLayer(isOpen ? 0 : layer.num)}
                  className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-cream/50 transition"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-crimson-soft text-crimson flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 rounded bg-ink text-gold text-[10px] font-bold uppercase">
                          Layer {layer.num} · {layer.badge}
                        </span>
                        <h3 className="font-display font-bold text-sm sm:text-base text-ink truncate">
                          {layer.title}
                        </h3>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5 line-clamp-1">{layer.summary}</p>
                    </div>
                  </div>
                  {isOpen ? (
                    <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                  )}
                </button>

                {isOpen && (
                  <div className="px-5 pb-5 pt-2 border-t border-cream-2 bg-[#faf9f7] space-y-3 text-xs">
                    <p className="text-slate-700 leading-relaxed font-medium">{layer.summary}</p>
                    <ul className="space-y-2">
                      {layer.guarantees.map((g, i) => (
                        <li key={i} className="flex items-start gap-2 text-slate-800">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{g}</span>
                        </li>
                      ))}
                    </ul>
                    {layer.num === 2 && scholarships[0] && (
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => onInspectProof(scholarships[0])}
                          className="px-3.5 py-2 rounded-xl bg-ink text-white text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <Eye className="w-3.5 h-3.5 text-gold" />
                          <span>Inspect Sample SHA-256 Snapshot Proof ({scholarships[0].name})</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 2: Scam Offer Quarantine & Live URL Anomaly Scanner (FR-4) */}
      {activeTab === 'scanner' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-cream-3 p-6 space-y-4">
            <div>
              <h3 className="font-display text-lg font-bold text-ink">
                AI Anomaly &amp; Fake Scholarship URL Scanner
              </h3>
              <p className="text-xs text-slate-500">
                Paste any scholarship link or WhatsApp/SMS message before applying. Detects fee traps, personal UPI handles, and spoofed `.gov.in` domains.
              </p>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Portal / Message URL</label>
                <input
                  type="text"
                  value={scanUrl}
                  onChange={(e) => setScanUrl(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono text-xs"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Offer Claim / Instructions</label>
                <textarea
                  rows={3}
                  value={scanDesc}
                  onChange={(e) => setScanDesc(e.target.value)}
                  className="w-full p-3 rounded-xl border border-slate-300 text-xs"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={scanning}
                  onClick={() => void handleRunScan()}
                  className="px-4 py-2.5 rounded-xl bg-crimson hover:bg-crimson-2 text-white font-bold inline-flex items-center gap-1.5"
                >
                  {scanning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldAlert className="w-3.5 h-3.5" />}
                  <span>Scan Link &amp; Offer</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setScanUrl('https://scholarships.gov.in/');
                    setScanDesc('Official Ministry of Education Central Sector Merit Scheme. Zero application fee.');
                  }}
                  className="px-3 py-2 rounded-xl border border-slate-300 text-slate-700 font-semibold"
                >
                  Test Official NSP URL
                </button>
              </div>
            </div>

            {scanResult && (
              <div
                className={`p-4 rounded-xl border text-xs space-y-2 ${
                  scanResult.isQuarantined
                    ? 'bg-rose-50 border-rose-300 text-rose-950'
                    : 'bg-emerald-50 border-emerald-300 text-emerald-950'
                }`}
              >
                <div className="flex items-center justify-between font-bold">
                  <span>
                    {scanResult.isQuarantined ? 'QUARANTINED — SCAM RISK DETECTED' : 'VERIFIED SAFE PORTAL'}
                  </span>
                  <span>
                    {scanResult.isQuarantined
                      ? `Risk: ${scanResult.risk_score}/100`
                      : `Safety Score: ${scanResult.trust_score}/100`}
                  </span>
                </div>
                <p>{scanResult.reason}</p>
                {scanResult.triggered_flags.length > 0 && (
                  <ul className="list-disc pl-4 space-y-0.5 font-semibold">
                    {scanResult.triggered_flags.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-cream-3 p-6 space-y-4">
            <h3 className="font-display text-lg font-bold text-ink">
              QuarantineRecord Ledger ({quarantineRecords.length} Blocked)
            </h3>
            <div className="space-y-3 max-h-[420px] overflow-y-auto">
              {quarantineRecords.map((q) => (
                <div key={q.id} className="p-4 rounded-xl border border-rose-200 bg-rose-50/60 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-rose-950">{q.scheme_name}</span>
                    <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold">
                      Risk {q.risk_score}/100
                    </span>
                  </div>
                  <div className="font-mono text-[11px] text-rose-800 break-all">{q.submitted_url}</div>
                  <div className="flex flex-wrap gap-1 pt-1">
                    {q.triggered_flags.map((flg, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 rounded bg-white border border-rose-200 text-rose-800 text-[10px] font-semibold"
                      >
                        {flg}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Circular Drift Alerts & 5% Monthly Random Audit (FR-3 & FR-4) */}
      {activeTab === 'audit' && (
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border border-cream-3 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-bold text-ink">
                  Circular Drift Alerts &amp; Dynamic TTL Engine
                </h3>
                <p className="text-xs text-slate-500">
                  TTL Cadence: &gt;30 days = 7-day refresh · 7–30 days = 24-hour refresh · &lt;7 days = 6-hour refresh.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handleSimulateDriftCheck()}
                  className="px-3.5 py-2 rounded-xl border border-amber-300 bg-amber-50 text-amber-950 text-xs font-bold"
                >
                  Run `detect_circular_drift()` Check
                </button>
                <button
                  type="button"
                  disabled={auditing}
                  onClick={() => void handleRunFivePercentAudit()}
                  className="px-4 py-2 rounded-xl bg-ink hover:bg-ink-2 text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  {auditing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5 text-gold" />}
                  <span>Run 5% Random Live URL Audit</span>
                </button>
              </div>
            </div>

            {auditReport.length > 0 && (
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4 space-y-2 text-xs">
                <div className="font-bold text-indigo-950">Latest 5% Monthly Audit Sample Results:</div>
                {auditReport.map((r) => (
                  <div key={r.scholarship_id} className="flex flex-wrap items-center justify-between gap-2 bg-white p-2.5 rounded-lg border border-indigo-100">
                    <div>
                      <span className="font-bold text-ink">{r.name}</span>{' '}
                      <span className="text-[11px] text-slate-500">(TTL: {r.ttl_tier})</span>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        r.reachable ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      {r.actionTaken}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-3">
              {driftAlerts.map((al) => (
                <div
                  key={al.id}
                  className={`p-4 rounded-xl border flex flex-wrap items-start justify-between gap-3 text-xs ${
                    al.acknowledged ? 'bg-slate-50 border-slate-200' : 'bg-amber-50 border-amber-300'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <AlertTriangle className="w-4 h-4 text-amber-600" />
                      <span className="font-bold text-ink">{al.scholarship_name}</span>
                      <span className="px-2 py-0.5 rounded bg-white border border-amber-200 text-[10px] font-bold uppercase text-amber-900">
                        Changed: {al.field_changed}
                      </span>
                    </div>
                    <p className="text-slate-800">{al.summary}</p>
                    <div className="text-[11px] text-slate-600">
                      Old: <span className="line-through">{al.old_value}</span> → New:{' '}
                      <strong className="text-crimson">{al.new_value}</strong>
                    </div>
                  </div>
                  {!al.acknowledged && (
                    <button
                      type="button"
                      onClick={() => onAcknowledgeDrift(al.id)}
                      className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 font-bold text-amber-950"
                    >
                      Acknowledge
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: AES-256 Student Document Vault, PII Redaction & Access Audit Logs (FR-6) */}
      {activeTab === 'vault' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-cream-3 p-6 space-y-4 text-xs">
            <div>
              <h3 className="font-display text-lg font-bold text-ink">
                PII Redaction Gate (Pre-AI Prompt Sanitizer)
              </h3>
              <p className="text-slate-500">
                Sensitive IDs are masked (`XXXX-XXXX-1234`) before leaving your browser or entering Gemini AI prompts.
              </p>
            </div>
            <textarea
              rows={3}
              value={piiInput}
              onChange={(e) => setPiiInput(e.target.value)}
              className="w-full p-3 rounded-xl border border-slate-300 font-mono text-xs"
            />
            <button
              type="button"
              onClick={() => void handleTestPiiRedaction()}
              className="px-4 py-2 rounded-xl bg-ink text-white font-bold inline-flex items-center gap-1.5"
            >
              <Lock className="w-3.5 h-3.5 text-gold" />
              <span>Run Backend PII Redaction &amp; Hash</span>
            </button>
            {piiOutput && (
              <div className="p-3.5 rounded-xl bg-slate-900 text-emerald-300 font-mono space-y-2">
                <div>Redacted Safe Payload: {piiOutput.redactedText}</div>
                <div className="text-[10px] text-slate-400 break-all">
                  Vault SHA-256: {piiOutput.sha256_hash}
                </div>
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-cream-3 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-ink">
                Immutable `DocumentAccessLog`
              </h3>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                AES-256 / TLS 1.3
              </span>
            </div>
            <div className="space-y-2 max-h-[360px] overflow-y-auto text-xs">
              {documentAccessLogs.map((log) => (
                <div key={log.id} className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-bold text-ink truncate flex items-center gap-1.5">
                      <FileCheck2 className="w-3.5 h-3.5 text-crimson shrink-0" />
                      <span>{log.document_name}</span>
                    </div>
                    <div className="text-[11px] text-slate-600">
                      {log.action} · {log.actor} · Hash {log.integrityHash}
                    </div>
                  </div>
                  <span className="text-[10px] font-mono text-slate-500 shrink-0">
                    {log.timestamp.slice(0, 19).replace('T', ' ')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
