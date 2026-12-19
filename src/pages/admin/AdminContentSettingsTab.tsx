import React, { useEffect, useState } from 'react';
import { deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Check, Plus, Shield, Trash2 } from 'lucide-react';
import { useSiteData } from '../../contexts/SiteDataContext';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import { FIELD_LIMITS, isSafeMediaUrl, sanitizeText } from '../../lib/validation';
import type { AdminMember } from '../../types/kulzbeat';

interface Props {
  admins: AdminMember[];
  onReload: () => Promise<void>;
}

export const AdminContentSettingsTab: React.FC<Props> = ({ admins, onReload }) => {
  const { homepage, about, settings, refreshSiteData } = useSiteData();
  const [section, setSection] = useState<'homepage' | 'about' | 'settings' | 'access'>('homepage');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [homeForm, setHomeForm] = useState(homepage);
  const [aboutForm, setAboutForm] = useState(about);
  const [settingsForm, setSettingsForm] = useState(settings);

  useEffect(() => {
    setHomeForm(homepage);
  }, [homepage]);

  useEffect(() => {
    setAboutForm(about);
  }, [about]);

  useEffect(() => {
    setSettingsForm(settings);
  }, [settings]);

  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminRole, setNewAdminRole] = useState<'admin' | 'studio_manager'>('studio_manager');

  const saveHomepage = async () => {
    if (!isSafeMediaUrl(homeForm.heroImageUrl) || !isSafeMediaUrl(homeForm.soundLabImageUrl)) {
      setStatusMsg('Image URLs must use https:// or local / paths.');
      return;
    }
    setSaving(true);
    setStatusMsg(null);
    try {
      await setDoc(doc(db, 'siteContent', 'homepage'), {
        docType: 'homepage',
        heroTitle: sanitizeText(homeForm.heroTitle, 120),
        heroStatement: sanitizeText(homeForm.heroStatement, 180),
        heroSupportText: sanitizeText(homeForm.heroSupportText, 500),
        heroPrimaryCta: sanitizeText(homeForm.heroPrimaryCta, 60),
        heroSecondaryCta: sanitizeText(homeForm.heroSecondaryCta, 60),
        heroImageUrl: sanitizeText(homeForm.heroImageUrl, FIELD_LIMITS.urlMax),
        bookingBannerHeadline: sanitizeText(homeForm.bookingBannerHeadline, 160),
        bookingBannerCta: sanitizeText(homeForm.bookingBannerCta, 60),
        soundLabImageUrl: sanitizeText(homeForm.soundLabImageUrl, FIELD_LIMITS.urlMax),
        updatedAt: serverTimestamp(),
      });
      await refreshSiteData();
      setStatusMsg('Homepage content updated.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'siteContent/homepage');
    } finally {
      setSaving(false);
    }
  };

  const saveAbout = async () => {
    setSaving(true);
    setStatusMsg(null);
    try {
      await setDoc(doc(db, 'siteContent', 'about'), {
        docType: 'about',
        aboutHeadline: sanitizeText(aboutForm.aboutHeadline, 180),
        aboutIntro: sanitizeText(aboutForm.aboutIntro, 1200),
        aboutPhilosophy: sanitizeText(aboutForm.aboutPhilosophy, 1500),
        aboutMission: sanitizeText(aboutForm.aboutMission, 1200),
        aboutApproach: sanitizeText(aboutForm.aboutApproach, 1500),
        aboutCapabilities: sanitizeText(aboutForm.aboutCapabilities, 1500),
        aboutValues: sanitizeText(aboutForm.aboutValues, 1500),
        updatedAt: serverTimestamp(),
      });
      await refreshSiteData();
      setStatusMsg('About page content updated.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'siteContent/about');
    } finally {
      setSaving(false);
    }
  };

  const saveSettings = async () => {
    setSaving(true);
    setStatusMsg(null);
    try {
      await setDoc(doc(db, 'siteContent', 'settings'), {
        docType: 'settings',
        companyName: sanitizeText(settingsForm.companyName, 120),
        motto: sanitizeText(settingsForm.motto, 120),
        positioning: sanitizeText(settingsForm.positioning, 240),
        contactEmail: sanitizeText(settingsForm.contactEmail, FIELD_LIMITS.emailMax),
        contactPhone: sanitizeText(settingsForm.contactPhone, 60),
        drumTriggerUrl: sanitizeText(settingsForm.drumTriggerUrl || '', 300),
        instagramUrl: sanitizeText(settingsForm.instagramUrl, 300),
        youtubeUrl: sanitizeText(settingsForm.youtubeUrl, 300),
        spotifyUrl: sanitizeText(settingsForm.spotifyUrl, 300),
        xUrl: sanitizeText(settingsForm.xUrl, 300),
        footerDescription: sanitizeText(settingsForm.footerDescription, 400),
        copyrightText: sanitizeText(settingsForm.copyrightText, 180),
        updatedAt: serverTimestamp(),
      });
      await refreshSiteData();
      setStatusMsg('Company settings updated.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'siteContent/settings');
    } finally {
      setSaving(false);
    }
  };

  const addAdminMember = async (e: React.FormEvent) => {
    e.preventDefault();
    const uid = sanitizeText(newAdminUid, 128);
    if (!uid.match(/^[a-zA-Z0-9_-]+$/)) {
      setStatusMsg('Provide a valid Firebase User UID (alphanumeric, hyphens, underscores).');
      return;
    }
    try {
      await setDoc(doc(db, 'admins', uid), {
        uid,
        email: sanitizeText(newAdminEmail, 254),
        displayName: sanitizeText(newAdminName, 120) || 'Kulzbeat Staff',
        role: newAdminRole,
        createdAt: serverTimestamp(),
      });
      setNewAdminUid('');
      setNewAdminEmail('');
      setNewAdminName('');
      await onReload();
      setStatusMsg('Added authorized team member.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `admins/${uid}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'homepage', label: 'Homepage Content' },
          { id: 'about', label: 'About Content' },
          { id: 'settings', label: 'Company Settings' },
          { id: 'access', label: 'Users & Access' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setSection(tab.id as typeof section);
              setStatusMsg(null);
            }}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
              section === tab.id
                ? 'fluent-btn-primary'
                : 'fluent-card text-[#1A1A1A] dark:text-[#F5F5F5] hover:border-[#0078D4] dark:hover:border-[#50B0F0]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-[#0078D4]/30 bg-[#0078D4]/10 px-4 py-3 text-xs font-medium text-[#0F6CBD] dark:text-[#50B0F0]">
          {statusMsg}
        </div>
      )}

      {section === 'homepage' && (
        <div className="fluent-card rounded-2xl p-6 space-y-4">
          <h3 className="font-display font-bold text-lg text-[#1A1A1A] dark:text-[#F5F5F5]">Homepage Management</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1 text-[#1A1A1A] dark:text-[#F5F5F5]">Brand Kicker Title</label>
              <input
                type="text"
                value={homeForm.heroTitle}
                onChange={(e) => setHomeForm({ ...homeForm, heroTitle: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1 text-[#1A1A1A] dark:text-[#F5F5F5]">Hero Statement</label>
              <input
                type="text"
                value={homeForm.heroStatement}
                onChange={(e) => setHomeForm({ ...homeForm, heroStatement: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1 text-[#1A1A1A] dark:text-[#F5F5F5]">Introductory Text</label>
            <textarea
              rows={2}
              value={homeForm.heroSupportText}
              onChange={(e) => setHomeForm({ ...homeForm, heroSupportText: e.target.value })}
              className="w-full px-3 py-2 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1 text-[#1A1A1A] dark:text-[#F5F5F5]">Primary CTA Label</label>
              <input
                type="text"
                value={homeForm.heroPrimaryCta}
                onChange={(e) => setHomeForm({ ...homeForm, heroPrimaryCta: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1 text-[#1A1A1A] dark:text-[#F5F5F5]">Secondary CTA Label</label>
              <input
                type="text"
                value={homeForm.heroSecondaryCta}
                onChange={(e) => setHomeForm({ ...homeForm, heroSecondaryCta: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1 text-[#1A1A1A] dark:text-[#F5F5F5]">Hero Studio Image URL</label>
              <input
                type="text"
                value={homeForm.heroImageUrl}
                onChange={(e) => setHomeForm({ ...homeForm, heroImageUrl: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-xs font-mono bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1 text-[#1A1A1A] dark:text-[#F5F5F5]">Sound Lab Image URL</label>
              <input
                type="text"
                value={homeForm.soundLabImageUrl}
                onChange={(e) => setHomeForm({ ...homeForm, soundLabImageUrl: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-xs font-mono bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
            </div>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => void saveHomepage()}
            className="fluent-btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-semibold"
          >
            <Check className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Homepage'}</span>
          </button>
        </div>
      )}

      {section === 'about' && (
        <div className="fluent-card rounded-2xl p-6 space-y-4">
          <h3 className="font-display font-bold text-lg text-[#1A1A1A] dark:text-[#F5F5F5]">About Kulzbeat Content</h3>
          <input
            type="text"
            value={aboutForm.aboutHeadline}
            onChange={(e) => setAboutForm({ ...aboutForm, aboutHeadline: e.target.value })}
            placeholder="Headline"
            className="w-full px-3 py-2 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
          />
          {(
            [
              ['aboutIntro', 'Introduction'],
              ['aboutPhilosophy', 'Brand & Production Philosophy'],
              ['aboutMission', 'Mission'],
              ['aboutApproach', 'Creative Approach'],
              ['aboutCapabilities', 'Technical Capabilities'],
              ['aboutValues', 'Professional Values'],
            ] as const
          ).map(([key, label]) => (
            <div key={key}>
              <label className="block text-xs font-semibold mb-1 text-[#1A1A1A] dark:text-[#F5F5F5]">{label}</label>
              <textarea
                rows={2}
                value={aboutForm[key]}
                onChange={(e) => setAboutForm({ ...aboutForm, [key]: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
            </div>
          ))}
          <button
            type="button"
            disabled={saving}
            onClick={() => void saveAbout()}
            className="fluent-btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-semibold"
          >
            <Check className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save About Page'}</span>
          </button>
        </div>
      )}

      {section === 'settings' && (
        <div className="fluent-card rounded-2xl p-6 space-y-4">
          <h3 className="font-display font-bold text-lg text-[#1A1A1A] dark:text-[#F5F5F5]">Company Settings</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1 text-[#1A1A1A] dark:text-[#F5F5F5]">Company Name</label>
              <input
                type="text"
                value={settingsForm.companyName}
                onChange={(e) => setSettingsForm({ ...settingsForm, companyName: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1 text-[#1A1A1A] dark:text-[#F5F5F5]">Brand Motto</label>
              <input
                type="text"
                value={settingsForm.motto}
                onChange={(e) => setSettingsForm({ ...settingsForm, motto: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1 text-[#1A1A1A] dark:text-[#F5F5F5]">Contact Email</label>
              <input
                type="email"
                value={settingsForm.contactEmail}
                onChange={(e) => setSettingsForm({ ...settingsForm, contactEmail: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1 text-[#1A1A1A] dark:text-[#F5F5F5]">Phone Number</label>
              <input
                type="text"
                value={settingsForm.contactPhone}
                onChange={(e) => setSettingsForm({ ...settingsForm, contactPhone: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1 text-[#1A1A1A] dark:text-[#F5F5F5]">DrumTrigger App URL</label>
              <input
                type="url"
                placeholder="https://drumtrigger.example.com"
                value={settingsForm.drumTriggerUrl || ''}
                onChange={(e) => setSettingsForm({ ...settingsForm, drumTriggerUrl: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1 text-[#1A1A1A] dark:text-[#F5F5F5]">Instagram URL</label>
              <input
                type="url"
                value={settingsForm.instagramUrl}
                onChange={(e) => setSettingsForm({ ...settingsForm, instagramUrl: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1 text-[#1A1A1A] dark:text-[#F5F5F5]">YouTube URL</label>
              <input
                type="url"
                value={settingsForm.youtubeUrl}
                onChange={(e) => setSettingsForm({ ...settingsForm, youtubeUrl: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1 text-[#1A1A1A] dark:text-[#F5F5F5]">Spotify URL</label>
              <input
                type="url"
                value={settingsForm.spotifyUrl}
                onChange={(e) => setSettingsForm({ ...settingsForm, spotifyUrl: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1 text-[#1A1A1A] dark:text-[#F5F5F5]">Copyright Text</label>
              <input
                type="text"
                value={settingsForm.copyrightText}
                onChange={(e) => setSettingsForm({ ...settingsForm, copyrightText: e.target.value })}
                className="w-full px-3 py-2 rounded-xl text-sm bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
            </div>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => void saveSettings()}
            className="fluent-btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-semibold"
          >
            <Check className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Settings'}</span>
          </button>
        </div>
      )}

      {section === 'access' && (
        <div className="space-y-6">
          <div className="fluent-card rounded-2xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <Shield className="w-5 h-5 text-[#0078D4] dark:text-[#50B0F0] shrink-0 mt-0.5" />
              <div>
                <h3 className="font-display font-bold text-lg text-[#1A1A1A] dark:text-[#F5F5F5]">Role-Based Access Control</h3>
                <p className="text-xs text-[#64748B] dark:text-slate-400">
                  Roles supported in architecture: Super Administrator, Administrator, Studio Manager, Artist, and Client. Primary bootstrap administrator: <code>ahijahkulz@gmail.com</code>.
                </p>
              </div>
            </div>

            <form onSubmit={addAdminMember} className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2">
              <input
                type="text"
                required
                placeholder="Firebase User UID *"
                value={newAdminUid}
                onChange={(e) => setNewAdminUid(e.target.value)}
                className="px-3 py-2 rounded-xl text-xs font-mono bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
              <input
                type="email"
                required
                placeholder="Email *"
                value={newAdminEmail}
                onChange={(e) => setNewAdminEmail(e.target.value)}
                className="px-3 py-2 rounded-xl text-xs bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
              <input
                type="text"
                required
                placeholder="Display Name *"
                value={newAdminName}
                onChange={(e) => setNewAdminName(e.target.value)}
                className="px-3 py-2 rounded-xl text-xs bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
              <div className="flex gap-2">
                <select
                  value={newAdminRole}
                  onChange={(e) => setNewAdminRole(e.target.value as 'admin' | 'studio_manager')}
                  className="flex-1 px-2.5 py-2 rounded-xl text-xs bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                >
                  <option value="studio_manager">Studio Manager</option>
                  <option value="admin">Administrator</option>
                </select>
                <button
                  type="submit"
                  className="fluent-btn-primary px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </div>
            </form>

            <div className="divide-y divide-slate-900/10 dark:divide-white/10 pt-2">
              {admins.length === 0 ? (
                <p className="text-xs text-[#64748B] dark:text-slate-400 py-4">
                  No additional delegated admin records created yet. The verified owner account remains active.
                </p>
              ) : (
                admins.map((a) => (
                  <div key={a.uid} className="py-3 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold text-[#1A1A1A] dark:text-[#F5F5F5]">{a.displayName}</p>
                      <p className="text-[#64748B] dark:text-slate-400 font-mono">
                        {a.email} · {a.role} · {a.uid}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await deleteDoc(doc(db, 'admins', a.uid));
                          await onReload();
                        } catch (err) {
                          handleFirestoreError(err, OperationType.DELETE, `admins/${a.uid}`);
                        }
                      }}
                      className="p-2 text-red-500 hover:bg-red-500/10 rounded-lg"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
