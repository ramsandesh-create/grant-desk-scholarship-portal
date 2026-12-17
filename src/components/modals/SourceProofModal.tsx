import { CheckCircle2, ExternalLink, Hash, ShieldCheck, X } from 'lucide-react';
import type { OutcomeTagType, Scholarship } from '../../types/scholarship';

interface SourceProofModalProps {
  scholarship: Scholarship | null;
  outcomeCounts?: Record<OutcomeTagType, number>;
  onClose: () => void;
}

export function SourceProofModal({ scholarship, outcomeCounts, onClose }: SourceProofModalProps) {
  if (!scholarship) return null;

  const snap = scholarship.snapshot;
  const breakdown = scholarship.trust_breakdown;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/70 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl border border-cream-3 shadow-2xl max-w-2xl w-full overflow-hidden fade-up">
        <div className="px-6 py-4 bg-[#152238] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
            <h3 className="font-display font-bold text-sm sm:text-base truncate">
              Official Source Proof &amp; Trust Ledger — {scholarship.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-white/70 hover:text-white p-1 rounded-lg"
            aria-label="Close Source Proof modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 max-h-[82vh] overflow-y-auto text-xs">
          {/* Status + Overall Trust Score */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-emerald-50 border border-emerald-200">
            <div className="space-y-0.5">
              <div className="font-bold text-emerald-950 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>
                  {scholarship.verification_status === 'verified'
                    ? 'Verified Official Source'
                    : 'Unverified — Proof Missing / Pending Audit'}
                </span>
              </div>
              <div className="text-[11px] text-emerald-800">
                Verified Partner: <strong>{scholarship.verified_source_partner || scholarship.provider}</strong>
              </div>
            </div>

            <div className="px-3.5 py-2 rounded-xl bg-white border border-emerald-200 text-center">
              <div className="text-[10px] font-bold uppercase text-slate-500">Scheme Safety Score</div>
              <div className="text-lg font-extrabold text-emerald-700 tabular-nums">
                {scholarship.trust_score ?? 0} / 100
              </div>
            </div>
          </div>

          {/* 4-Component Sub-Score Breakdown (FR-5) */}
          {breakdown && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-3 rounded-xl border border-slate-200 bg-slate-50">
                <div className="text-[10px] font-semibold text-slate-500">Domain Authenticity</div>
                <div className="font-extrabold text-sm text-ink mt-0.5">{breakdown.domain_authenticity} / 40</div>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 bg-slate-50">
                <div className="text-[10px] font-semibold text-slate-500">Snapshot &amp; Hash TTL</div>
                <div className="font-extrabold text-sm text-ink mt-0.5">{breakdown.snapshot_freshness} / 30</div>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 bg-slate-50">
                <div className="text-[10px] font-semibold text-slate-500">Clean Audit History</div>
                <div className="font-extrabold text-sm text-ink mt-0.5">{breakdown.clean_audit_history} / 20</div>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 bg-slate-50">
                <div className="text-[10px] font-semibold text-slate-500">Payout Reliability</div>
                <div className="font-extrabold text-sm text-ink mt-0.5">{breakdown.disbursement_reliability} / 10</div>
              </div>
            </div>
          )}

          {/* Immutable SHA-256 Snapshot Record (FR-2) */}
          {snap ? (
            <div className="rounded-xl border border-slate-800 bg-slate-900 text-slate-100 p-4 space-y-2.5 font-mono">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-700 pb-2">
                <span className="text-emerald-400 font-bold flex items-center gap-1.5">
                  <Hash className="w-3.5 h-3.5" />
                  <span>Snapshot ID: {snap.snapshot_id}</span>
                </span>
                <span className="px-2 py-0.5 rounded bg-slate-800 text-amber-300 text-[10px]">
                  TTL Refresh: {snap.ttl_tier}
                </span>
              </div>
              <div className="text-[11px] space-y-1">
                <div>
                  <span className="text-slate-400">SHA-256 Hash: </span>
                  <span className="text-sky-300 break-all">{snap.sha256_hash}</span>
                </div>
                <div>
                  <span className="text-slate-400">Captured At: </span>
                  <span>{snap.captured_at}</span>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-slate-400">Official Source URL: </span>
                  <a
                    href={snap.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-emerald-300 underline inline-flex items-center gap-1"
                  >
                    <span>{snap.source_url}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-lg p-3 text-[11px] text-slate-200 leading-relaxed font-sans">
                <div className="text-[10px] font-bold uppercase text-amber-300 mb-1">
                  Captured Circular Excerpt
                </div>
                {snap.raw_text_excerpt}
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 font-semibold">
              Unverified — Proof Missing: No immutable circular snapshot attached to this listing.
            </div>
          )}

          {/* Anonymous Peer Outcome Counts */}
          {outcomeCounts && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
              <div className="font-bold text-ink text-[11px] uppercase">Anonymous Community Outcome Signals</div>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(outcomeCounts) as OutcomeTagType[]).map((tag) => (
                  <span
                    key={tag}
                    className="px-2.5 py-1 rounded-full bg-white border border-slate-200 text-[11px] font-semibold text-slate-700"
                  >
                    {tag}: <strong>{outcomeCounts[tag]}</strong>
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-ink text-white text-xs font-bold"
            >
              Close Proof
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
