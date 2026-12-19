import React, { useState } from 'react';
import { Flag, X } from 'lucide-react';
import { useCommunity } from '../contexts/CommunityContext';

interface CommunityReportModalProps {
  targetType: 'post' | 'comment' | 'collaboration' | 'profile';
  targetId: string;
  targetAuthorUid: string;
  targetLabel: string;
  onClose: () => void;
  onSuccess?: () => void;
}

const REPORT_REASONS = [
  'Spam or unsolicited promotion',
  'Harassment or disrespect toward creators',
  'Copyright or stolen audio / stems claim',
  'Misleading collaboration or payment terms',
  'Off-topic or inappropriate media',
];

export const CommunityReportModal: React.FC<CommunityReportModalProps> = ({
  targetType,
  targetId,
  targetAuthorUid,
  targetLabel,
  onClose,
  onSuccess,
}) => {
  const { submitReport } = useCommunity();
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await submitReport({
        targetType,
        targetId,
        targetAuthorUid,
        reason,
        details: details.trim() || `Reported ${targetType}: ${targetLabel}`,
      });
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Report community content"
    >
      <div className="w-full max-w-md fluent-card rounded-2xl p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Flag className="w-5 h-5 text-[#0078D4] dark:text-[#50B0F0]" />
            <div>
              <h2 className="font-display font-bold text-lg text-[#1A1A1A] dark:text-[#F5F5F5]">
                Report to Moderation
              </h2>
              <p className="text-xs text-[#64748B] dark:text-slate-400 truncate max-w-[260px]">
                {targetLabel}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report dialog"
            className="p-2 rounded-lg text-[#64748B] dark:text-slate-400 hover:bg-slate-900/5 dark:hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400 mb-1.5">
              Reason
            </label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
            >
              {REPORT_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400 mb-1.5">
              Context for Moderators
            </label>
            <textarea
              rows={3}
              maxLength={1500}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Briefly describe what happened..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
            />
          </div>

          {error && (
            <p className="text-xs text-red-500 bg-red-500/10 rounded-lg p-2.5">{error}</p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-900/10 dark:border-white/10 text-xs font-semibold text-[#1A1A1A] dark:text-[#F5F5F5] hover:border-[#0078D4] dark:hover:border-[#50B0F0] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2.5 rounded-xl fluent-btn-primary text-white text-xs font-semibold disabled:opacity-60"
            >
              {submitting ? 'Submitting...' : 'Submit Report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
