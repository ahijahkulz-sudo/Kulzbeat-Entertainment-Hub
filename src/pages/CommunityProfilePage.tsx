import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  where,
} from 'firebase/firestore';
import {
  ArrowLeft,
  Edit3,
  ExternalLink,
  Flag,
  MapPin,
  Sparkles,
  Store,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { CommunityPostCard } from '../components/CommunityPostCard';
import { CommunityReportModal } from '../components/CommunityReportModal';
import { useAuth } from '../contexts/AuthContext';
import { useCommunity } from '../contexts/CommunityContext';
import { useMarketplace } from '../contexts/MarketplaceContext';
import { db } from '../lib/firebase';
import { COMMUNITY_LIMITS, formatMoney, toMillisSafe } from '../lib/validation';
import type {
  CommunityMemberProfile,
  CommunityPost,
  CreatorDesignation,
} from '../types/kulzbeat';

const DESIGNATIONS: CreatorDesignation[] = [
  'Producer',
  'Artist',
  'Producer & Artist',
  'Audio Engineer',
  'Songwriter',
  'Musician',
];

export const CommunityProfilePage: React.FC = () => {
  const { uidOrUsername = '' } = useParams<{ uidOrUsername: string }>();
  const { user, isAdmin, isEmailVerified } = useAuth();
  const { products } = useMarketplace();
  const {
    myProfile,
    isFollowingMember,
    toggleFollowOrSave,
    updateMyProfile,
    uploadCommunityMedia,
  } = useCommunity();

  const [profile, setProfile] = useState<CommunityMemberProfile | null>(null);
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [loading, setLoading] = useState(true);

  const [editOpen, setEditOpen] = useState(false);
  const [usernameInput, setUsernameInput] = useState('');
  const [displayNameInput, setDisplayNameInput] = useState('');
  const [designationInput, setDesignationInput] = useState<CreatorDesignation>('Artist');
  const [bioInput, setBioInput] = useState('');
  const [interestsInput, setInterestsInput] = useState('');
  const [locationInput, setLocationInput] = useState('');
  const [portfolioInput, setPortfolioInput] = useState('');
  const [avatarUrlInput, setAvatarUrlInput] = useState('');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);

  const loadMemberProfile = useCallback(async () => {
    if (!uidOrUsername) return;
    setLoading(true);
    try {
      const normalized = uidOrUsername.toLowerCase();
      let found: CommunityMemberProfile | null = null;

      if (myProfile && (myProfile.uid === uidOrUsername || myProfile.username === normalized)) {
        found = myProfile;
      } else {
        const byUsername = await getDocs(
          query(
            collection(db, 'communityMemberProfiles'),
            where('username', '==', normalized),
            limit(1),
          ),
        ).catch(() => null);

        if (byUsername && !byUsername.empty) {
          found = byUsername.docs[0].data() as CommunityMemberProfile;
        } else {
          const byUid = await getDoc(doc(db, 'communityMemberProfiles', uidOrUsername)).catch(
            () => null,
          );
          if (byUid && byUid.exists()) {
            found = byUid.data() as CommunityMemberProfile;
          }
        }
      }

      setProfile(found);

      if (found) {
        setUsernameInput(found.username);
        setDisplayNameInput(found.displayName);
        setDesignationInput(found.designation);
        setBioInput(found.bio);
        setInterestsInput(found.interests.join(', '));
        setLocationInput(found.location || '');
        setPortfolioInput(found.portfolioHighlight || '');
        setAvatarUrlInput(found.avatarUrl || '');

        const postSnap = await getDocs(
          query(
            collection(db, 'communityPosts'),
            where('authorUid', '==', found.uid),
            limit(40),
          ),
        ).catch(() => null);

        if (postSnap) {
          setPosts(
            postSnap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<CommunityPost, 'id'>) }))
              .filter((p) => p.status === 'published' || p.status === 'edited')
              .sort((a, b) => toMillisSafe(b.createdAt) - toMillisSafe(a.createdAt)),
          );
        }
      }
    } finally {
      setLoading(false);
    }
  }, [myProfile, uidOrUsername]);

  useEffect(() => {
    void loadMemberProfile();
  }, [loadMemberProfile]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setEditError(null);
    try {
      await updateMyProfile({
        username: usernameInput,
        displayName: displayNameInput,
        designation: designationInput,
        bio: bioInput,
        avatarUrl: avatarUrlInput,
        interests: interestsInput
          .split(',')
          .map((i) => i.trim())
          .filter(Boolean),
        location: locationInput,
        portfolioHighlight: portfolioInput,
      });
      setEditOpen(false);
      await loadMemberProfile();
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-16 text-center text-sm text-[#64748B] dark:text-slate-400">
        Loading creator profile...
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display font-bold text-2xl text-[#1A1A1A] dark:text-[#F5F5F5]">
          Creator Profile Not Found
        </h1>
        <p className="text-sm text-[#64748B] dark:text-slate-400">
          This member may not have activated a Kulzbeat Community profile yet.
        </p>
        <Link
          to="/community"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl fluent-btn-primary text-white text-xs font-semibold"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Community
        </Link>
      </div>
    );
  }

  const isOwner = Boolean(user && user.uid === profile.uid);
  const following = isFollowingMember(profile.uid);
  const producerBeats = profile.isApprovedProducer
    ? products
        .filter(
          (p) => p.producerUid === profile.uid && p.status === 'approved' && p.isPublished && !p.isSample,
        )
        .slice(0, 4)
    : [];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-8 py-8 space-y-6">
      <Link
        to="/community"
        className="inline-flex items-center gap-2 text-xs font-semibold text-[#475569] dark:text-slate-300 hover:text-[#0078D4] dark:hover:text-[#50B0F0]"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Community</span>
      </Link>

      {/* Public Non-PII Creator Card */}
      <section className="fluent-card rounded-3xl p-6 sm:p-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            {profile.avatarUrl ? (
              <img
                src={profile.avatarUrl}
                alt={profile.displayName}
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border border-slate-900/10 dark:border-white/15 shrink-0"
              />
            ) : (
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#0078D4]/12 dark:bg-[#50B0F0]/15 text-[#0078D4] dark:text-[#50B0F0] font-display font-bold text-2xl flex items-center justify-center border border-[#0078D4]/30 dark:border-[#50B0F0]/30 shrink-0">
                {profile.displayName.charAt(0).toUpperCase()}
              </div>
            )}

            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display font-bold text-2xl text-[#1A1A1A] dark:text-[#F5F5F5]">
                  {profile.displayName}
                </h1>
                <span className="text-xs text-[#64748B] dark:text-slate-400">
                  @{profile.username}
                </span>
              </div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#0078D4] dark:text-[#50B0F0]">
                {profile.designation}
                {profile.isApprovedProducer && ' · Verified Track Market Producer'}
              </p>
              {profile.location && (
                <p className="text-xs text-[#64748B] dark:text-slate-400 inline-flex items-center gap-1 pt-0.5">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{profile.location}</span>
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {profile.isApprovedProducer && profile.producerSlug && (
              <Link
                to={`/producers/${encodeURIComponent(profile.producerSlug)}`}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-[#0078D4]/35 dark:border-[#50B0F0]/35 bg-[#0078D4]/10 dark:bg-[#50B0F0]/10 text-[#0F6CBD] dark:text-[#50B0F0] text-xs font-semibold inline-flex items-center gap-2"
              >
                <Store className="w-4 h-4" />
                <span>Producer Storefront</span>
              </Link>
            )}

            {isOwner ? (
              <button
                type="button"
                onClick={() => setEditOpen(true)}
                className="min-h-[40px] px-4 py-2 rounded-xl fluent-btn-primary text-white text-xs font-semibold inline-flex items-center gap-2"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Public Profile</span>
              </button>
            ) : user && isEmailVerified ? (
              <>
                <button
                  type="button"
                  onClick={() =>
                    void toggleFollowOrSave({
                      followType: 'member_follow',
                      targetId: profile.uid,
                      targetTitle: profile.displayName,
                    })
                  }
                  className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors ${
                    following
                      ? 'border border-[#0078D4] dark:border-[#50B0F0] text-[#0078D4] dark:text-[#50B0F0] bg-[#0078D4]/10 dark:bg-[#50B0F0]/10'
                      : 'fluent-btn-primary text-white'
                  }`}
                >
                  {following ? (
                    <UserCheck className="w-3.5 h-3.5" />
                  ) : (
                    <UserPlus className="w-3.5 h-3.5" />
                  )}
                  <span>{following ? 'Following' : 'Follow Creator'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setReportOpen(true)}
                  aria-label="Report member profile"
                  className="p-2.5 rounded-xl border border-slate-900/10 dark:border-white/10 text-[#64748B] dark:text-slate-400 hover:text-red-500"
                >
                  <Flag className="w-4 h-4" />
                </button>
              </>
            ) : null}
          </div>
        </div>

        <p className="text-sm text-[#475569] dark:text-slate-300 leading-relaxed max-w-3xl">
          {profile.bio || 'No biography provided yet.'}
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-900/10 dark:border-white/10 text-xs">
          <div>
            <p className="font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-400 mb-1">
              Music Interests & Genres
            </p>
            <p className="text-[#1A1A1A] dark:text-slate-200">
              {profile.interests.length > 0 ? profile.interests.join(' · ') : 'Open across genres'}
            </p>
          </div>
          {profile.portfolioHighlight && (
            <div>
              <p className="font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-400 mb-1">
                Public Portfolio Highlight
              </p>
              <p className="text-[#1A1A1A] dark:text-slate-200 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#0078D4] dark:text-[#50B0F0] shrink-0" />
                <span>{profile.portfolioHighlight}</span>
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Storefront Beats Showcase for Approved Producers */}
      {producerBeats.length > 0 && (
        <section className="fluent-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display font-bold text-lg text-[#1A1A1A] dark:text-[#F5F5F5]">
              Track Market Releases
            </h2>
            {profile.producerSlug && (
              <Link
                to={`/producers/${encodeURIComponent(profile.producerSlug)}`}
                className="text-xs font-semibold text-[#0078D4] dark:text-[#50B0F0] inline-flex items-center gap-1 hover:underline"
              >
                <span>Open Storefront</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {producerBeats.map((beat) => (
              <Link
                key={beat.id}
                to={`/market/${encodeURIComponent(beat.id)}`}
                className="p-3.5 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] hover:border-[#0078D4] dark:hover:border-[#50B0F0] border border-slate-900/5 dark:border-white/5 flex items-center justify-between gap-3 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#1A1A1A] dark:text-[#F5F5F5] truncate">
                    {beat.title}
                  </p>
                  <p className="text-xs text-[#64748B] dark:text-slate-400">
                    {beat.genre} · {beat.bpm} BPM · {beat.musicalKey}
                  </p>
                </div>
                <span className="text-xs font-bold text-[#0078D4] dark:text-[#50B0F0] tabular-nums shrink-0">
                  {formatMoney(beat.basePriceCents, beat.currency)}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Community Contributions */}
      <section className="space-y-4">
        <h2 className="font-display font-bold text-xl text-[#1A1A1A] dark:text-[#F5F5F5]">
          Community Discussions ({posts.length})
        </h2>
        {posts.length === 0 ? (
          <div className="fluent-card rounded-2xl p-8 text-center text-sm text-[#64748B] dark:text-slate-400">
            No published community discussions yet.
          </div>
        ) : (
          posts.map((p) => <CommunityPostCard key={p.id} post={p} compact />)
        )}
      </section>

      {/* Owner Edit Public Profile Modal */}
      {editOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto fluent-card rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-xl text-[#1A1A1A] dark:text-[#F5F5F5]">
                Edit Public Creator Profile
              </h2>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="p-2 rounded-lg text-[#64748B] dark:text-slate-400 hover:bg-slate-900/5 dark:hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-3.5">
              <div className="flex items-center gap-3">
                <label className="px-3.5 py-2 rounded-xl border border-slate-900/15 dark:border-white/15 text-xs font-semibold cursor-pointer hover:border-[#0078D4] dark:hover:border-[#50B0F0] transition-colors">
                  {uploadingAvatar ? 'Uploading avatar...' : 'Upload Profile Image'}
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      setUploadingAvatar(true);
                      void uploadCommunityMedia(f, 'avatar')
                        .then((url) => setAvatarUrlInput(url))
                        .catch((err) =>
                          setEditError(err instanceof Error ? err.message : 'Upload failed.'),
                        )
                        .finally(() => setUploadingAvatar(false));
                    }}
                  />
                </label>
                {avatarUrlInput && (
                  <span className="text-xs text-emerald-600 dark:text-emerald-400">
                    Image ready
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400 mb-1">
                    Username Handle
                  </label>
                  <input
                    type="text"
                    required
                    value={usernameInput}
                    onChange={(e) => setUsernameInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400 mb-1">
                    Display Name
                  </label>
                  <input
                    type="text"
                    required
                    value={displayNameInput}
                    onChange={(e) => setDisplayNameInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400 mb-1">
                    Creator Designation
                  </label>
                  <select
                    value={designationInput}
                    onChange={(e) => setDesignationInput(e.target.value as CreatorDesignation)}
                    className="w-full px-3 py-2 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                  >
                    {DESIGNATIONS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                    {isAdmin && <option value="Administrator">Administrator</option>}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400 mb-1">
                    Location (Optional / Public)
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={locationInput}
                    onChange={(e) => setLocationInput(e.target.value)}
                    placeholder="City / Country (leave blank to hide)"
                    className="w-full px-3 py-2 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400 mb-1">
                  Biography
                </label>
                <textarea
                  rows={3}
                  maxLength={COMMUNITY_LIMITS.bioMax}
                  value={bioInput}
                  onChange={(e) => setBioInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400 mb-1">
                  Music Interests (comma-separated)
                </label>
                <input
                  type="text"
                  value={interestsInput}
                  onChange={(e) => setInterestsInput(e.target.value)}
                  placeholder="Afrobeat, Sound Design, Mixing, Vocals"
                  className="w-full px-3 py-2 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400 mb-1">
                  Public Portfolio Highlight
                </label>
                <input
                  type="text"
                  maxLength={400}
                  value={portfolioInput}
                  onChange={(e) => setPortfolioInput(e.target.value)}
                  placeholder="Credits, notable releases, or engineering focus"
                  className="w-full px-3 py-2 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                />
              </div>

              {editError && <p className="text-xs text-red-500">{editError}</p>}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setEditOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-900/10 dark:border-white/10 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="px-5 py-2 rounded-xl fluent-btn-primary text-white text-xs font-semibold"
                >
                  {savingProfile ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {reportOpen && (
        <CommunityReportModal
          targetType="profile"
          targetId={profile.uid}
          targetAuthorUid={profile.uid}
          targetLabel={`Member @${profile.username}`}
          onClose={() => setReportOpen(false)}
        />
      )}
    </div>
  );
};
