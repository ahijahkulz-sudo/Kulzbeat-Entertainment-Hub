import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  FileAudio,
  Mail,
  Shield,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  ALLOWED_REFERENCE_MIME_TYPES,
  EMAIL_PATTERN,
  FIELD_LIMITS,
  generateBookingReference,
  generateSafeDocId,
  sanitizeText,
} from '../lib/validation';
import type { BookingUrgency, ContactMethod } from '../types/kulzbeat';

const PROJECT_TYPE_OPTIONS = [
  'Music Production',
  'Recording',
  'Mixing and Mastering',
  'Live Instrument',
  'Songwriting',
  'Consultation',
  'Jingle',
  'Audiobook',
  'Full Album',
  'Other',
];

const URGENCY_OPTIONS: BookingUrgency[] = [
  'Flexible',
  'Standard (2-4 weeks)',
  'Priority (Under 2 weeks)',
  'Urgent',
];

const CONTACT_METHODS: ContactMethod[] = ['Email', 'Phone', 'WhatsApp'];

function mapInitialProjectType(rawType: string | null): string[] {
  if (!rawType) return [];
  const lower = rawType.toLowerCase();
  const matched = PROJECT_TYPE_OPTIONS.filter(
    (opt) => lower.includes(opt.toLowerCase()) || opt.toLowerCase().includes(lower),
  );
  if (matched.length > 0) return [matched[0]];
  if (lower.includes('vocal')) return ['Recording'];
  if (lower.includes('mix') || lower.includes('master')) return ['Mixing and Mastering'];
  if (lower.includes('bass') || lower.includes('live')) return ['Live Instrument'];
  if (lower.includes('spoken')) return ['Audiobook'];
  return ['Music Production'];
}

export const BookingPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialTypes = useMemo(
    () => mapInitialProjectType(searchParams.get('type') || searchParams.get('service')),
    [searchParams],
  );
  const refTrack = searchParams.get('refTrack') || '';

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [projectTypes, setProjectTypes] = useState<string[]>(
    initialTypes.length > 0 ? initialTypes : ['Music Production'],
  );

  // Step 2: Project details
  const [projectTitle, setProjectTitle] = useState(
    refTrack ? `Custom Project inspired by ${refTrack}` : '',
  );
  const [projectCategory, setProjectCategory] = useState('Single / Track');
  const [genre, setGenre] = useState('');
  const [deliverablesCount, setDeliverablesCount] = useState('1 track');
  const [projectDescription, setProjectDescription] = useState('');
  const [projectRequirements, setProjectRequirements] = useState('');
  const [referenceLinks, setReferenceLinks] = useState('');
  const [estimatedBudget, setEstimatedBudget] = useState('');
  const [additionalInfo, setAdditionalInfo] = useState('');
  const [referenceFileName, setReferenceFileName] = useState('');
  const [fileValidationNote, setFileValidationNote] = useState<string | null>(null);

  // Step 3: Preferred schedule
  const [preferredDate, setPreferredDate] = useState('');
  const [alternativeDate, setAlternativeDate] = useState('');
  const [preferredTime, setPreferredTime] = useState('Afternoon (12:00 – 17:00)');
  const [urgency, setUrgency] = useState<BookingUrgency>('Standard (2-4 weeks)');

  // Step 4: Client info + spam honeypot
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [companyOrArtistName, setCompanyOrArtistName] = useState('');
  const [preferredContactMethod, setPreferredContactMethod] = useState<ContactMethod>('Email');
  const [honeypot, setHoneypot] = useState('');

  // Submission state
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<{
    referenceCode: string;
    submittedAt: string;
    projectTitle: string;
    projectTypes: string[];
    preferredDate: string;
    preferredTime: string;
    clientName: string;
    clientEmail: string;
  } | null>(null);

  const toggleProjectType = (type: string) => {
    setProjectTypes((prev) =>
      prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type],
    );
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileValidationNote(null);
    const file = e.target.files?.[0];
    if (!file) {
      setReferenceFileName('');
      return;
    }

    if (file.size > FIELD_LIMITS.maxReferenceFileBytes) {
      setFileValidationNote('File exceeds 10 MB limit. Please attach a smaller preview or paste a cloud link.');
      setReferenceFileName('');
      e.target.value = '';
      return;
    }

    if (
      file.type &&
      !ALLOWED_REFERENCE_MIME_TYPES.includes(file.type) &&
      !file.name.match(/\.(mp3|wav|m4a|aac|ogg|pdf|zip|txt)$/i)
    ) {
      setFileValidationNote('Unsupported file format. Allowed: MP3, WAV, M4A, PDF, ZIP, TXT.');
      setReferenceFileName('');
      e.target.value = '';
      return;
    }

    setReferenceFileName(`${file.name} (${(file.size / 1024 / 1024).toFixed(2)} MB)`);
    setFileValidationNote(
      'File validated locally. Note: direct file binary upload requires cloud object storage; filename metadata is saved with your brief—please also include a cloud link if sharing large audio stems.',
    );
  };

  const validateCurrentStep = (): boolean => {
    setErrorMsg(null);
    if (step === 1) {
      if (projectTypes.length === 0) {
        setErrorMsg('Please select at least one project type to continue.');
        return false;
      }
      return true;
    }
    if (step === 2) {
      if (sanitizeText(projectTitle, FIELD_LIMITS.bookingTitleMax).length < 2) {
        setErrorMsg('Please enter a project title (at least 2 characters).');
        return false;
      }
      if (sanitizeText(projectDescription, FIELD_LIMITS.bookingDescMax).length < 10) {
        setErrorMsg('Please provide a project description (at least 10 characters).');
        return false;
      }
      return true;
    }
    if (step === 3) {
      if (!preferredDate) {
        setErrorMsg('Please choose your preferred start or session date.');
        return false;
      }
      return true;
    }
    if (step === 4) {
      if (sanitizeText(clientName, FIELD_LIMITS.nameMax).length < 2) {
        setErrorMsg('Please enter your full name.');
        return false;
      }
      if (!EMAIL_PATTERN.test(sanitizeText(clientEmail, FIELD_LIMITS.emailMax))) {
        setErrorMsg('Please enter a valid email address.');
        return false;
      }
      if (sanitizeText(clientPhone, FIELD_LIMITS.phoneMax).length < 5) {
        setErrorMsg('Please provide a valid contact phone number.');
        return false;
      }
      return true;
    }
    return true;
  };

  const handleNext = () => {
    if (!validateCurrentStep()) return;
    setStep((prev) => (prev < 4 ? ((prev + 1) as 1 | 2 | 3 | 4) : prev));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateCurrentStep()) return;

    // Honeypot spam guard
    if (honeypot.trim().length > 0) {
      setErrorMsg('Submission blocked by spam protection.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    const referenceCode = generateBookingReference();
    const bookingId = generateSafeDocId('bk');

    const payload = {
      referenceCode,
      projectTypes: projectTypes.slice(0, 10),
      projectTitle: sanitizeText(projectTitle, FIELD_LIMITS.bookingTitleMax),
      projectDescription: sanitizeText(projectDescription, FIELD_LIMITS.bookingDescMax),
      projectCategory: sanitizeText(projectCategory, 80) || 'Music Production',
      projectRequirements: sanitizeText(projectRequirements, FIELD_LIMITS.requirementsMax),
      genre: sanitizeText(genre, FIELD_LIMITS.genreMax),
      deliverablesCount: sanitizeText(deliverablesCount, 60),
      referenceLinks: sanitizeText(referenceLinks, FIELD_LIMITS.linksMax),
      estimatedBudget: sanitizeText(estimatedBudget, FIELD_LIMITS.budgetMax),
      additionalInfo: sanitizeText(additionalInfo, FIELD_LIMITS.requirementsMax),
      referenceFileName: sanitizeText(referenceFileName, 200),
      preferredDate: sanitizeText(preferredDate, 32),
      alternativeDate: sanitizeText(alternativeDate, 32),
      preferredTime: sanitizeText(preferredTime, 60),
      urgency,
      clientName: sanitizeText(clientName, FIELD_LIMITS.nameMax),
      clientEmail: sanitizeText(clientEmail, FIELD_LIMITS.emailMax),
      clientPhone: sanitizeText(clientPhone, FIELD_LIMITS.phoneMax),
      companyOrArtistName: sanitizeText(companyOrArtistName, FIELD_LIMITS.nameMax),
      preferredContactMethod,
      status: 'pending' as const,
      agreedDate: '',
      internalNotes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'bookings', bookingId), payload);
      setConfirmedBooking({
        referenceCode,
        submittedAt: new Date().toLocaleString(),
        projectTitle: payload.projectTitle,
        projectTypes: payload.projectTypes,
        preferredDate: payload.preferredDate,
        preferredTime: payload.preferredTime,
        clientName: payload.clientName,
        clientEmail: payload.clientEmail,
      });
      setStep(5);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `bookings/${bookingId}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-8 py-8 sm:py-12">
      <header className="mb-8">
        <p className="text-xs font-mono uppercase tracking-widest text-[#0078D4] dark:text-[#50B0F0] mb-2">
          Book Kulzbeat
        </p>
        <h1 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-[#1A1A1A] dark:text-[#F5F5F5] mb-2">
          Start Your Project Application
        </h1>
        <p className="text-sm text-[#475569] dark:text-slate-400">
          Complete the guided brief below. Requests are reviewed by our studio team before confirming session dates.
        </p>
      </header>

      {/* Progress Indicator (Steps 1-4) */}
      {step < 5 && (
        <div className="grid grid-cols-4 gap-2 mb-8" aria-label="Booking progress">
          {[
            { num: 1, label: 'Project Type' },
            { num: 2, label: 'Details' },
            { num: 3, label: 'Schedule' },
            { num: 4, label: 'Client Info' },
          ].map((item) => {
            const active = step === item.num;
            const completed = step > item.num;
            return (
              <div
                key={item.num}
                className={`rounded-xl px-3 py-2.5 border text-xs font-medium transition-colors ${
                  active
                    ? 'border-[#0078D4] dark:border-[#50B0F0] bg-[#0078D4]/12 dark:bg-[#50B0F0]/15 text-[#0078D4] dark:text-[#50B0F0] font-semibold'
                    : completed
                      ? 'border-[#0078D4]/35 dark:border-[#50B0F0]/35 fluent-card text-[#0F6CBD] dark:text-[#50B0F0]'
                      : 'border-slate-900/10 dark:border-white/10 bg-white/70 dark:bg-[#252525]/70 text-[#64748B] dark:text-slate-400'
                }`}
              >
                <span className="font-mono mr-1.5">{item.num}.</span>
                <span className="hidden sm:inline">{item.label}</span>
              </div>
            );
          })}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 flex items-center gap-2.5 text-sm text-red-600 dark:text-red-400"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Step 5: Confirmation Screen */}
      {step === 5 && confirmedBooking ? (
        <div className="fluent-card rounded-3xl border-[#0078D4]/40 dark:border-[#50B0F0]/40 p-6 sm:p-10 space-y-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl fluent-btn-primary text-white flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-mono uppercase tracking-wider text-[#0078D4] dark:text-[#50B0F0]">
                Booking Request Saved
              </p>
              <h2 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight text-[#1A1A1A] dark:text-[#F5F5F5]">
                Project Reference: {confirmedBooking.referenceCode}
              </h2>
              <p className="text-sm text-[#475569] dark:text-slate-400 mt-1">
                Submitted on {confirmedBooking.submittedAt}. Availability will be confirmed after administrator review.
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <span className="block text-xs text-[#64748B] dark:text-slate-400">Project Title</span>
              <span className="font-semibold text-[#1A1A1A] dark:text-[#F5F5F5]">
                {confirmedBooking.projectTitle}
              </span>
            </div>
            <div>
              <span className="block text-xs text-[#64748B] dark:text-slate-400">Selected Services</span>
              <span className="font-semibold text-[#1A1A1A] dark:text-[#F5F5F5]">
                {confirmedBooking.projectTypes.join(', ')}
              </span>
            </div>
            <div>
              <span className="block text-xs text-[#64748B] dark:text-slate-400">Requested Date & Time</span>
              <span className="font-semibold text-[#1A1A1A] dark:text-[#F5F5F5]">
                {confirmedBooking.preferredDate} · {confirmedBooking.preferredTime}
              </span>
            </div>
            <div>
              <span className="block text-xs text-[#64748B] dark:text-slate-400">Client</span>
              <span className="font-semibold text-[#1A1A1A] dark:text-[#F5F5F5]">
                {confirmedBooking.clientName} ({confirmedBooking.clientEmail})
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-900/10 dark:border-white/10 bg-[#F3F6FA]/70 dark:bg-[#1C1C1C]/70 p-4 flex items-start gap-3 text-xs text-[#475569] dark:text-slate-400">
            <Mail className="w-4 h-4 text-[#0078D4] dark:text-[#50B0F0] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-[#1A1A1A] dark:text-[#F5F5F5] mb-0.5">
                Confirmation Email Payload Prepared
              </p>
              <p>
                Your request is securely stored in the Kulzbeat database under reference{' '}
                <strong className="font-mono">{confirmedBooking.referenceCode}</strong>. Automated email notifications to {confirmedBooking.clientEmail} and the studio admin will dispatch automatically once a transactional email service is connected.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              to="/"
              className="px-5 py-3 rounded-xl fluent-btn-primary text-white font-semibold text-sm"
            >
              Return Home
            </Link>
            <Link
              to="/catalogue"
              className="px-5 py-3 rounded-xl border border-slate-900/15 dark:border-white/15 hover:border-[#0078D4] dark:hover:border-[#50B0F0] font-semibold text-sm transition-colors"
            >
              Explore Sounds
            </Link>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="fluent-card rounded-3xl p-6 sm:p-8 space-y-6"
        >
          {/* Step 1: Select Project Type */}
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <h2 className="font-display font-bold text-xl text-[#1A1A1A] dark:text-[#F5F5F5] mb-1">
                  1. Select Project Type
                </h2>
                <p className="text-sm text-[#475569] dark:text-slate-400">
                  Select one or more services required for your project.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {PROJECT_TYPE_OPTIONS.map((type) => {
                  const selected = projectTypes.includes(type);
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => toggleProjectType(type)}
                      className={`flex items-center justify-between px-4 py-3.5 rounded-xl border text-left text-sm font-medium transition-colors min-h-[48px] ${
                        selected
                          ? 'border-[#0078D4] dark:border-[#50B0F0] bg-[#0078D4]/10 dark:bg-[#50B0F0]/15 text-[#1A1A1A] dark:text-[#F5F5F5] font-semibold'
                          : 'border-slate-900/10 dark:border-white/10 bg-[#F3F6FA] dark:bg-[#1C1C1C] hover:border-[#0078D4]/50 dark:hover:border-[#50B0F0]/50'
                      }`}
                    >
                      <span>{type}</span>
                      <span
                        className={`w-5 h-5 rounded-md flex items-center justify-center border ${
                          selected
                            ? 'bg-[#0078D4] border-[#0078D4] dark:bg-[#50B0F0] dark:border-[#50B0F0] text-white dark:text-[#1A1A1A]'
                            : 'border-slate-900/20 dark:border-white/20'
                        }`}
                      >
                        {selected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Step 2: Project Details */}
          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h2 className="font-display font-bold text-xl text-[#1A1A1A] dark:text-[#F5F5F5] mb-1">
                  2. Project Details
                </h2>
                <p className="text-sm text-[#475569] dark:text-slate-400">
                  Share your sonic vision, technical scope, and reference direction.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Project Title *</label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.bookingTitleMax}
                    value={projectTitle}
                    onChange={(e) => setProjectTitle(e.target.value)}
                    placeholder="e.g., Debut Afrobeat Single / Brand Jingle"
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Project Category *</label>
                  <select
                    value={projectCategory}
                    onChange={(e) => setProjectCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                  >
                    <option value="Single / Track">Single / Track</option>
                    <option value="EP / Full Album">EP / Full Album</option>
                    <option value="Commercial / Brand Audio">Commercial / Brand Audio</option>
                    <option value="Audiobook / Spoken Word">Audiobook / Spoken Word</option>
                    <option value="Live Recording Session">Live Recording Session</option>
                    <option value="Advisory / Consultation">Advisory / Consultation</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1.5">
                  Project Description *
                </label>
                <textarea
                  required
                  rows={4}
                  maxLength={FIELD_LIMITS.bookingDescMax}
                  value={projectDescription}
                  onChange={(e) => setProjectDescription(e.target.value)}
                  placeholder="Describe your concept, musical direction, target outcome, and stage of completion..."
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Genre / Style</label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.genreMax}
                    value={genre}
                    onChange={(e) => setGenre(e.target.value)}
                    placeholder="e.g., Afrobeat, Gospel, Cinematic"
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    Songs / Deliverables
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={deliverablesCount}
                    onChange={(e) => setDeliverablesCount(e.target.value)}
                    placeholder="e.g., 1 song, 8-track EP, 30s jingle"
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    Estimated Budget (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.budgetMax}
                    value={estimatedBudget}
                    onChange={(e) => setEstimatedBudget(e.target.value)}
                    placeholder="Optional"
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1.5">
                  Technical Requirements & Instrumentation
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.requirementsMax}
                  value={projectRequirements}
                  onChange={(e) => setProjectRequirements(e.target.value)}
                  placeholder="e.g., Live bass tracking, 2 vocalists, stem delivery"
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1.5">
                  Reference Links (Demos, Sound Direction)
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.linksMax}
                  value={referenceLinks}
                  onChange={(e) => setReferenceLinks(e.target.value)}
                  placeholder="Paste private cloud links or reference URLs"
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1.5">
                  Attach Reference File (Max 10 MB — Audio / PDF / ZIP)
                </label>
                <label className="flex items-center gap-3 px-4 py-3 rounded-xl border border-dashed border-slate-900/20 dark:border-white/20 bg-[#F3F6FA] dark:bg-[#1C1C1C] cursor-pointer hover:border-[#0078D4] dark:hover:border-[#50B0F0] transition-colors">
                  <FileAudio className="w-5 h-5 text-[#0078D4] dark:text-[#50B0F0] shrink-0" />
                  <span className="text-xs text-[#475569] dark:text-slate-300 truncate">
                    {referenceFileName || 'Choose validated audio demo or brief document...'}
                  </span>
                  <input
                    type="file"
                    accept=".mp3,.wav,.m4a,.aac,.ogg,.pdf,.zip,.txt"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
                {fileValidationNote && (
                  <p className="mt-1.5 text-xs text-[#64748B] dark:text-slate-400">
                    {fileValidationNote}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1.5">
                  Additional Information
                </label>
                <textarea
                  rows={2}
                  maxLength={FIELD_LIMITS.requirementsMax}
                  value={additionalInfo}
                  onChange={(e) => setAdditionalInfo(e.target.value)}
                  placeholder="Anything else our producers or engineers should know"
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* Step 3: Preferred Schedule */}
          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h2 className="font-display font-bold text-xl text-[#1A1A1A] dark:text-[#F5F5F5] mb-1">
                  3. Preferred Schedule
                </h2>
                <p className="text-sm text-[#475569] dark:text-slate-400">
                  Select your ideal dates. Studio availability is verified and confirmed manually by an administrator.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Preferred Date *</label>
                  <input
                    type="date"
                    required
                    value={preferredDate}
                    onChange={(e) => setPreferredDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    Alternative Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={alternativeDate}
                    onChange={(e) => setAlternativeDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    Preferred Session / Contact Time
                  </label>
                  <select
                    value={preferredTime}
                    onChange={(e) => setPreferredTime(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                  >
                    <option value="Morning (09:00 – 12:00)">Morning (09:00 – 12:00)</option>
                    <option value="Afternoon (12:00 – 17:00)">Afternoon (12:00 – 17:00)</option>
                    <option value="Evening (17:00 – 21:00)">Evening (17:00 – 21:00)</option>
                    <option value="Flexible">Flexible</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">Project Urgency</label>
                  <select
                    value={urgency}
                    onChange={(e) => setUrgency(e.target.value as BookingUrgency)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                  >
                    {URGENCY_OPTIONS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 p-4 flex items-start gap-3 text-xs text-[#475569] dark:text-slate-400">
                <Calendar className="w-4 h-4 text-[#0078D4] dark:text-[#50B0F0] shrink-0 mt-0.5" />
                <span>
                  Submitting this application places your project in our review queue. Dates remain provisional until approved by a Kulzbeat administrator.
                </span>
              </div>
            </div>
          )}

          {/* Step 4: Client Information */}
          {step === 4 && (
            <div className="space-y-5">
              <div>
                <h2 className="font-display font-bold text-xl text-[#1A1A1A] dark:text-[#F5F5F5] mb-1">
                  4. Client Information
                </h2>
                <p className="text-sm text-[#475569] dark:text-slate-400">
                  Your contact details remain private and are accessible only to authorized Kulzbeat administrators.
                </p>
              </div>

              {/* Hidden Spam Honeypot */}
              <div className="hidden" aria-hidden="true">
                <label htmlFor="website_url">Leave empty</label>
                <input
                  id="website_url"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Full Name *</label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.nameMax}
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Email Address *</label>
                  <input
                    type="email"
                    required
                    maxLength={FIELD_LIMITS.emailMax}
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                    placeholder="you@domain.com"
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Phone Number *</label>
                  <input
                    type="tel"
                    required
                    maxLength={FIELD_LIMITS.phoneMax}
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    placeholder="+..."
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    Artist / Company Name (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.nameMax}
                    value={companyOrArtistName}
                    onChange={(e) => setCompanyOrArtistName(e.target.value)}
                    placeholder="Optional"
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1.5">
                  Preferred Communication Method
                </label>
                <div className="flex flex-wrap gap-2">
                  {CONTACT_METHODS.map((method) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setPreferredContactMethod(method)}
                      className={`px-4 py-2.5 rounded-xl text-xs font-semibold border transition-colors min-h-[44px] ${
                        preferredContactMethod === method
                          ? 'fluent-btn-primary border-[#0078D4] text-white'
                          : 'border-slate-900/10 dark:border-white/10 bg-[#F3F6FA] dark:bg-[#1C1C1C] text-[#1A1A1A] dark:text-[#F5F5F5] hover:border-[#0078D4] dark:hover:border-[#50B0F0]'
                      }`}
                    >
                      {method}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 p-4 flex items-start gap-3 text-xs text-[#475569] dark:text-slate-400">
                <Shield className="w-4 h-4 text-[#0078D4] dark:text-[#50B0F0] shrink-0 mt-0.5" />
                <span>
                  Your project details are protected by strict Firestore security rules and cannot be viewed by other visitors or clients.
                </span>
              </div>
            </div>
          )}

          {/* Footer Step Navigation */}
          <div className="pt-4 border-t border-slate-900/10 dark:border-white/10 flex items-center justify-between gap-3">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setStep((prev) => (prev - 1) as 1 | 2 | 3 | 4);
                }}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-slate-900/15 dark:border-white/15 hover:border-[#0078D4] dark:hover:border-[#50B0F0] text-sm font-semibold min-h-[44px] transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
            ) : (
              <div />
            )}

            {step < 4 ? (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl fluent-btn-primary text-white font-semibold text-sm min-h-[44px]"
              >
                <span>Continue</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl fluent-btn-primary text-white font-semibold text-sm disabled:opacity-60 min-h-[44px]"
              >
                <span>{submitting ? 'Submitting Request...' : 'Submit Project Request'}</span>
                <Check className="w-4 h-4" />
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
};
