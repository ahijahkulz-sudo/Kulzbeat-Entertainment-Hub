import React, { useEffect, useMemo, useState } from 'react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Check, Search } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { sanitizeText } from '../../lib/validation';
import type { BookingRequest, BookingStatus } from '../../types/kulzbeat';

interface Props {
  bookings: BookingRequest[];
  onReload: () => Promise<void>;
}

const STATUS_OPTIONS: BookingStatus[] = [
  'pending',
  'under_review',
  'approved',
  'rejected',
  'completed',
];

export const AdminBookingsTab: React.FC<Props> = ({ bookings, onReload }) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | BookingStatus>('all');
  const [selectedId, setSelectedId] = useState<string | null>(bookings[0]?.id || null);

  const selectedBooking = useMemo(
    () => bookings.find((b) => b.id === selectedId) || null,
    [bookings, selectedId],
  );

  const [editStatus, setEditStatus] = useState<BookingStatus>(
    selectedBooking?.status || 'pending',
  );
  const [editAgreedDate, setEditAgreedDate] = useState(selectedBooking?.agreedDate || '');
  const [editNotes, setEditNotes] = useState(selectedBooking?.internalNotes || '');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (bookings.length > 0 && (!selectedId || !bookings.some((b) => b.id === selectedId))) {
      const first = bookings[0];
      setSelectedId(first.id);
      setEditStatus(first.status);
      setEditAgreedDate(first.agreedDate || '');
      setEditNotes(first.internalNotes || '');
    }
  }, [bookings, selectedId]);

  const handleSelect = (b: BookingRequest) => {
    setSelectedId(b.id);
    setEditStatus(b.status);
    setEditAgreedDate(b.agreedDate || '');
    setEditNotes(b.internalNotes || '');
    setSavedMsg(null);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings.filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (!q) return true;
      return [b.referenceCode, b.projectTitle, b.clientName, b.clientEmail, b.projectTypes.join(' ')]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [bookings, search, statusFilter]);

  const saveUpdate = async () => {
    if (!selectedBooking) return;
    setSaving(true);
    setSavedMsg(null);
    try {
      await updateDoc(doc(db, 'bookings', selectedBooking.id), {
        status: editStatus,
        agreedDate: sanitizeText(editAgreedDate, 64),
        internalNotes: sanitizeText(editNotes, 3000),
        updatedAt: serverTimestamp(),
      });
      await onReload();
      setSavedMsg(`Updated ${selectedBooking.referenceCode} to "${editStatus.replace('_', ' ')}".`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `bookings/${selectedBooking.id}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-xl">Booking Requests</h2>
          <p className="text-xs text-[#777777]">
            Internal notes and client details are restricted exclusively to authorized administrators.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-[#777777] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ref, title, client..."
              className="pl-9 pr-3 py-2 rounded-lg text-xs bg-white dark:bg-[#181818] border border-black/10 dark:border-white/10"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | BookingStatus)}
            className="px-3 py-2 rounded-lg text-xs bg-white dark:bg-[#181818] border border-black/10 dark:border-white/10"
          >
            <option value="all">All Statuses</option>
            {STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>
                {st.replace('_', ' ')}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#181818] p-8 text-center text-sm text-[#777777]">
          No booking requests match the current filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Request List */}
          <div className="lg:col-span-5 rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#181818] divide-y divide-black/10 dark:divide-white/10 max-h-[640px] overflow-y-auto">
            {filtered.map((b) => {
              const active = selectedBooking?.id === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => handleSelect(b)}
                  className={`w-full text-left p-4 transition-colors ${
                    active
                      ? 'bg-[#FACC15]/15'
                      : 'hover:bg-black/5 dark:hover:bg-white/5'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-mono font-semibold text-[#CA8A04] dark:text-[#FACC15]">
                      {b.referenceCode}
                    </span>
                    <span className="uppercase font-mono text-[11px] text-[#777777]">
                      {b.status.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="font-semibold text-sm truncate">{b.projectTitle}</p>
                  <p className="text-xs text-[#777777] truncate">
                    {b.clientName} · {b.preferredDate}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Detail & Review Panel */}
          <div className="lg:col-span-7">
            {selectedBooking ? (
              <div className="rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#181818] p-6 space-y-5">
                <div className="flex items-start justify-between gap-4 border-b border-black/10 dark:border-white/10 pb-4">
                  <div>
                    <p className="text-xs font-mono text-[#CA8A04] dark:text-[#FACC15]">
                      {selectedBooking.referenceCode}
                    </p>
                    <h3 className="font-display font-bold text-xl">
                      {selectedBooking.projectTitle}
                    </h3>
                    <p className="text-xs text-[#777777] mt-0.5">
                      {selectedBooking.projectTypes.join(' · ')}
                    </p>
                  </div>
                  <span className="text-xs font-mono uppercase px-2.5 py-1 rounded bg-black/5 dark:bg-white/10">
                    {selectedBooking.status.replace('_', ' ')}
                  </span>
                </div>

                {savedMsg && (
                  <div className="rounded-lg bg-[#FACC15]/15 border border-[#FACC15]/40 px-3 py-2 text-xs font-medium">
                    {savedMsg}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <span className="block text-[#777777]">Client</span>
                    <span className="font-semibold text-sm">{selectedBooking.clientName}</span>
                    {selectedBooking.companyOrArtistName && (
                      <span className="block text-[#777777]">
                        {selectedBooking.companyOrArtistName}
                      </span>
                    )}
                  </div>
                  <div>
                    <span className="block text-[#777777]">Contact ({selectedBooking.preferredContactMethod})</span>
                    <span className="block font-medium">{selectedBooking.clientEmail}</span>
                    <span className="block font-mono">{selectedBooking.clientPhone}</span>
                  </div>
                  <div>
                    <span className="block text-[#777777]">Preferred Schedule</span>
                    <span className="font-medium">
                      {selectedBooking.preferredDate} · {selectedBooking.preferredTime}
                    </span>
                    {selectedBooking.alternativeDate && (
                      <span className="block text-[#777777]">
                        Alt: {selectedBooking.alternativeDate}
                      </span>
                    )}
                  </div>
                  <div>
                    <span className="block text-[#777777]">Urgency & Deliverables</span>
                    <span className="font-medium">
                      {selectedBooking.urgency}
                      {selectedBooking.deliverablesCount
                        ? ` · ${selectedBooking.deliverablesCount}`
                        : ''}
                    </span>
                  </div>
                </div>

                <div className="text-sm space-y-2 pt-2 border-t border-black/10 dark:border-white/10">
                  <p className="text-xs font-semibold text-[#777777]">Project Brief</p>
                  <p className="leading-relaxed whitespace-pre-wrap">
                    {selectedBooking.projectDescription}
                  </p>
                  {selectedBooking.projectRequirements && (
                    <p className="text-xs text-[#4A4A48] dark:text-neutral-300">
                      <strong>Requirements:</strong> {selectedBooking.projectRequirements}
                    </p>
                  )}
                  {selectedBooking.referenceLinks && (
                    <p className="text-xs text-[#4A4A48] dark:text-neutral-300 break-all">
                      <strong>Reference Links:</strong> {selectedBooking.referenceLinks}
                    </p>
                  )}
                  {selectedBooking.referenceFileName && (
                    <p className="text-xs text-[#4A4A48] dark:text-neutral-300">
                      <strong>Reference Attachment:</strong> {selectedBooking.referenceFileName}
                    </p>
                  )}
                </div>

                {/* Admin Workflow Controls */}
                <div className="pt-4 border-t border-black/10 dark:border-white/10 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold mb-1">Booking Status</label>
                      <select
                        value={editStatus}
                        onChange={(e) => setEditStatus(e.target.value as BookingStatus)}
                        className="w-full px-3 py-2 rounded-lg text-sm bg-[#F5F5F2] dark:bg-[#202020] border border-black/10 dark:border-white/10"
                      >
                        {STATUS_OPTIONS.map((st) => (
                          <option key={st} value={st}>
                            {st.replace('_', ' ')}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        Agreed Session Date
                      </label>
                      <input
                        type="text"
                        maxLength={64}
                        value={editAgreedDate}
                        onChange={(e) => setEditAgreedDate(e.target.value)}
                        placeholder="e.g., 2026-12-22 14:00"
                        className="w-full px-3 py-2 rounded-lg text-sm bg-[#F5F5F2] dark:bg-[#202020] border border-black/10 dark:border-white/10"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      Private Internal Studio Notes (Hidden from Clients)
                    </label>
                    <textarea
                      rows={3}
                      maxLength={3000}
                      value={editNotes}
                      onChange={(e) => setEditNotes(e.target.value)}
                      placeholder="Engineer assignment, quotation sent, studio room notes..."
                      className="w-full px-3 py-2 rounded-lg text-sm bg-[#F5F5F2] dark:bg-[#202020] border border-black/10 dark:border-white/10"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void saveUpdate()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FACC15] text-[#101010] text-xs font-bold hover:bg-[#EAB308]"
                  >
                    <Check className="w-4 h-4" />
                    <span>{saving ? 'Updating...' : 'Save Booking Review'}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#181818] p-8 text-center text-sm text-[#777777]">
                Select a booking request on the left to review details.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
