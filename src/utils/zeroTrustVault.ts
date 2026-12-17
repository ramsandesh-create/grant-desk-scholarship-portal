import type {
  DocumentAccessLog,
  DocumentVaultMeta,
  OutcomeTagType,
  Scholarship,
  SourceSnapshot,
  TrustScoreBreakdown,
  TtlTier,
  VerificationStatus,
} from '../types/scholarship';

/**
 * Synchronous deterministic FNV/SHA-style 64-hex digest for seeded UI verification
 * (Real SHA-256 digests are generated on backend via Node crypto.createHash('sha256')).
 */
export function deterministicHexDigest(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  let h3 = 0x85ebca6b;
  let h4 = 0xc2b2ae35;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b) >>> 0;
    h3 = Math.imul(h3 ^ (ch * 31), 0xc2b2ae35) >>> 0;
    h4 = Math.imul(h4 ^ (ch + 17), 0x27d4eb2f) >>> 0;
  }
  const partA =
    h1.toString(16).padStart(8, '0') +
    h2.toString(16).padStart(8, '0') +
    h3.toString(16).padStart(8, '0') +
    h4.toString(16).padStart(8, '0');
  const partB =
    (h4 ^ h1).toString(16).padStart(8, '0') +
    (h3 ^ h2).toString(16).padStart(8, '0') +
    (h2 ^ h4).toString(16).padStart(8, '0') +
    (h1 ^ h3).toString(16).padStart(8, '0');
  return partA + partB;
}

export function computeDynamicTtlClient(deadlineIso: string): { ttl_tier: TtlTier; next_refresh_at: string } {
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

export function buildSeedSnapshot(s: {
  id: string;
  name: string;
  provider: string;
  amount: string;
  deadline: string;
  minScore: number;
  maxIncome: number;
  portalUrl: string;
  description: string;
}): SourceSnapshot {
  const excerpt = `Official Scheme Circular: ${s.name} (${s.provider}). Benefit: ${s.amount}. Eligibility: Min Marks ${s.minScore}%, Income Ceiling ₹${s.maxIncome.toLocaleString('en-IN')}. Deadline: ${s.deadline}. ${s.description}`;
  const hash = deterministicHexDigest(`${s.id}|${s.portalUrl}|${excerpt}`);
  const { ttl_tier, next_refresh_at } = computeDynamicTtlClient(s.deadline);
  return {
    snapshot_id: `SNAP-${s.id}-${hash.slice(0, 8).toUpperCase()}`,
    scholarship_id: s.id,
    source_url: s.portalUrl,
    captured_at: '2026-12-14T08:00:00.000Z',
    sha256_hash: hash,
    raw_text_excerpt: excerpt,
    ttl_tier,
    next_refresh_at,
    last_audit_passed: true,
    deadline_at: s.deadline,
    income_ceiling: s.maxIncome,
    min_marks: s.minScore,
    benefit_amount: s.amount,
    required_documents: ['Aadhaar', 'Income Certificate', 'Graduation Marksheets', 'Admission Proof'],
  };
}

export function computeTrustMetrics(
  scholarship: Scholarship,
  outcomeCounts?: Record<OutcomeTagType, number>,
): {
  verification_status: VerificationStatus;
  verified_source_partner: string;
  trust_score: number;
  trust_breakdown: TrustScoreBreakdown;
} {
  let hostname = '';
  try {
    hostname = new URL(scholarship.portalUrl).hostname.toLowerCase();
  } catch {
    hostname = scholarship.portalUrl.toLowerCase();
  }

  let domainPts = 32;
  let partner = scholarship.verified_source_partner || `Verified Portal (${hostname})`;
  if (/\.(gov\.in|nic\.in)$/.test(hostname)) {
    domainPts = 40;
    partner = scholarship.verified_source_partner || `Official Govt. of India Domain (${hostname})`;
  } else if (/\.(europa\.eu|usief\.org\.in|chevening\.org|daad\.in)$/.test(hostname)) {
    domainPts = 39;
    partner = scholarship.verified_source_partner || `Official International Agency (${hostname})`;
  } else if (/\.(org|net|co\.in|org\.in)$/.test(hostname)) {
    domainPts = 35;
    partner = scholarship.verified_source_partner || `Verified CSR / Foundation (${hostname})`;
  }

  const hasSnapshot = Boolean(scholarship.snapshot?.sha256_hash);
  const snapshotPts = hasSnapshot ? (scholarship.snapshot?.last_audit_passed !== false ? 30 : 18) : 0;
  const auditPts =
    scholarship.verification_status === 'quarantined'
      ? 0
      : scholarship.verification_status === 'pending_audit'
      ? 8
      : 20;

  let outcomePts = 9;
  if (outcomeCounts) {
    const approved = outcomeCounts.Approved || 0;
    const total =
      approved +
      (outcomeCounts['Rejected: Doc Expired'] || 0) +
      (outcomeCounts['Portal Down'] || 0) +
      (outcomeCounts['Delayed Disbursement'] || 0);
    if (total > 0) {
      outcomePts = Math.round(Math.min(10, Math.max(4, (approved / total) * 10)));
    }
  }

  return {
    verification_status: hasSnapshot ? scholarship.verification_status || 'verified' : 'pending_audit',
    verified_source_partner: partner,
    trust_score: Math.min(100, domainPts + snapshotPts + auditPts + outcomePts),
    trust_breakdown: {
      domain_authenticity: domainPts,
      snapshot_freshness: snapshotPts,
      clean_audit_history: auditPts,
      disbursement_reliability: outcomePts,
    },
  };
}

/**
 * FR-6: Automatic PII redaction before sending OCR text to AI prompts or external logs
 */
export function redactPiiText(rawText: string): string {
  if (!rawText) return '';
  return rawText
    .replace(/\b(\d{4})[\s-]?(\d{4})[\s-]?(\d{4})\b/g, 'XXXX-XXXX-$3')
    .replace(/\b([A-Z]{5})(\d{4})([A-Z])\b/g, 'XXXXX$2$3')
    .replace(/\b\d{6,14}(\d{4})\b/g, 'XXXXXX$1')
    .replace(/(\+91[\s-]?)?\b([6-9]\d{4})[\s-]?(\d{5})\b/g, '+91 XXXXX-$3')
    .replace(/\b([a-zA-Z0-9._%+-]{2})[a-zA-Z0-9._%+-]*@([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})\b/g, '$1***@$2');
}

/**
 * FR-6: Certificate Expiry / Financial-Year Validity Check
 */
export function evaluateDocumentVaultMeta(
  category: string,
  extractedText: string,
  uploadedAt: string,
): DocumentVaultMeta {
  const redacted = redactPiiText(extractedText);
  const hash = deterministicHexDigest(`${category}|${uploadedAt}|${extractedText}`);
  const lower = extractedText.toLowerCase();

  let expiryStatus: DocumentVaultMeta['expiryStatus'] = 'Valid FY';
  let validUntil = '2027-03-31 (FY 2026-27)';

  if (category === 'Income Certificate' || category === 'Caste Certificate') {
    if (/\b(2021|2022|2023)\b/.test(lower) && !/\b(2025|2026|2027)\b/.test(lower)) {
      expiryStatus = 'Expired / Needs Renewal';
      validUntil = 'Expired (Pre-FY 2024)';
    } else if (/\b2024\b/.test(lower) && !/\b(2025|2026|2027)\b/.test(lower)) {
      expiryStatus = 'Expiring Soon';
      validUntil = '2026-03-31';
    }
  } else if (category === 'Aadhaar') {
    validUntil = 'Lifetime (UIDAI Digitally Signed)';
  } else if (category === 'Graduation Marksheets') {
    validUntil = 'Permanent Academic Record';
  }

  return {
    encryptionStandard: 'AES-256-GCM / TLS 1.3',
    piiRedacted: true,
    redactedPreview: redacted,
    expiryStatus,
    validUntil,
    documentSha256: hash,
  };
}

export function createAccessAuditLog(
  document_id: string,
  document_name: string,
  action: DocumentAccessLog['action'],
  actor = 'Student (Vault Owner)',
): DocumentAccessLog {
  const timestamp = new Date().toISOString();
  return {
    id: `LOG-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
    document_id,
    document_name,
    action,
    actor,
    timestamp,
    integrityHash: deterministicHexDigest(`${document_id}|${action}|${actor}|${timestamp}`).slice(0, 16).toUpperCase(),
  };
}
