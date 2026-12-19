import React, { useState } from 'react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { Check, Edit3, Eye, EyeOff, Plus, Trash2, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { FIELD_LIMITS, generateSafeDocId, isSafeMediaUrl, sanitizeText, toSlug } from '../../lib/validation';
import type { PortfolioProject, StudioService } from '../../types/kulzbeat';

interface Props {
  services: StudioService[];
  portfolio: PortfolioProject[];
  onReload: () => Promise<void>;
}

export const AdminServicesPortfolioTab: React.FC<Props> = ({
  services,
  portfolio,
  onReload,
}) => {
  const [subTab, setSubTab] = useState<'services' | 'portfolio'>('services');
  const [msg, setMsg] = useState<string | null>(null);

  // Service Form State
  const [svcEditId, setSvcEditId] = useState<string | null>(null);
  const [showSvcForm, setShowSvcForm] = useState(false);
  const [svcTitle, setSvcTitle] = useState('');
  const [svcGroup, setSvcGroup] = useState('Production');
  const [svcShort, setSvcShort] = useState('');
  const [svcDesc, setSvcDesc] = useState('');
  const [svcDeliverables, setSvcDeliverables] = useState('');
  const [svcImage, setSvcImage] = useState('/src/assets/images/hero_studio_console_1797433311982.jpg');
  const [svcPricingMode, setSvcPricingMode] = useState<'quotation' | 'fixed'>('quotation');
  const [svcPriceLabel, setSvcPriceLabel] = useState('By Quotation');
  const [svcOrder, setSvcOrder] = useState(1);

  // Portfolio Form State
  const [portEditId, setPortEditId] = useState<string | null>(null);
  const [showPortForm, setShowPortForm] = useState(false);
  const [portTitle, setPortTitle] = useState('');
  const [portClient, setPortClient] = useState('');
  const [portCat, setPortCat] = useState('Music Production');
  const [portCredits, setPortCredits] = useState('');
  const [portDesc, setPortDesc] = useState('');
  const [portArtwork, setPortArtwork] = useState('/src/assets/images/artwork_afrobeat_gold_1797433310814.jpg');
  const [portAudio, setPortAudio] = useState('');
  const [portYear, setPortYear] = useState('2026');

  const openServiceEdit = (svc: StudioService) => {
    setSvcEditId(svc.id);
    setSvcTitle(svc.title);
    setSvcGroup(svc.group);
    setSvcShort(svc.shortDescription);
    setSvcDesc(svc.description);
    setSvcDeliverables(svc.deliverables.join('\n'));
    setSvcImage(svc.imageUrl || '/src/assets/images/hero_studio_console_1797433311982.jpg');
    setSvcPricingMode(svc.pricingMode);
    setSvcPriceLabel(svc.priceLabel);
    setSvcOrder(svc.order);
    setShowSvcForm(true);
  };

  const saveService = async (publish: boolean) => {
    const cleanTitle = sanitizeText(svcTitle, 120);
    if (cleanTitle.length < 2) return;
    if (!isSafeMediaUrl(svcImage)) {
      setMsg('Service image URL must use https:// or a local / path.');
      return;
    }

    const id = svcEditId || generateSafeDocId('svc');
    const deliverables = svcDeliverables
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 12);

    try {
      await setDoc(doc(db, 'services', id), {
        title: cleanTitle,
        slug: toSlug(cleanTitle) || id,
        group: sanitizeText(svcGroup, 80) || 'Production',
        shortDescription: sanitizeText(svcShort, 320) || cleanTitle,
        description: sanitizeText(svcDesc, 2000) || cleanTitle,
        deliverables,
        imageUrl: sanitizeText(svcImage, FIELD_LIMITS.urlMax),
        pricingMode: svcPricingMode,
        priceLabel:
          svcPricingMode === 'quotation'
            ? 'By Quotation'
            : sanitizeText(svcPriceLabel, 80) || 'Contact for rate',
        order: Math.max(0, Math.min(500, Number(svcOrder) || 1)),
        isPublished: publish,
        updatedAt: serverTimestamp(),
      });
      await onReload();
      setShowSvcForm(false);
      setSvcEditId(null);
      setMsg(`Saved service "${cleanTitle}".`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `services/${id}`);
    }
  };

  const savePortfolio = async (publish: boolean) => {
    const cleanTitle = sanitizeText(portTitle, 140);
    if (cleanTitle.length < 2) return;
    if (!isSafeMediaUrl(portArtwork) || !isSafeMediaUrl(portAudio)) {
      setMsg('Artwork and preview audio URLs must use https:// or local / paths.');
      return;
    }

    const id = portEditId || generateSafeDocId('port');
    const existing = portEditId ? portfolio.find((p) => p.id === portEditId) : null;

    try {
      await setDoc(doc(db, 'portfolio', id), {
        title: cleanTitle,
        clientOrArtist: sanitizeText(portClient, 120) || 'Artist',
        category: sanitizeText(portCat, 80) || 'Production',
        credits: sanitizeText(portCredits, 300) || 'Produced by Kulzbeat',
        description: sanitizeText(portDesc, 1500) || cleanTitle,
        artworkUrl: sanitizeText(portArtwork, FIELD_LIMITS.urlMax),
        previewAudioUrl: sanitizeText(portAudio, FIELD_LIMITS.urlMax),
        releaseYear: sanitizeText(portYear, 16),
        isPublished: publish,
        createdAt: existing?.createdAt || serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await onReload();
      setShowPortForm(false);
      setPortEditId(null);
      setMsg(`Saved portfolio project "${cleanTitle}".`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `portfolio/${id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="fluent-card flex items-center gap-1.5 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => setSubTab('services')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
              subTab === 'services'
                ? 'fluent-btn-primary'
                : 'text-[#64748B] dark:text-slate-400 hover:text-[#1A1A1A] dark:hover:text-[#F5F5F5]'
            }`}
          >
            Services ({services.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('portfolio')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
              subTab === 'portfolio'
                ? 'fluent-btn-primary'
                : 'text-[#64748B] dark:text-slate-400 hover:text-[#1A1A1A] dark:hover:text-[#F5F5F5]'
            }`}
          >
            Portfolio ({portfolio.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            if (subTab === 'services') {
              setSvcEditId(null);
              setSvcTitle('');
              setSvcShort('');
              setSvcDesc('');
              setSvcDeliverables('');
              setShowSvcForm(true);
            } else {
              setPortEditId(null);
              setPortTitle('');
              setPortClient('');
              setPortCredits('');
              setPortDesc('');
              setPortAudio('');
              setShowPortForm(true);
            }
          }}
          className="fluent-btn-primary inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-xs"
        >
          <Plus className="w-4 h-4" />
          <span>{subTab === 'services' ? 'Add Service' : 'Add Portfolio Work'}</span>
        </button>
      </div>

      {msg && (
        <div className="rounded-xl border border-[#0078D4]/30 bg-[#0078D4]/10 px-4 py-3 text-xs font-medium text-[#0F6CBD] dark:text-[#50B0F0]">
          {msg}
        </div>
      )}

      {subTab === 'services' ? (
        <div className="space-y-4">
          {showSvcForm && (
            <div className="fluent-card rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-lg text-[#1A1A1A] dark:text-[#F5F5F5]">
                  {svcEditId ? 'Edit Service' : 'New Studio Service'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowSvcForm(false)}
                  className="p-2 rounded-lg text-[#64748B] dark:text-slate-400 hover:bg-slate-900/5 dark:hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <input
                  type="text"
                  placeholder="Service Title *"
                  value={svcTitle}
                  onChange={(e) => setSvcTitle(e.target.value)}
                  className="px-3 py-2 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                />
                <input
                  type="text"
                  placeholder="Group (e.g., Production)"
                  value={svcGroup}
                  onChange={(e) => setSvcGroup(e.target.value)}
                  className="px-3 py-2 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                />
                <input
                  type="number"
                  placeholder="Order"
                  value={svcOrder}
                  onChange={(e) => setSvcOrder(Number(e.target.value))}
                  className="px-3 py-2 rounded-xl text-sm font-mono bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                />
              </div>

              <input
                type="text"
                placeholder="Short Summary"
                value={svcShort}
                onChange={(e) => setSvcShort(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />

              <textarea
                rows={3}
                placeholder="Full Service Description"
                value={svcDesc}
                onChange={(e) => setSvcDesc(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <select
                  value={svcPricingMode}
                  onChange={(e) => setSvcPricingMode(e.target.value as 'quotation' | 'fixed')}
                  className="px-3 py-2 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                >
                  <option value="quotation">Quotation-Based Pricing</option>
                  <option value="fixed">Fixed / Starting Price</option>
                </select>
                <input
                  type="text"
                  disabled={svcPricingMode === 'quotation'}
                  placeholder="Price Label (if fixed)"
                  value={svcPricingMode === 'quotation' ? 'By Quotation' : svcPriceLabel}
                  onChange={(e) => setSvcPriceLabel(e.target.value)}
                  className="px-3 py-2 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none disabled:opacity-50"
                />
                <input
                  type="text"
                  placeholder="Image URL"
                  value={svcImage}
                  onChange={(e) => setSvcImage(e.target.value)}
                  className="px-3 py-2 rounded-xl text-xs font-mono bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                />
              </div>

              <textarea
                rows={3}
                placeholder="Deliverables (one per line)"
                value={svcDeliverables}
                onChange={(e) => setSvcDeliverables(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => void saveService(false)}
                  className="px-4 py-2 rounded-xl border border-slate-900/15 dark:border-white/15 bg-white dark:bg-[#252525] text-xs font-semibold text-[#1A1A1A] dark:text-[#F5F5F5] hover:border-[#0078D4] dark:hover:border-[#50B0F0] transition"
                >
                  Save Draft
                </button>
                <button
                  type="button"
                  onClick={() => void saveService(true)}
                  className="fluent-btn-primary inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-semibold"
                >
                  <Check className="w-4 h-4" />
                  <span>Publish Service</span>
                </button>
              </div>
            </div>
          )}

          <div className="fluent-card rounded-2xl divide-y divide-slate-900/10 dark:divide-white/10">
            {services.map((svc) => (
              <div
                key={svc.id}
                className="p-4 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-[#1A1A1A] dark:text-[#F5F5F5] truncate">
                    <span className="font-mono text-xs text-[#64748B] dark:text-slate-400 mr-2">#{svc.order}</span>
                    {svc.title}
                  </p>
                  <p className="text-xs text-[#64748B] dark:text-slate-400 truncate">
                    {svc.group} · {svc.pricingMode === 'fixed' ? svc.priceLabel : 'By Quotation'} ·{' '}
                    <span className={svc.isPublished ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-[#0078D4] dark:text-[#50B0F0] font-semibold'}>
                      {svc.isPublished ? 'Published' : 'Draft'}
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await updateDoc(doc(db, 'services', svc.id), {
                          isPublished: !svc.isPublished,
                          updatedAt: serverTimestamp(),
                        });
                        await onReload();
                      } catch (err) {
                        handleFirestoreError(err, OperationType.UPDATE, `services/${svc.id}`);
                      }
                    }}
                    className="p-2 rounded-lg border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] hover:border-[#0078D4] dark:hover:border-[#50B0F0] transition"
                    title={svc.isPublished ? 'Unpublish' : 'Publish'}
                  >
                    {svc.isPublished ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => openServiceEdit(svc)}
                    className="p-2 rounded-lg border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] hover:border-[#0078D4] dark:hover:border-[#50B0F0] transition"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {showPortForm && (
            <div className="fluent-card rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-lg text-[#1A1A1A] dark:text-[#F5F5F5]">
                  {portEditId ? 'Edit Portfolio Project' : 'Add Genuine Portfolio Project'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowPortForm(false)}
                  className="p-2 rounded-lg text-[#64748B] dark:text-slate-400 hover:bg-slate-900/5 dark:hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <input
                  type="text"
                  placeholder="Project Title *"
                  value={portTitle}
                  onChange={(e) => setPortTitle(e.target.value)}
                  className="px-3 py-2 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                />
                <input
                  type="text"
                  placeholder="Artist / Client Name *"
                  value={portClient}
                  onChange={(e) => setPortClient(e.target.value)}
                  className="px-3 py-2 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                />
                <input
                  type="text"
                  placeholder="Release Year"
                  value={portYear}
                  onChange={(e) => setPortYear(e.target.value)}
                  className="px-3 py-2 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  placeholder="Category (e.g., Album Production)"
                  value={portCat}
                  onChange={(e) => setPortCat(e.target.value)}
                  className="px-3 py-2 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                />
                <input
                  type="text"
                  placeholder="Production Credits *"
                  value={portCredits}
                  onChange={(e) => setPortCredits(e.target.value)}
                  className="px-3 py-2 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                />
              </div>
              <textarea
                rows={3}
                placeholder="Project Description"
                value={portDesc}
                onChange={(e) => setPortDesc(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  placeholder="Artwork URL"
                  value={portArtwork}
                  onChange={(e) => setPortArtwork(e.target.value)}
                  className="px-3 py-2 rounded-xl text-xs font-mono bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                />
                <input
                  type="text"
                  placeholder="Approved Audio Preview URL (Optional)"
                  value={portAudio}
                  onChange={(e) => setPortAudio(e.target.value)}
                  className="px-3 py-2 rounded-xl text-xs font-mono bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                />
              </div>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => void savePortfolio(false)}
                  className="px-4 py-2 rounded-xl border border-slate-900/15 dark:border-white/15 bg-white dark:bg-[#252525] text-xs font-semibold text-[#1A1A1A] dark:text-[#F5F5F5] hover:border-[#0078D4] dark:hover:border-[#50B0F0] transition"
                >
                  Save Draft
                </button>
                <button
                  type="button"
                  onClick={() => void savePortfolio(true)}
                  className="fluent-btn-primary px-5 py-2 rounded-xl text-xs font-semibold"
                >
                  Publish Project
                </button>
              </div>
            </div>
          )}

          <div className="fluent-card rounded-2xl divide-y divide-slate-900/10 dark:divide-white/10">
            {portfolio.length === 0 ? (
              <p className="p-8 text-center text-sm text-[#64748B] dark:text-slate-400">
                No portfolio projects added yet. Only genuine admin-submitted works will appear publicly.
              </p>
            ) : (
              portfolio.map((proj) => (
                <div key={proj.id} className="p-4 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-[#1A1A1A] dark:text-[#F5F5F5] truncate">{proj.title}</p>
                    <p className="text-xs text-[#64748B] dark:text-slate-400 truncate">
                      {proj.clientOrArtist} · {proj.category} ·{' '}
                      <span className={proj.isPublished ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-[#0078D4] dark:text-[#50B0F0] font-semibold'}>
                        {proj.isPublished ? 'Published' : 'Draft'}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await updateDoc(doc(db, 'portfolio', proj.id), {
                            isPublished: !proj.isPublished,
                            updatedAt: serverTimestamp(),
                          });
                          await onReload();
                        } catch (err) {
                          handleFirestoreError(err, OperationType.UPDATE, `portfolio/${proj.id}`);
                        }
                      }}
                      className="p-2 rounded-lg border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] hover:border-[#0078D4] dark:hover:border-[#50B0F0] transition"
                      title={proj.isPublished ? 'Unpublish' : 'Publish'}
                    >
                      {proj.isPublished ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPortEditId(proj.id);
                        setPortTitle(proj.title);
                        setPortClient(proj.clientOrArtist);
                        setPortCat(proj.category);
                        setPortCredits(proj.credits);
                        setPortDesc(proj.description);
                        setPortArtwork(proj.artworkUrl || '/src/assets/images/artwork_afrobeat_gold_1797433310814.jpg');
                        setPortAudio(proj.previewAudioUrl || '');
                        setPortYear(proj.releaseYear || '2026');
                        setShowPortForm(true);
                      }}
                      className="p-2 rounded-lg border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] hover:border-[#0078D4] dark:hover:border-[#50B0F0] transition"
                      title="Edit"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await deleteDoc(doc(db, 'portfolio', proj.id));
                          await onReload();
                        } catch (err) {
                          handleFirestoreError(err, OperationType.DELETE, `portfolio/${proj.id}`);
                        }
                      }}
                      className="p-2 rounded-lg border border-slate-900/10 dark:border-white/10 text-red-500 hover:bg-red-500/10"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
