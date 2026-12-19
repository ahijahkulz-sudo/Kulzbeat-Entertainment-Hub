import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { ArrowLeft, CheckCircle2, Pause, Play, Send } from 'lucide-react';
import { ArtworkImage } from '../components/ArtworkImage';
import { useAudioPlayer } from '../contexts/AudioPlayerContext';
import { useSiteData } from '../contexts/SiteDataContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { EMAIL_PATTERN, FIELD_LIMITS, sanitizeText } from '../lib/validation';
import type { LicenceCategory } from '../types/kulzbeat';

export const CatalogueDetailPage: React.FC = () => {
  const { trackId } = useParams<{ trackId: string }>();
  const { catalogue } = useSiteData();
  const { currentTrack, isPlaying, playTrack } = useAudioPlayer();

  const track = catalogue.find((t) => t.id === trackId);

  const [licenceType, setLicenceType] = useState<LicenceCategory>(
    track?.licensingOptions[0] || 'Non-Exclusive Commercial Use',
  );
  const [inquirerName, setInquirerName] = useState('');
  const [inquirerEmail, setInquirerEmail] = useState('');
  const [companyOrProject, setCompanyOrProject] = useState('');
  const [usageNotes, setUsageNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  if (!track) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-8 py-16 text-center">
        <h1 className="font-display font-bold text-2xl mb-3">Track Not Found</h1>
        <p className="text-sm text-[#64748B] dark:text-slate-400 mb-6">
          This catalogue entry may be unpublished or unavailable.
        </p>
        <Link
          to="/catalogue"
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl fluent-btn-primary text-sm font-semibold"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Catalogue
        </Link>
      </div>
    );
  }

  const isTrackPlaying = currentTrack?.id === track.id && isPlaying;

  const handleEnquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const nameClean = sanitizeText(inquirerName, FIELD_LIMITS.nameMax);
    const emailClean = sanitizeText(inquirerEmail, FIELD_LIMITS.emailMax);
    const companyClean = sanitizeText(companyOrProject, 160);
    const notesClean = sanitizeText(usageNotes, 1500);

    if (nameClean.length < 2) {
      setFormError('Please enter your full name.');
      return;
    }
    if (!EMAIL_PATTERN.test(emailClean)) {
      setFormError('Please enter a valid email address.');
      return;
    }
    if (notesClean.length < 5) {
      setFormError('Please describe your intended usage.');
      return;
    }

    setSubmitting(true);
    try {
      await addDoc(collection(db, 'licensingEnquiries'), {
        trackId: track.id,
        trackTitle: track.title.slice(0, 140),
        licenceType,
        inquirerName: nameClean,
        inquirerEmail: emailClean,
        companyOrProject: companyClean,
        usageNotes: notesClean,
        status: 'pending',
        createdAt: serverTimestamp(),
      });
      setSubmitted(true);
      setUsageNotes('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'licensingEnquiries');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 sm:py-12 space-y-10">
      <Link
        to="/catalogue"
        className="inline-flex items-center gap-2 text-xs font-semibold text-[#64748B] hover:text-[#0078D4] dark:text-slate-400 dark:hover:text-[#50B0F0] transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Catalogue
      </Link>

      {/* Main Detail Header */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5">
          <div className="aspect-square rounded-2xl overflow-hidden border border-slate-900/10 dark:border-white/10 shadow-lg bg-[#252525]">
            <ArtworkImage
              src={track.artworkUrl}
              alt={`${track.title} cover artwork`}
              title={track.title}
            />
          </div>
        </div>

        <div className="lg:col-span-7 space-y-6">
          <div>
            <div className="text-xs font-medium text-[#64748B] dark:text-slate-400 flex flex-wrap items-center gap-2 mb-2">
              <span>{track.category}</span>
              <span aria-hidden="true">·</span>
              <span>{track.genre}</span>
              {track.isSample && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#0078D4] dark:text-[#50B0F0] font-semibold">Sample Preview</span>
                </>
              )}
            </div>

            <h1 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight mb-2">
              {track.title}
            </h1>
            <p className="text-base text-[#475569] dark:text-slate-300">{track.credits}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => playTrack(track, catalogue)}
              className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl fluent-btn-primary font-semibold text-sm min-h-[44px]"
            >
              {isTrackPlaying ? (
                <>
                  <Pause className="w-4 h-4 fill-current" />
                  <span>Pause Preview</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  <span>Play Preview</span>
                </>
              )}
            </button>

            <Link
              to={`/book?service=Music+Production&refTrack=${encodeURIComponent(track.title)}`}
              className="px-5 py-3.5 rounded-xl fluent-card hover:border-[#0078D4] dark:hover:border-[#50B0F0] text-sm font-semibold min-h-[44px] inline-flex items-center transition-colors"
            >
              Request Custom Production
            </Link>
          </div>

          <p className="text-sm sm:text-base text-[#475569] dark:text-slate-300 leading-relaxed">
            {track.description}
          </p>

          {/* Metadata Table */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-5 border-y border-slate-900/8 dark:border-white/10">
            <div>
              <span className="block text-[11px] uppercase tracking-wider text-[#64748B] dark:text-slate-400">BPM</span>
              <span className="font-mono font-semibold text-sm tabular-nums">{track.bpm}</span>
            </div>
            <div>
              <span className="block text-[11px] uppercase tracking-wider text-[#64748B] dark:text-slate-400">Key</span>
              <span className="font-semibold text-sm">{track.musicalKey}</span>
            </div>
            <div>
              <span className="block text-[11px] uppercase tracking-wider text-[#64748B] dark:text-slate-400">Mood</span>
              <span className="font-semibold text-sm">{track.mood}</span>
            </div>
            <div>
              <span className="block text-[11px] uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                Duration
              </span>
              <span className="font-mono font-semibold text-sm tabular-nums">{track.duration}</span>
            </div>
          </div>

          <div className="space-y-2 text-sm">
            {track.instrumentation && (
              <p>
                <span className="text-[#64748B] dark:text-slate-400">Instrumentation: </span>
                <span>{track.instrumentation}</span>
              </p>
            )}
            {track.productionInfo && (
              <p>
                <span className="text-[#64748B] dark:text-slate-400">Production Info: </span>
                <span>{track.productionInfo}</span>
              </p>
            )}
            <p>
              <span className="text-[#64748B] dark:text-slate-400">Licensing Status: </span>
              <span className="font-semibold text-[#0078D4] dark:text-[#50B0F0]">
                {track.licensingStatus}
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* Licensing Enquiry Section */}
      <section className="rounded-2xl fluent-card p-6 sm:p-8">
        <div className="max-w-2xl">
          <h2 className="font-display font-bold text-2xl tracking-tight mb-2">
            Licensing Enquiry
          </h2>
          <p className="text-sm text-[#64748B] dark:text-slate-400 mb-6">
            Proposed licensing categories are reviewed by the Kulzbeat team before issuing agreements or master files. Automatic online checkout is disabled until legal terms and payment rails are configured.
          </p>

          {track.licensingStatus === 'Unavailable' || track.licensingOptions.length === 0 ? (
            <p className="text-sm font-medium text-[#64748B] dark:text-slate-400">
              Licensing enquiries are currently closed for this production.
            </p>
          ) : submitted ? (
            <div className="rounded-xl border border-[#0078D4]/30 dark:border-[#50B0F0]/35 bg-[#0078D4]/8 dark:bg-[#50B0F0]/12 p-5 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-[#0078D4] dark:text-[#50B0F0] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-sm mb-1">Licensing Enquiry Recorded</p>
                <p className="text-xs text-[#475569] dark:text-slate-300">
                  Your enquiry for <strong>{track.title}</strong> ({licenceType}) has been saved for administrative review.
                </p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleEnquirySubmit} className="space-y-4">
              {formError && (
                <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-4 py-3 text-xs text-red-600 dark:text-red-400">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold mb-1.5">
                  Proposed Licence Category
                </label>
                <select
                  value={licenceType}
                  onChange={(e) => setLicenceType(e.target.value as LicenceCategory)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                >
                  {track.licensingOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Full Name *</label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.nameMax}
                    value={inquirerName}
                    onChange={(e) => setInquirerName(e.target.value)}
                    placeholder="Your name"
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Email Address *</label>
                  <input
                    type="email"
                    required
                    maxLength={FIELD_LIMITS.emailMax}
                    value={inquirerEmail}
                    onChange={(e) => setInquirerEmail(e.target.value)}
                    placeholder="you@domain.com"
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1.5">
                  Company, Brand, or Project Name (Optional)
                </label>
                <input
                  type="text"
                  maxLength={160}
                  value={companyOrProject}
                  onChange={(e) => setCompanyOrProject(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1.5">
                  Intended Usage & Territory *
                </label>
                <textarea
                  required
                  rows={3}
                  maxLength={1500}
                  value={usageNotes}
                  onChange={(e) => setUsageNotes(e.target.value)}
                  placeholder="Describe where and how you plan to use this audio (e.g., streaming release, commercial campaign, film cue)..."
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl fluent-btn-primary font-semibold text-sm disabled:opacity-60 min-h-[44px]"
              >
                <Send className="w-4 h-4" />
                <span>{submitting ? 'Submitting...' : 'Submit Licensing Enquiry'}</span>
              </button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
};
