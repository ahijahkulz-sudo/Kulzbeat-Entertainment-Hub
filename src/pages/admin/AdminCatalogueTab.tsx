import React, { useState } from 'react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { Check, Edit3, Eye, EyeOff, Plus, Trash2, X } from 'lucide-react';
import { ArtworkImage } from '../../components/ArtworkImage';
import { useAuth } from '../../contexts/AuthContext';
import { CATALOGUE_CATEGORIES } from '../../data/defaults';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { FIELD_LIMITS, generateSafeDocId, isSafeMediaUrl, sanitizeText } from '../../lib/validation';
import type { CatalogueCategory, CatalogueTrack, LicenceCategory, LicensingStatus } from '../../types/kulzbeat';

const ALL_LICENCE_OPTIONS: LicenceCategory[] = [
  'Personal Use',
  'Non-Exclusive Commercial Use',
  'Exclusive Licensing',
  'Custom Licensing',
];

const ARTWORK_PRESETS = [
  { label: 'Afrobeat Gold Cover', url: '/src/assets/images/artwork_afrobeat_gold_1797433310814.jpg' },
  { label: 'Gospel Harmony Cover', url: '/src/assets/images/artwork_gospel_harmony_1797433311402.jpg' },
  { label: 'Cinematic Horizon Cover', url: '/src/assets/images/artwork_cinematic_score_1797433311545.jpg' },
  { label: 'Live Bass Session Cover', url: '/src/assets/images/artwork_live_session_1797433319315.jpg' },
];

const AUDIO_PRESETS = [
  { label: 'Sample: Afrobeat Pulse', url: '/samples/sample-afrobeat-groove.mp3' },
  { label: 'Sample: Gospel Chords', url: '/samples/sample-gospel-chords.mp3' },
  { label: 'Sample: Ambient Horizon', url: '/samples/sample-ambient-horizon.mp3' },
  { label: 'Sample: Mastered Groove', url: '/samples/sample-ab-mastered.mp3' },
];

interface Props {
  tracks: CatalogueTrack[];
  onReload: () => Promise<void>;
}

export const AdminCatalogueTab: React.FC<Props> = ({ tracks, onReload }) => {
  const { user } = useAuth();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<CatalogueCategory>('Instrumentals');
  const [genre, setGenre] = useState('Afrobeat');
  const [bpm, setBpm] = useState(105);
  const [musicalKey, setMusicalKey] = useState('A Minor');
  const [mood, setMood] = useState('Energetic');
  const [duration, setDuration] = useState('2:30');
  const [durationSeconds, setDurationSeconds] = useState(150);
  const [instrumentation, setInstrumentation] = useState('');
  const [credits, setCredits] = useState('Produced by Kulzbeat');
  const [description, setDescription] = useState('');
  const [productionInfo, setProductionInfo] = useState('');
  const [artworkUrl, setArtworkUrl] = useState(ARTWORK_PRESETS[0].url);
  const [previewAudioUrl, setPreviewAudioUrl] = useState('');
  const [licensingStatus, setLicensingStatus] = useState<LicensingStatus>('Available for Enquiry');
  const [licensingOptions, setLicensingOptions] = useState<LicenceCategory[]>([
    'Personal Use',
    'Non-Exclusive Commercial Use',
  ]);
  const [isFeatured, setIsFeatured] = useState(false);
  const [isSample, setIsSample] = useState(false);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setCategory('Instrumentals');
    setGenre('Afrobeat');
    setBpm(105);
    setMusicalKey('A Minor');
    setMood('Energetic');
    setDuration('2:30');
    setDurationSeconds(150);
    setInstrumentation('');
    setCredits('Produced by Kulzbeat');
    setDescription('');
    setProductionInfo('');
    setArtworkUrl(ARTWORK_PRESETS[0].url);
    setPreviewAudioUrl('');
    setLicensingStatus('Available for Enquiry');
    setLicensingOptions(['Personal Use', 'Non-Exclusive Commercial Use']);
    setIsFeatured(false);
    setIsSample(false);
  };

  const openEdit = (track: CatalogueTrack) => {
    setEditingId(track.id);
    setTitle(track.title);
    setCategory(track.category);
    setGenre(track.genre);
    setBpm(track.bpm);
    setMusicalKey(track.musicalKey);
    setMood(track.mood);
    setDuration(track.duration);
    setDurationSeconds(track.durationSeconds);
    setInstrumentation(track.instrumentation || '');
    setCredits(track.credits);
    setDescription(track.description);
    setProductionInfo(track.productionInfo || '');
    setArtworkUrl(track.artworkUrl || ARTWORK_PRESETS[0].url);
    setPreviewAudioUrl(track.previewAudioUrl || '');
    setLicensingStatus(track.licensingStatus);
    setLicensingOptions(track.licensingOptions);
    setIsFeatured(track.isFeatured);
    setIsSample(track.isSample);
    setShowForm(true);
  };

  const toggleLicence = (opt: LicenceCategory) => {
    setLicensingOptions((prev) =>
      prev.includes(opt) ? prev.filter((item) => item !== opt) : [...prev, opt],
    );
  };

  const handleSave = async (publishState: boolean) => {
    setStatusMessage(null);
    const cleanTitle = sanitizeText(title, FIELD_LIMITS.titleMax);
    if (!cleanTitle) {
      setStatusMessage('Track title is required.');
      return;
    }
    if (!isSafeMediaUrl(artworkUrl) || !isSafeMediaUrl(previewAudioUrl)) {
      setStatusMessage('Artwork and Preview Audio URLs must use safe https:// or local / paths.');
      return;
    }

    setSaving(true);
    const trackId = editingId || generateSafeDocId('trk');
    const existing = editingId ? tracks.find((t) => t.id === editingId) : null;

    const payload = {
      title: cleanTitle,
      category,
      genre: sanitizeText(genre, FIELD_LIMITS.genreMax) || 'General',
      bpm: Math.max(0, Math.min(320, Number(bpm) || 0)),
      musicalKey: sanitizeText(musicalKey, FIELD_LIMITS.keyMax) || 'C Major',
      mood: sanitizeText(mood, FIELD_LIMITS.moodMax) || 'Balanced',
      duration: sanitizeText(duration, FIELD_LIMITS.durationMax) || '0:30',
      durationSeconds: Math.max(0, Math.min(7200, Number(durationSeconds) || 0)),
      instrumentation: sanitizeText(instrumentation, FIELD_LIMITS.instrumentationMax),
      credits: sanitizeText(credits, FIELD_LIMITS.creditsMax) || 'Kulzbeat',
      description: sanitizeText(description, FIELD_LIMITS.descMax),
      productionInfo: sanitizeText(productionInfo, FIELD_LIMITS.productionInfoMax),
      artworkUrl: sanitizeText(artworkUrl, FIELD_LIMITS.urlMax),
      previewAudioUrl: sanitizeText(previewAudioUrl, FIELD_LIMITS.urlMax),
      licensingStatus,
      licensingOptions: licensingOptions.slice(0, 6),
      isPublished: publishState,
      isFeatured,
      isSample,
      createdBy: existing?.createdBy || user?.uid || 'admin',
      createdAt: existing?.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'catalogue', trackId), payload);
      await onReload();
      setShowForm(false);
      resetForm();
      setStatusMessage(
        publishState
          ? `Published "${cleanTitle}" to the public catalogue.`
          : `Saved "${cleanTitle}" as draft.`,
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `catalogue/${trackId}`);
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (track: CatalogueTrack) => {
    try {
      await updateDoc(doc(db, 'catalogue', track.id), {
        isPublished: !track.isPublished,
        updatedAt: serverTimestamp(),
      });
      await onReload();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `catalogue/${track.id}`);
    }
  };

  const handleDelete = async (trackId: string) => {
    try {
      await deleteDoc(doc(db, 'catalogue', trackId));
      setConfirmDeleteId(null);
      await onReload();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `catalogue/${trackId}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-xl text-[#1A1A1A] dark:text-[#F5F5F5]">Catalogue Management</h2>
          <p className="text-xs text-[#64748B] dark:text-slate-400">
            Publish preview-only audio assets. Never link private unmastered stems or master files in public preview URLs.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            resetForm();
            setShowForm(true);
          }}
          className="fluent-btn-primary inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-xs whitespace-nowrap shrink-0 min-h-[40px]"
        >
          <Plus className="w-4 h-4" />
          <span>Add Catalogue Entry</span>
        </button>
      </div>

      {statusMessage && (
        <div className="rounded-xl border border-[#0078D4]/30 bg-[#0078D4]/10 px-4 py-3 text-xs font-medium text-[#0F6CBD] dark:text-[#50B0F0]">
          {statusMessage}
        </div>
      )}

      {showForm && (
        <div className="fluent-card rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-lg text-[#1A1A1A] dark:text-[#F5F5F5]">
              {editingId ? 'Edit Catalogue Entry' : 'New Catalogue Entry'}
            </h3>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
              aria-label="Close form"
              className="p-2 rounded-lg hover:bg-slate-900/5 dark:hover:bg-white/10 text-[#64748B] dark:text-slate-400"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1 text-[#1A1A1A] dark:text-[#F5F5F5]">Track Title *</label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.titleMax}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1 text-[#1A1A1A] dark:text-[#F5F5F5]">Category *</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as CatalogueCategory)}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              >
                {CATALOGUE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1 text-[#1A1A1A] dark:text-[#F5F5F5]">Genre</label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.genreMax}
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1 text-[#1A1A1A] dark:text-[#F5F5F5]">BPM</label>
              <input
                type="number"
                min={0}
                max={320}
                value={bpm}
                onChange={(e) => setBpm(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl text-sm font-mono bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1 text-[#1A1A1A] dark:text-[#F5F5F5]">Musical Key</label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.keyMax}
                value={musicalKey}
                onChange={(e) => setMusicalKey(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1 text-[#1A1A1A] dark:text-[#F5F5F5]">Mood</label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.moodMax}
                value={mood}
                onChange={(e) => setMood(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1 text-[#1A1A1A] dark:text-[#F5F5F5]">Duration (M:SS)</label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.durationMax}
                value={duration}
                onChange={(e) => {
                  setDuration(e.target.value);
                  const parts = e.target.value.split(':');
                  if (parts.length === 2) {
                    setDurationSeconds((Number(parts[0]) || 0) * 60 + (Number(parts[1]) || 0));
                  }
                }}
                className="w-full px-3 py-2 rounded-xl text-sm font-mono bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1 text-[#1A1A1A] dark:text-[#F5F5F5]">Production Credits *</label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.creditsMax}
                value={credits}
                onChange={(e) => setCredits(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1 text-[#1A1A1A] dark:text-[#F5F5F5]">Instrumentation</label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.instrumentationMax}
                value={instrumentation}
                onChange={(e) => setInstrumentation(e.target.value)}
                placeholder="e.g., Live Bass, Guitar, Synth Pad"
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1 text-[#1A1A1A] dark:text-[#F5F5F5]">Artwork URL</label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.urlMax}
                value={artworkUrl}
                onChange={(e) => setArtworkUrl(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs font-mono bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none mb-1.5"
              />
              <div className="flex flex-wrap gap-1.5">
                {ARTWORK_PRESETS.map((p) => (
                  <button
                    key={p.url}
                    type="button"
                    onClick={() => setArtworkUrl(p.url)}
                    className="text-[11px] px-2.5 py-1 rounded-lg bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#475569] dark:text-slate-300 hover:bg-[#0078D4] hover:text-white hover:border-[#0078D4] transition"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1 text-[#1A1A1A] dark:text-[#F5F5F5]">
                Public Audio Preview URL (Preview Only)
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.urlMax}
                value={previewAudioUrl}
                onChange={(e) => setPreviewAudioUrl(e.target.value)}
                placeholder="https://... or /samples/..."
                className="w-full px-3 py-2 rounded-xl text-xs font-mono bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none mb-1.5"
              />
              <div className="flex flex-wrap gap-1.5">
                {AUDIO_PRESETS.map((p) => (
                  <button
                    key={p.url}
                    type="button"
                    onClick={() => setPreviewAudioUrl(p.url)}
                    className="text-[11px] px-2.5 py-1 rounded-lg bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#475569] dark:text-slate-300 hover:bg-[#0078D4] hover:text-white hover:border-[#0078D4] transition"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1 text-[#1A1A1A] dark:text-[#F5F5F5]">Description</label>
            <textarea
              rows={2}
              maxLength={FIELD_LIMITS.descMax}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1 text-[#1A1A1A] dark:text-[#F5F5F5]">Licensing Status</label>
              <select
                value={licensingStatus}
                onChange={(e) => setLicensingStatus(e.target.value as LicensingStatus)}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              >
                <option value="Available for Enquiry">Available for Enquiry</option>
                <option value="Enquiry Only">Enquiry Only</option>
                <option value="Unavailable">Unavailable</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5 text-[#1A1A1A] dark:text-[#F5F5F5]">
                Available Proposed Licences
              </label>
              <div className="flex flex-wrap gap-2">
                {ALL_LICENCE_OPTIONS.map((opt) => {
                  const checked = licensingOptions.includes(opt);
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => toggleLicence(opt)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition ${
                        checked
                          ? 'bg-[#0078D4] text-white border-[#0078D4]'
                          : 'border-slate-900/10 dark:border-white/10 text-[#475569] dark:text-slate-300 hover:border-[#0078D4]/50'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-2">
            <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer text-[#1A1A1A] dark:text-[#F5F5F5]">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="accent-[#0078D4] dark:accent-[#50B0F0]"
              />
              <span>Feature on Homepage</span>
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer text-[#1A1A1A] dark:text-[#F5F5F5]">
              <input
                type="checkbox"
                checked={isSample}
                onChange={(e) => setIsSample(e.target.checked)}
                className="accent-[#0078D4] dark:accent-[#50B0F0]"
              />
              <span>Label as Sample Content</span>
            </label>
          </div>

          <div className="flex flex-wrap gap-3 pt-4 border-t border-slate-900/10 dark:border-white/10">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave(false)}
              className="px-4 py-2.5 rounded-xl border border-slate-900/15 dark:border-white/15 bg-white dark:bg-[#252525] text-xs font-semibold text-[#1A1A1A] dark:text-[#F5F5F5] hover:border-[#0078D4] dark:hover:border-[#50B0F0] transition"
            >
              Save as Draft
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave(true)}
              className="fluent-btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-semibold"
            >
              <Check className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Publish to Catalogue'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Existing Catalogue Table */}
      <div className="fluent-card rounded-2xl overflow-hidden">
        {tracks.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#64748B] dark:text-slate-400">
            No entries in the Firestore catalogue collection yet. Create your first entry above or seed samples from Overview.
          </div>
        ) : (
          <div className="divide-y divide-slate-900/10 dark:divide-white/10">
            {tracks.map((track) => (
              <div
                key={track.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-12 h-12 rounded-xl overflow-hidden shrink-0 bg-slate-900">
                    <ArtworkImage src={track.artworkUrl} alt={track.title} title={track.title} />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-[#1A1A1A] dark:text-[#F5F5F5] truncate">
                      {track.title}{' '}
                      {track.isSample && (
                        <span className="text-xs font-normal text-[#64748B] dark:text-slate-400">(Sample)</span>
                      )}
                    </p>
                    <p className="text-xs text-[#64748B] dark:text-slate-400 truncate font-mono tabular-nums">
                      {track.category} · {track.genre} · {track.bpm} BPM ·{' '}
                      <span
                        className={
                          track.isPublished
                            ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                            : 'text-[#0078D4] dark:text-[#50B0F0] font-semibold'
                        }
                      >
                        {track.isPublished ? 'Published' : 'Draft'}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void togglePublish(track)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-900/10 dark:border-white/10 text-xs font-medium text-[#1A1A1A] dark:text-[#F5F5F5] hover:border-[#0078D4] dark:hover:border-[#50B0F0] transition"
                  >
                    {track.isPublished ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>Unpublish</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        <span>Publish</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(track)}
                    aria-label={`Edit ${track.title}`}
                    className="p-2 rounded-lg border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] hover:border-[#0078D4] dark:hover:border-[#50B0F0] transition"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  {confirmDeleteId === track.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void handleDelete(track.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1.5 rounded-lg text-xs text-[#64748B] dark:text-slate-400"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(track.id)}
                      aria-label={`Delete ${track.title}`}
                      className="p-2 rounded-lg border border-slate-900/10 dark:border-white/10 text-red-500 hover:bg-red-500/10"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
