import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  CheckCircle2,
  FolderKanban,
  Megaphone,
  Pin,
  Plus,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useCommunity } from '../../contexts/CommunityContext';
import { db } from '../../lib/firebase';
import {
  generateSafeDocId,
  sanitizeText,
  toMillisSafe,
  toSlug,
} from '../../lib/validation';
import type {
  CommunityCategory,
  CommunityMemberProfile,
  CommunityModerator,
  CommunityPost,
  CommunityReport,
} from '../../types/kulzbeat';

type ModSection = 'reports' | 'posts' | 'categories' | 'members' | 'guardrails';

export const AdminCommunityTab: React.FC = () => {
  const { user, isAdmin } = useAuth();
  const {
    categories,
    communitySettings,
    isModerator,
    refreshCommunityState,
    seedCommunityCategories,
    createPost,
  } = useCommunity();

  const [section, setSection] = useState<ModSection>('reports');
  const [loading, setLoading] = useState(true);
  const [reports, setReports] = useState<CommunityReport[]>([]);
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [allCategories, setAllCategories] = useState<CommunityCategory[]>([]);
  const [members, setMembers] = useState<CommunityMemberProfile[]>([]);
  const [moderators, setModerators] = useState<CommunityModerator[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  // Category Form State
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catOrder, setCatOrder] = useState(11);
  const [editingCatId, setEditingCatId] = useState<string | null>(null);

  // Official Announcement Composer
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annCatId, setAnnCatId] = useState('');
  const [postingAnn, setPostingAnn] = useState(false);

  // Community Settings / Anti-Spam Form
  const [cooldownSec, setCooldownSec] = useState(communitySettings.postCooldownSeconds);
  const [maxPostsDay, setMaxPostsDay] = useState(communitySettings.maxPostsPerDay);
  const [maxPromoDay, setMaxPromoDay] = useState(communitySettings.maxPromoPostsPerDay);
  const [allowImages, setAllowImages] = useState(communitySettings.allowImageUploads);
  const [allowAudio, setAllowAudio] = useState(communitySettings.allowAudioUploads);
  const [maxImgMb, setMaxImgMb] = useState(communitySettings.maxImageSizeMb);
  const [maxAudMb, setMaxAudMb] = useState(communitySettings.maxAudioSizeMb);
  const [restrictApprovedOnly, setRestrictApprovedOnly] = useState(
    communitySettings.postingRestrictedToApproved,
  );
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setCooldownSec(communitySettings.postCooldownSeconds);
    setMaxPostsDay(communitySettings.maxPostsPerDay);
    setMaxPromoDay(communitySettings.maxPromoPostsPerDay);
    setAllowImages(communitySettings.allowImageUploads);
    setAllowAudio(communitySettings.allowAudioUploads);
    setMaxImgMb(communitySettings.maxImageSizeMb);
    setMaxAudMb(communitySettings.maxAudioSizeMb);
    setRestrictApprovedOnly(communitySettings.postingRestrictedToApproved);
  }, [communitySettings]);

  const loadModerationData = useCallback(async () => {
    if (!isModerator) return;
    setLoading(true);
    try {
      const [repSnap, postSnap, catSnap, memSnap, modSnap] = await Promise.all([
        getDocs(query(collection(db, 'communityReports'), limit(80))).catch(() => null),
        getDocs(query(collection(db, 'communityPosts'), limit(80))).catch(() => null),
        getDocs(query(collection(db, 'communityCategories'), limit(50))).catch(() => null),
        getDocs(query(collection(db, 'communityMemberProfiles'), limit(100))).catch(() => null),
        getDocs(query(collection(db, 'communityModerators'), limit(40))).catch(() => null),
      ]);

      if (repSnap) {
        setReports(
          repSnap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<CommunityReport, 'id'>) }))
            .sort((a, b) => toMillisSafe(b.createdAt) - toMillisSafe(a.createdAt)),
        );
      }
      if (postSnap) {
        setPosts(
          postSnap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<CommunityPost, 'id'>) }))
            .sort((a, b) => toMillisSafe(b.createdAt) - toMillisSafe(a.createdAt)),
        );
      }
      if (catSnap && !catSnap.empty) {
        setAllCategories(
          catSnap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<CommunityCategory, 'id'>) }))
            .sort((a, b) => a.order - b.order),
        );
      } else {
        setAllCategories(categories);
      }
      if (memSnap) {
        setMembers(memSnap.docs.map((d) => d.data() as CommunityMemberProfile));
      }
      if (modSnap) {
        setModerators(modSnap.docs.map((d) => d.data() as CommunityModerator));
      }
    } finally {
      setLoading(false);
    }
  }, [categories, isModerator]);

  useEffect(() => {
    void loadModerationData();
  }, [loadModerationData]);

  useEffect(() => {
    if (!annCatId && categories.length > 0) {
      setAnnCatId(categories[0].id);
    }
  }, [annCatId, categories]);

  const handleResolveReport = async (
    report: CommunityReport,
    nextStatus: 'reviewed' | 'removed_content' | 'dismissed',
  ) => {
    if (!user) return;
    if (nextStatus === 'removed_content') {
      if (report.targetType === 'post') {
        await updateDoc(doc(db, 'communityPosts', report.targetId), {
          status: 'removed',
          moderationReason: report.reason,
          updatedAt: serverTimestamp(),
        }).catch(() => null);
      } else if (report.targetType === 'comment') {
        await updateDoc(doc(db, 'communityComments', report.targetId), {
          status: 'removed',
          updatedAt: serverTimestamp(),
        }).catch(() => null);
      } else if (report.targetType === 'collaboration') {
        await deleteDoc(doc(db, 'collaborationListings', report.targetId)).catch(() => null);
      }
    }

    await updateDoc(doc(db, 'communityReports', report.id), {
      status: nextStatus,
      reviewedBy: user.uid,
      resolutionNotes:
        nextStatus === 'removed_content'
          ? `Content removed (${report.reason})`
          : nextStatus === 'dismissed'
            ? 'Dismissed after moderator review'
            : 'Reviewed by community moderation',
      updatedAt: serverTimestamp(),
    });
    setNotice(`Report marked ${nextStatus.replace('_', ' ')}.`);
    await loadModerationData();
  };

  const handleUpdateMemberStatus = async (
    uid: string,
    communityStatus: 'active' | 'restricted' | 'suspended',
  ) => {
    await updateDoc(doc(db, 'communityMemberProfiles', uid), {
      communityStatus,
      updatedAt: serverTimestamp(),
    });
    setNotice(`Member status updated to ${communityStatus}.`);
    await loadModerationData();
  };

  const handleToggleModeratorRole = async (member: CommunityMemberProfile, assign: boolean) => {
    if (!isAdmin || !user) return;
    if (assign) {
      await setDoc(doc(db, 'communityModerators', member.uid), {
        uid: member.uid,
        displayName: member.displayName,
        role: 'moderator',
        assignedBy: user.uid,
        createdAt: serverTimestamp(),
      });
      setNotice(`Assigned ${member.displayName} as Community Moderator.`);
    } else {
      await deleteDoc(doc(db, 'communityModerators', member.uid));
      setNotice(`Removed moderator role from ${member.displayName}.`);
    }
    await loadModerationData();
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const cleanName = sanitizeText(catName, 80);
    const cleanSlug = toSlug(cleanName);
    if (!cleanName || !cleanSlug) return;

    const targetId = editingCatId || `ccat-${cleanSlug}`;
    const existing = allCategories.find((c) => c.id === targetId);
    await setDoc(doc(db, 'communityCategories', targetId), {
      name: cleanName,
      slug: cleanSlug,
      description: sanitizeText(catDesc, 300),
      order: Number(catOrder) || 1,
      isActive: existing ? existing.isActive : true,
      postCount: existing?.postCount || 0,
      updatedAt: serverTimestamp(),
    });

    setCatName('');
    setCatDesc('');
    setEditingCatId(null);
    setNotice('Community category saved.');
    await Promise.all([loadModerationData(), refreshCommunityState()]);
  };

  const handleToggleCategoryActive = async (cat: CommunityCategory) => {
    if (!isAdmin) return;
    await updateDoc(doc(db, 'communityCategories', cat.id), {
      isActive: !cat.isActive,
      updatedAt: serverTimestamp(),
    });
    await Promise.all([loadModerationData(), refreshCommunityState()]);
  };

  const handlePostAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setPostingAnn(true);
    try {
      await createPost({
        categoryId: annCatId || categories[0]?.id || '',
        title: annTitle,
        body: annBody,
        tags: ['announcement', 'kulzbeat'],
        isPinned: true,
        isAnnouncement: true,
      });
      setAnnTitle('');
      setAnnBody('');
      setNotice('Official announcement published and pinned.');
      await loadModerationData();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to post announcement.');
    } finally {
      setPostingAnn(false);
    }
  };

  const handleSaveGuardrails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setSavingSettings(true);
    try {
      await setDoc(doc(db, 'siteContent', 'communitySettings'), {
        docType: 'communitySettings',
        postCooldownSeconds: Math.max(0, Math.min(3600, Number(cooldownSec) || 0)),
        maxPostsPerDay: Math.max(1, Math.min(500, Number(maxPostsDay) || 15)),
        maxPromoPostsPerDay: Math.max(0, Math.min(100, Number(maxPromoDay) || 2)),
        requireVerifiedEmail: true,
        allowImageUploads: allowImages,
        allowAudioUploads: allowAudio,
        maxImageSizeMb: Math.max(1, Math.min(50, Number(maxImgMb) || 5)),
        maxAudioSizeMb: Math.max(1, Math.min(100, Number(maxAudMb) || 15)),
        postingRestrictedToApproved: restrictApprovedOnly,
        updatedAt: serverTimestamp(),
      });
      setNotice('Community anti-spam and upload guardrails saved.');
      await refreshCommunityState();
    } finally {
      setSavingSettings(false);
    }
  };

  if (!isModerator) {
    return (
      <div className="fluent-card rounded-2xl border-red-500/30 p-6 text-sm text-red-500">
        Moderator or Administrator permission is required to manage Kulzbeat Community.
      </div>
    );
  }

  const openReportsCount = reports.filter((r) => r.status === 'open').length;

  return (
    <div className="space-y-6">
      {/* Sub-Navigation */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'reports', label: `Reports (${openReportsCount} open)`, icon: ShieldAlert },
            { id: 'posts', label: `Posts & Announcements (${posts.length})`, icon: Megaphone },
            { id: 'members', label: `Members & Mods (${members.length})`, icon: Users },
            ...(isAdmin
              ? [
                  { id: 'categories', label: 'Categories', icon: FolderKanban },
                  { id: 'guardrails', label: 'Anti-Spam & Uploads', icon: Settings },
                ]
              : []),
          ] as { id: ModSection; label: string; icon: React.ComponentType<{ className?: string }> }[]
        ).map((tab) => {
          const Icon = tab.icon;
          const active = section === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSection(tab.id)}
              className={`px-4 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap min-h-[40px] transition ${
                active
                  ? 'fluent-btn-primary'
                  : 'fluent-card text-[#1A1A1A] dark:text-[#F5F5F5] hover:border-[#0078D4] dark:hover:border-[#50B0F0]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300 flex justify-between">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {loading ? (
        <div className="p-8 text-center text-sm text-[#64748B] dark:text-slate-400">Loading moderation data...</div>
      ) : null}

      {/* Reports Queue */}
      {section === 'reports' && (
        <div className="fluent-card rounded-2xl p-6 space-y-4">
          <h2 className="font-display font-bold text-xl text-[#1A1A1A] dark:text-[#F5F5F5]">Community Abuse & Report Queue</h2>
          {reports.length === 0 ? (
            <p className="text-sm text-[#64748B] dark:text-slate-400">No reports submitted yet.</p>
          ) : (
            <div className="divide-y divide-slate-900/10 dark:divide-white/10">
              {reports.map((rep) => (
                <div
                  key={rep.id}
                  className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1 text-xs">
                    <p className="font-bold text-sm text-[#1A1A1A] dark:text-[#F5F5F5]">
                      [{rep.targetType.toUpperCase()}] {rep.reason}{' '}
                      <span className="text-[#0078D4] dark:text-[#50B0F0] uppercase">
                        · {rep.status.replace('_', ' ')}
                      </span>
                    </p>
                    <p className="text-[#475569] dark:text-slate-300">{rep.details}</p>
                    <p className="text-[#64748B] dark:text-slate-400">
                      Reported by {rep.reporterName} · Target ID: {rep.targetId}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {rep.targetType === 'post' && (
                      <Link
                        to={`/community/post/${encodeURIComponent(rep.targetId)}`}
                        className="px-3 py-1.5 rounded-lg border border-slate-900/15 dark:border-white/15 bg-white dark:bg-[#252525] text-xs font-semibold text-[#1A1A1A] dark:text-[#F5F5F5] hover:border-[#0078D4] dark:hover:border-[#50B0F0] transition"
                      >
                        Inspect Post
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleResolveReport(rep, 'removed_content')}
                      className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold hover:bg-red-700 transition"
                    >
                      Remove Target Content
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleUpdateMemberStatus(rep.targetAuthorUid, 'suspended')}
                      className="px-3 py-1.5 rounded-lg border border-red-500/40 text-red-500 text-xs font-semibold hover:bg-red-500/10 transition"
                    >
                      Suspend Author
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleResolveReport(rep, 'dismissed')}
                      className="px-3 py-1.5 rounded-lg border border-slate-900/15 dark:border-white/15 bg-white dark:bg-[#252525] text-xs font-semibold text-[#1A1A1A] dark:text-[#F5F5F5] hover:border-[#0078D4] dark:hover:border-[#50B0F0] transition"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Posts, Pinning & Official Announcements */}
      {section === 'posts' && (
        <div className="space-y-6">
          <form
            onSubmit={handlePostAnnouncement}
            className="fluent-card rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Megaphone className="w-5 h-5 text-[#0078D4] dark:text-[#50B0F0]" />
              <h2 className="font-display font-bold text-lg text-[#1A1A1A] dark:text-[#F5F5F5]">
                Publish Official Community Announcement
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                minLength={3}
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                placeholder="Announcement headline..."
                className="px-3.5 py-2.5 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
              <select
                value={annCatId}
                onChange={(e) => setAnnCatId(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <textarea
              rows={3}
              required
              minLength={5}
              value={annBody}
              onChange={(e) => setAnnBody(e.target.value)}
              placeholder="Write official Kulzbeat creator update or studio challenge details..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
            />
            <button
              type="submit"
              disabled={postingAnn}
              className="fluent-btn-primary px-5 py-2.5 rounded-xl text-xs font-semibold"
            >
              {postingAnn ? 'Publishing...' : 'Publish Pinned Announcement'}
            </button>
          </form>

          <div className="fluent-card rounded-2xl p-6 space-y-3">
            <h3 className="font-display font-bold text-lg text-[#1A1A1A] dark:text-[#F5F5F5]">Moderate Discussions</h3>
            {posts.length === 0 ? (
              <p className="text-sm text-[#64748B] dark:text-slate-400">No community posts published yet.</p>
            ) : (
              <div className="divide-y divide-slate-900/10 dark:divide-white/10">
                {posts.map((p) => (
                  <div
                    key={p.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <Link
                        to={`/community/post/${encodeURIComponent(p.id)}`}
                        className="text-sm font-bold text-[#1A1A1A] dark:text-[#F5F5F5] hover:text-[#0078D4] dark:hover:text-[#50B0F0] block truncate transition"
                      >
                        {p.title}
                      </Link>
                      <p className="text-xs text-[#64748B] dark:text-slate-400">
                        by @{p.authorUsername} · {p.categoryName} · status: {p.status}
                        {p.isPinned ? ' · PINNED' : ''}
                        {p.isAnnouncement ? ' · ANNOUNCEMENT' : ''}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          void updateDoc(doc(db, 'communityPosts', p.id), {
                            isPinned: !p.isPinned,
                            updatedAt: serverTimestamp(),
                          }).then(loadModerationData)
                        }
                        className="px-3 py-1.5 rounded-lg border border-slate-900/15 dark:border-white/15 bg-white dark:bg-[#252525] text-xs font-semibold text-[#1A1A1A] dark:text-[#F5F5F5] hover:border-[#0078D4] dark:hover:border-[#50B0F0] inline-flex items-center gap-1 transition"
                      >
                        <Pin className="w-3 h-3" />
                        <span>{p.isPinned ? 'Unpin' : 'Pin'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void updateDoc(doc(db, 'communityPosts', p.id), {
                            status: p.status === 'removed' ? 'published' : 'removed',
                            updatedAt: serverTimestamp(),
                          }).then(loadModerationData)
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                          p.status === 'removed'
                            ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                            : 'border border-red-500/30 text-red-500 hover:bg-red-500/10'
                        }`}
                      >
                        {p.status === 'removed' ? 'Restore' : 'Remove'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Members & Moderators */}
      {section === 'members' && (
        <div className="fluent-card rounded-2xl p-6 space-y-4">
          <h2 className="font-display font-bold text-xl text-[#1A1A1A] dark:text-[#F5F5F5]">Member Accounts & Moderators</h2>
          {members.length === 0 ? (
            <p className="text-sm text-[#64748B] dark:text-slate-400">No community member profiles created yet.</p>
          ) : (
            <div className="divide-y divide-slate-900/10 dark:divide-white/10">
              {members.map((m) => {
                const isAssignedMod = moderators.some((mod) => mod.uid === m.uid);
                return (
                  <div
                    key={m.uid}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <Link
                        to={`/community/member/${encodeURIComponent(m.username)}`}
                        className="text-sm font-bold text-[#1A1A1A] dark:text-[#F5F5F5] hover:text-[#0078D4] dark:hover:text-[#50B0F0] transition"
                      >
                        {m.displayName} (@{m.username})
                      </Link>
                      <p className="text-xs text-[#64748B] dark:text-slate-400">
                        {m.designation} · Status: <strong>{m.communityStatus}</strong>
                        {isAssignedMod && ' · Community Moderator'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={m.communityStatus}
                        onChange={(e) =>
                          void handleUpdateMemberStatus(
                            m.uid,
                            e.target.value as 'active' | 'restricted' | 'suspended',
                          )
                        }
                        aria-label={`Community status for ${m.displayName}`}
                        className="px-3 py-1.5 rounded-lg bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-xs font-semibold text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                      >
                        <option value="active">Active</option>
                        <option value="restricted">Restricted (Read-Only)</option>
                        <option value="suspended">Suspended</option>
                      </select>

                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => void handleToggleModeratorRole(m, !isAssignedMod)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition ${
                            isAssignedMod
                              ? 'border border-[#0078D4]/40 text-[#0078D4] dark:border-[#50B0F0]/40 dark:text-[#50B0F0] bg-[#0078D4]/10 dark:bg-[#50B0F0]/10'
                              : 'border border-slate-900/15 dark:border-white/15 bg-white dark:bg-[#252525] text-[#1A1A1A] dark:text-[#F5F5F5] hover:border-[#0078D4] dark:hover:border-[#50B0F0]'
                          }`}
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>{isAssignedMod ? 'Remove Mod' : 'Make Moderator'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Categories Admin Control */}
      {section === 'categories' && isAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={handleSaveCategory}
            className="fluent-card rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-lg text-[#1A1A1A] dark:text-[#F5F5F5]">
                {editingCatId ? 'Edit Discussion Category' : 'Create Discussion Category'}
              </h2>
              <button
                type="button"
                onClick={() => void seedCommunityCategories().then(loadModerationData)}
                className="text-xs font-semibold text-[#0078D4] dark:text-[#50B0F0] hover:underline"
              >
                Sync Default 10 Rooms
              </button>
            </div>
            <input
              type="text"
              required
              minLength={2}
              maxLength={80}
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="Category name (e.g., Sound Design)"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
            />
            <textarea
              rows={2}
              maxLength={300}
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
              placeholder="Short room description..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
            />
            <div className="flex items-center gap-3">
              <label className="text-xs font-semibold text-[#64748B] dark:text-slate-400">Display Order</label>
              <input
                type="number"
                min={0}
                max={500}
                value={catOrder}
                onChange={(e) => setCatOrder(Number(e.target.value))}
                className="w-24 px-3 py-2 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
            </div>
            <div className="flex gap-2">
              {editingCatId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingCatId(null);
                    setCatName('');
                    setCatDesc('');
                  }}
                  className="px-4 py-2 rounded-xl border border-slate-900/15 dark:border-white/15 bg-white dark:bg-[#252525] text-xs font-semibold text-[#1A1A1A] dark:text-[#F5F5F5]"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                className="fluent-btn-primary px-5 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>{editingCatId ? 'Update Category' : 'Add Category'}</span>
              </button>
            </div>
          </form>

          <div className="fluent-card rounded-2xl p-6 space-y-3">
            <h3 className="font-display font-bold text-lg text-[#1A1A1A] dark:text-[#F5F5F5]">Configured Rooms</h3>
            <div className="divide-y divide-slate-900/10 dark:divide-white/10">
              {allCategories.map((c) => (
                <div key={c.id} className="py-3 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-bold text-[#1A1A1A] dark:text-[#F5F5F5] truncate">
                      #{c.order} · {c.name} {!c.isActive && '(Inactive)'}
                    </p>
                    <p className="text-[#64748B] dark:text-slate-400 truncate">{c.description}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCatId(c.id);
                        setCatName(c.name);
                        setCatDesc(c.description);
                        setCatOrder(c.order);
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-900/10 dark:border-white/10 font-semibold text-[#1A1A1A] dark:text-[#F5F5F5] hover:border-[#0078D4] dark:hover:border-[#50B0F0] transition"
                    >
                      Rename
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggleCategoryActive(c)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-900/10 dark:border-white/10 font-semibold text-[#1A1A1A] dark:text-[#F5F5F5] hover:border-[#0078D4] dark:hover:border-[#50B0F0] transition"
                    >
                      {c.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Anti-Spam & Upload Guardrails */}
      {section === 'guardrails' && isAdmin && (
        <form
          onSubmit={handleSaveGuardrails}
          className="fluent-card rounded-2xl p-6 space-y-5"
        >
          <h2 className="font-display font-bold text-xl text-[#1A1A1A] dark:text-[#F5F5F5]">
            Posting Limits, Promo Guardrails & Upload Controls
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400 mb-1">
                Post Cooldown (seconds)
              </label>
              <input
                type="number"
                min={0}
                max={3600}
                value={cooldownSec}
                onChange={(e) => setCooldownSec(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400 mb-1">
                Max Posts Per Member / Day
              </label>
              <input
                type="number"
                min={1}
                max={500}
                value={maxPostsDay}
                onChange={(e) => setMaxPostsDay(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400 mb-1">
                Max Beat Promo Posts / Day
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={maxPromoDay}
                onChange={(e) => setMaxPromoDay(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400 mb-1">
                Max Community Image Size (MB)
              </label>
              <input
                type="number"
                min={1}
                max={50}
                value={maxImgMb}
                onChange={(e) => setMaxImgMb(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400 mb-1">
                Max Community Audio Size (MB)
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={maxAudMb}
                onChange={(e) => setMaxAudMb(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-2.5 text-xs font-medium text-[#1A1A1A] dark:text-[#F5F5F5]">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={allowImages}
                onChange={(e) => setAllowImages(e.target.checked)}
                className="accent-[#0078D4] dark:accent-[#50B0F0] w-4 h-4"
              />
              <span>Allow community image uploads (JPG, PNG, WEBP)</span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={allowAudio}
                onChange={(e) => setAllowAudio(e.target.checked)}
                className="accent-[#0078D4] dark:accent-[#50B0F0] w-4 h-4"
              />
              <span>Allow community audio preview uploads (MP3, WAV)</span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={restrictApprovedOnly}
                onChange={(e) => setRestrictApprovedOnly(e.target.checked)}
                className="accent-[#0078D4] dark:accent-[#50B0F0] w-4 h-4"
              />
              <span>Restrict new discussion creation to approved Track Market producers & moderators only</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={savingSettings}
            className="fluent-btn-primary px-5 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{savingSettings ? 'Saving...' : 'Save Community Guardrails'}</span>
          </button>
        </form>
      )}
    </div>
  );
};
