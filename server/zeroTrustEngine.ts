import crypto from 'crypto';

export type VerificationStatus = 'verified' | 'pending_audit' | 'quarantined';
export type TtlTier = '6h' | '24h' | '7d';

export interface TrustScoreBreakdown {
  domain_authenticity: number; // max 40
  snapshot_freshness: number; // max 30
  clean_audit_history: number; // max 20
  disbursement_reliability: number; // max 10
}

export interface SourceSnapshotRecord {
  snapshot_id: string;
  scholarship_id: string;
  source_url: string;
  captured_at: string;
  sha256_hash: string;
  raw_text_excerpt: string;
  ttl_tier: TtlTier;
  next_refresh_at: string;
  last_audit_passed: boolean;
  deadline_at?: string;
  income_ceiling?: number;
  min_marks?: number;
  benefit_amount?: string;
  required_documents?: string[];
}

export interface CircularDriftAlertRecord {
  id: string;
  scholarship_id: string;
  scholarship_name: string;
  field_changed: 'deadline_at' | 'income_ceiling' | 'min_marks' | 'benefit_amount' | 'required_documents';
  old_value: string;
  new_value: string;
  severity: 'high' | 'medium';
  summary: string;
  detected_at: string;
  acknowledged: boolean;
}

export interface QuarantineRecordItem {
  id: string;
  scheme_name: string;
  submitted_url: string;
  risk_score: number;
  triggered_flags: string[];
  quarantined_at: string;
  reason: string;
}

export function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input, 'utf8').digest('hex');
}

/**
 * FR-4: Dynamic Freshness TTLs:
 * >30 days to deadline: 7-day refresh ('7d')
 * 7–30 days to deadline: 24-hour refresh ('24h')
 * <7 days to deadline: 6-hour refresh ('6h')
 */
export function computeDynamicTtl(deadlineIso: string): { ttl_tier: TtlTier; next_refresh_at: string } {
  const now = Date.now();
  const parsed = new Date(deadlineIso).getTime();
  const diffDays = Number.isNaN(parsed) ? 45 : (parsed - now) / (1000 * 60 * 60 * 24);

  let ttl_tier: TtlTier = '7d';
  let addMs = 7 * 24 * 60 * 60 * 1000;

  if (diffDays < 7) {
    ttl_tier = '6h';
    addMs = 6 * 60 * 60 * 1000;
  } else if (diffDays <= 30) {
    ttl_tier = '24h';
    addMs = 24 * 60 * 60 * 1000;
  }

  return {
    ttl_tier,
    next_refresh_at: new Date(now + addMs).toISOString(),
  };
}

/**
 * FR-2: Build immutable SHA-256 Source Snapshot Ledger record
 */
export function createImmutableSnapshot(params: {
  scholarship_id: string;
  source_url: string;
  raw_text_excerpt: string;
  deadline_at: string;
  income_ceiling: number;
  min_marks: number;
  benefit_amount: string;
  required_documents?: string[];
  captured_at?: string;
}): SourceSnapshotRecord {
  const capturedAt = params.captured_at || new Date().toISOString();
  const canonicalPayload = JSON.stringify({
    scholarship_id: params.scholarship_id,
    source_url: params.source_url,
    deadline_at: params.deadline_at,
    income_ceiling: params.income_ceiling,
    min_marks: params.min_marks,
    benefit_amount: params.benefit_amount,
    required_documents: params.required_documents || [
      'Aadhaar',
      'Income Certificate',
      'Graduation Marksheets',
      'Admission Proof',
    ],
    raw_text_excerpt: params.raw_text_excerpt,
  });
  const hash = sha256Hex(canonicalPayload);
  const { ttl_tier, next_refresh_at } = computeDynamicTtl(params.deadline_at);

  return {
    snapshot_id: `SNAP-${params.scholarship_id}-${hash.slice(0, 8).toUpperCase()}`,
    scholarship_id: params.scholarship_id,
    source_url: params.source_url,
    captured_at: capturedAt,
    sha256_hash: hash,
    raw_text_excerpt: params.raw_text_excerpt,
    ttl_tier,
    next_refresh_at,
    last_audit_passed: true,
    deadline_at: params.deadline_at,
    income_ceiling: params.income_ceiling,
    min_marks: params.min_marks,
    benefit_amount: params.benefit_amount,
    required_documents: params.required_documents || [
      'Aadhaar',
      'Income Certificate',
      'Graduation Marksheets',
      'Admission Proof',
    ],
  };
}

/**
 * FR-4: Lightweight AI Anomaly Detection & Scam / Lookalike Screener
 */
export function analyzeOfferAnomalies(input: {
  schemeName?: string;
  portalUrl?: string;
  description?: string;
  amountText?: string;
}): {
  isQuarantined: boolean;
  risk_score: number;
  triggered_flags: string[];
  reason: string;
} {
  const text = `${input.schemeName || ''} ${input.description || ''} ${input.amountText || ''}`.toLowerCase();
  const url = (input.portalUrl || '').trim().toLowerCase();
  const flags: string[] = [];
  let risk = 0;

  let hostname = '';
  try {
    hostname = new URL(url.startsWith('http') ? url : `https://${url}`).hostname.toLowerCase();
  } catch {
    hostname = url;
  }

  // 1. Upfront registration/processing fee requests
  if (
    /\b(registration fee|processing fee|application fee|security deposit|refundable fee|pay rs\.?|pay ₹|fee of ₹|fee of rs)\b/i.test(
      text,
    ) ||
    /(pay|deposit)\s*(now|immediately)?\s*(₹|rs\.?|inr)\s*\d+/i.test(text)
  ) {
    flags.push('Upfront Registration / Processing Fee Request');
    risk += 42;
  }

  // 2. Personal UPI / Direct Bank transfer prompts
  if (
    /(@okaxis|@ybl|@paytm|@oksbi|@ibl|upi:\/\/|upi id|gpay|phonepe|personal bank|pay to account)/i.test(
      `${text} ${url}`,
    )
  ) {
    flags.push('Personal UPI / Bank Account Payment Prompt');
    risk += 45;
  }

  // 3. WhatsApp or Telegram only submission links
  if (/(wa\.me|chat\.whatsapp\.com|api\.whatsapp\.com|t\.me\/|telegram\.me)/i.test(`${url} ${text}`)) {
    flags.push('WhatsApp / Telegram-Only Submission Link');
    risk += 38;
  }

  // 4. Lookalike / typosquatted .gov.in / .nic.in domains
  const isGenuineGov = /\.(gov\.in|nic\.in|ac\.in|edu|gov\.uk|europa\.eu)$/.test(hostname);
  const looksLikeGovSpoof =
    !isGenuineGov &&
    (/(gov[-_.]?in|nic[-_.]?in|scholarshlp|scolarship|pm[-_]?free|govt[-_.]?grant|nsp[-_.]?apply)/i.test(hostname) ||
      (/\.(xyz|top|tk|ml|cf|click|loan|win|buzz)$/.test(hostname) &&
        /(gov|ministry|pm|scholarship|nsp|aicte|ugc)/i.test(`${hostname} ${text}`)));

  if (looksLikeGovSpoof) {
    flags.push(`Lookalike / Typosquatted Official Domain (${hostname || 'untrusted host'})`);
    risk += 45;
  }

  // 5. Logically impossible claims (guaranteed cash payout with zero criteria)
  if (
    /(guaranteed cash|no eligibility|zero criteria|zero marks needed|everyone gets ₹|instant payout today|100% approved without documents|free laptop & ₹)/i.test(
      text,
    )
  ) {
    flags.push('Logically Impossible Guarantee / Zero-Criteria Cash Claim');
    risk += 35;
  }

  const clampedRisk = Math.min(100, risk);
  const isQuarantined = flags.length > 0 || clampedRisk >= 35;

  return {
    isQuarantined,
    risk_score: clampedRisk,
    triggered_flags: flags,
    reason: isQuarantined
      ? `Blocked by Zero-Trust Anomaly Engine (${flags.join('; ')})`
      : 'Passed all anti-fraud, domain, and anomaly checks.',
  };
}

/**
 * FR-1 & FR-5: Domain Authenticity + Scheme Safety Score (0–100) + Verification Gate
 */
export function evaluateScholarshipTrust(params: {
  portalUrl: string;
  hasSnapshot: boolean;
  snapshotFresh?: boolean;
  anomalyClean: boolean;
  outcomeApprovalRate?: number; // 0..1
  auditRevoked?: boolean;
}): {
  verification_status: VerificationStatus;
  verified_source_partner: string;
  trust_score: number;
  trust_breakdown: TrustScoreBreakdown;
} {
  let hostname = '';
  try {
    hostname = new URL(params.portalUrl).hostname.toLowerCase();
  } catch {
    hostname = params.portalUrl.toLowerCase();
  }

  let domainPts = 18;
  let partner = 'Verified Independent Foundation';

  if (/\.(gov\.in|nic\.in)$/.test(hostname)) {
    domainPts = 40;
    partner = hostname.includes('scholarships.gov.in')
      ? 'National Scholarship Portal (NIC · Govt. of India)'
      : `Official Govt. of India Domain (${hostname})`;
  } else if (/\.(europa\.eu|usief\.org\.in|chevening\.org|daad\.in)$/.test(hostname)) {
    domainPts = 39;
    partner = `Official Bilateral / International Agency (${hostname})`;
  } else if (/\.(ac\.in|edu|edu\.in)$/.test(hostname)) {
    domainPts = 37;
    partner = `Accredited Academic Institution (${hostname})`;
  } else if (
    /(reliancefoundation\.org|jntataendowment\.org|adityabirlascholars\.net|sitaramjindalfoundation\.org|nsfoundation\.co\.in|inlaksfoundation\.org|ongcscholar\.org|licindia\.in|aicte-india\.org|buddy4study\.com)/.test(
      hostname,
    )
  ) {
    domainPts = 34;
    partner = `Verified Philanthropic / CSR Trust (${hostname})`;
  } else if (!params.anomalyClean) {
    domainPts = 4;
    partner = 'Unverified / Quarantined Origin';
  }

  const snapshotPts = !params.hasSnapshot ? 0 : params.snapshotFresh === false ? 18 : 30;
  const auditPts = !params.anomalyClean ? 0 : params.auditRevoked ? 8 : 20;
  const outcomePts = Math.round(
    Math.min(10, Math.max(4, (params.outcomeApprovalRate ?? 0.85) * 10)),
  );

  const trust_score = Math.min(100, domainPts + snapshotPts + auditPts + outcomePts);

  let verification_status: VerificationStatus = 'verified';
  if (!params.anomalyClean) {
    verification_status = 'quarantined';
  } else if (!params.hasSnapshot || params.auditRevoked) {
    verification_status = 'pending_audit';
  }

  return {
    verification_status,
    verified_source_partner: partner,
    trust_score,
    trust_breakdown: {
      domain_authenticity: domainPts,
      snapshot_freshness: snapshotPts,
      clean_audit_history: auditPts,
      disbursement_reliability: outcomePts,
    },
  };
}

/**
 * FR-3: Compare old vs new circular snapshot to detect mid-cycle rule/deadline drift
 */
export function detect_circular_drift(
  old_snapshot: SourceSnapshotRecord,
  new_snapshot: SourceSnapshotRecord,
  scholarshipName: string,
): CircularDriftAlertRecord[] {
  const alerts: CircularDriftAlertRecord[] = [];
  const now = new Date().toISOString();

  if (old_snapshot.deadline_at && new_snapshot.deadline_at && old_snapshot.deadline_at !== new_snapshot.deadline_at) {
    const movedEarlier = new Date(new_snapshot.deadline_at).getTime() < new Date(old_snapshot.deadline_at).getTime();
    alerts.push({
      id: `DRIFT-${old_snapshot.scholarship_id}-DL-${Date.now().toString(36).slice(-4)}`,
      scholarship_id: old_snapshot.scholarship_id,
      scholarship_name: scholarshipName,
      field_changed: 'deadline_at',
      old_value: old_snapshot.deadline_at,
      new_value: new_snapshot.deadline_at,
      severity: movedEarlier ? 'high' : 'medium',
      summary: movedEarlier
        ? `Deadline pulled forward from ${old_snapshot.deadline_at} to ${new_snapshot.deadline_at}. Submit earlier!`
        : `Deadline shifted from ${old_snapshot.deadline_at} to ${new_snapshot.deadline_at}.`,
      detected_at: now,
      acknowledged: false,
    });
  }

  if (
    typeof old_snapshot.income_ceiling === 'number' &&
    typeof new_snapshot.income_ceiling === 'number' &&
    old_snapshot.income_ceiling !== new_snapshot.income_ceiling
  ) {
    const tightened = new_snapshot.income_ceiling < old_snapshot.income_ceiling;
    alerts.push({
      id: `DRIFT-${old_snapshot.scholarship_id}-INC-${Date.now().toString(36).slice(-4)}`,
      scholarship_id: old_snapshot.scholarship_id,
      scholarship_name: scholarshipName,
      field_changed: 'income_ceiling',
      old_value: `₹${old_snapshot.income_ceiling.toLocaleString('en-IN')}`,
      new_value: `₹${new_snapshot.income_ceiling.toLocaleString('en-IN')}`,
      severity: tightened ? 'high' : 'medium',
      summary: tightened
        ? `Income ceiling tightened from ₹${old_snapshot.income_ceiling.toLocaleString('en-IN')} to ₹${new_snapshot.income_ceiling.toLocaleString('en-IN')}.`
        : `Income ceiling updated to ₹${new_snapshot.income_ceiling.toLocaleString('en-IN')}.`,
      detected_at: now,
      acknowledged: false,
    });
  }

  if (
    typeof old_snapshot.min_marks === 'number' &&
    typeof new_snapshot.min_marks === 'number' &&
    old_snapshot.min_marks !== new_snapshot.min_marks
  ) {
    const raised = new_snapshot.min_marks > old_snapshot.min_marks;
    alerts.push({
      id: `DRIFT-${old_snapshot.scholarship_id}-MRK-${Date.now().toString(36).slice(-4)}`,
      scholarship_id: old_snapshot.scholarship_id,
      scholarship_name: scholarshipName,
      field_changed: 'min_marks',
      old_value: `${old_snapshot.min_marks}%`,
      new_value: `${new_snapshot.min_marks}%`,
      severity: raised ? 'high' : 'medium',
      summary: raised
        ? `Minimum marks cutoff raised mid-cycle from ${old_snapshot.min_marks}% to ${new_snapshot.min_marks}%.`
        : `Minimum marks cutoff revised from ${old_snapshot.min_marks}% to ${new_snapshot.min_marks}%.`,
      detected_at: now,
      acknowledged: false,
    });
  }

  if (old_snapshot.benefit_amount && new_snapshot.benefit_amount && old_snapshot.benefit_amount !== new_snapshot.benefit_amount) {
    alerts.push({
      id: `DRIFT-${old_snapshot.scholarship_id}-AMT-${Date.now().toString(36).slice(-4)}`,
      scholarship_id: old_snapshot.scholarship_id,
      scholarship_name: scholarshipName,
      field_changed: 'benefit_amount',
      old_value: old_snapshot.benefit_amount,
      new_value: new_snapshot.benefit_amount,
      severity: 'medium',
      summary: `Award amount updated from "${old_snapshot.benefit_amount}" to "${new_snapshot.benefit_amount}".`,
      detected_at: now,
      acknowledged: false,
    });
  }

  const oldDocs = (old_snapshot.required_documents || []).join(', ');
  const newDocs = (new_snapshot.required_documents || []).join(', ');
  if (oldDocs !== newDocs) {
    alerts.push({
      id: `DRIFT-${old_snapshot.scholarship_id}-DOC-${Date.now().toString(36).slice(-4)}`,
      scholarship_id: old_snapshot.scholarship_id,
      scholarship_name: scholarshipName,
      field_changed: 'required_documents',
      old_value: oldDocs,
      new_value: newDocs,
      severity: 'high',
      summary: `Required circular document checklist changed: now requires ${newDocs}.`,
      detected_at: now,
      acknowledged: false,
    });
  }

  return alerts;
}

/**
 * FR-4: 5% Monthly Random Audit check — verifies live URL reachability & revokes Verified badge if dead
 */
export async function runFivePercentAudit(
  listings: Array<{ id: string; name: string; portalUrl: string; deadline: string }>,
): Promise<{
  auditedCount: number;
  results: Array<{
    scholarship_id: string;
    name: string;
    portalUrl: string;
    reachable: boolean;
    httpStatus?: number;
    ttl_tier: TtlTier;
    actionTaken: 'Verified Confirmed' | 'Badge Revoked (Dead/Unreachable URL)';
  }>;
}> {
  if (!listings.length) return { auditedCount: 0, results: [] };
  const sampleSize = Math.max(1, Math.ceil(listings.length * 0.05));
  const shuffled = [...listings].sort(() => Math.random() - 0.5);
  const sample = shuffled.slice(0, sampleSize);

  const results = await Promise.all(
    sample.map(async (item) => {
      const { ttl_tier } = computeDynamicTtl(item.deadline);
      let reachable = false;
      let httpStatus: number | undefined;
      try {
        const res = await fetch(item.portalUrl, {
          method: 'HEAD',
          redirect: 'follow',
          signal: AbortSignal.timeout(4000),
        });
        httpStatus = res.status;
        reachable = res.status < 500 && res.status !== 404;
      } catch {
        // Fallback lightweight GET for portals blocking HEAD
        try {
          const res2 = await fetch(item.portalUrl, {
            method: 'GET',
            redirect: 'follow',
            signal: AbortSignal.timeout(4000),
          });
          httpStatus = res2.status;
          reachable = res2.status < 500 && res2.status !== 404;
        } catch {
          reachable = false;
        }
      }

      return {
        scholarship_id: item.id,
        name: item.name,
        portalUrl: item.portalUrl,
        reachable,
        httpStatus,
        ttl_tier,
        actionTaken: reachable
          ? ('Verified Confirmed' as const)
          : ('Badge Revoked (Dead/Unreachable URL)' as const),
      };
    }),
  );

  return {
    auditedCount: results.length,
    results,
  };
}

/**
 * FR-6: PII Redaction before sending document text or user profile strings to AI prompts or logs
 */
export function redactPiiForAi(rawText: string): string {
  if (!rawText) return '';
  return rawText
    // 12-digit Aadhaar numbers (spaced, hyphenated, or continuous)
    .replace(/\b(\d{4})[\s-]?(\d{4})[\s-]?(\d{4})\b/g, 'XXXX-XXXX-$3')
    // PAN numbers (ABCDE1234F)
    .replace(/\b([A-Z]{5})(\d{4})([A-Z])\b/g, 'XXXXX$2$3')
    // Bank account numbers (9 to 18 digits)
    .replace(/\b\d{6,14}(\d{4})\b/g, 'XXXXXX$1')
    // Phone numbers (+91 / 10 digit)
    .replace(/(\+91[\s-]?)?\b([6-9]\d{4})[\s-]?(\d{5})\b/g, '+91 XXXXX-$3')
    // Email addresses (mask local part)
    .replace(/\b([a-zA-Z0-9._%+-]{2})[a-zA-Z0-9._%+-]*@([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})\b/g, '$1***@$2');
}
