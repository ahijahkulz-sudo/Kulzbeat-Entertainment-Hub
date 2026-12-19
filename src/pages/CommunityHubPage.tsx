import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  collection,
  getDocs,
  limit,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import {
  Bell,
  Briefcase,
  CheckCheck,
  Image as ImageIcon,
  Megaphone,
  MessageSquarePlus,
  Music,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Store,
  User,
  Users,
  X,
} from 'lucide-react';
import { CommunityPostCard } from '../components/CommunityPostCard';
import { useAuth } from '../contexts/AuthContext';
import { useCommunity } from '../contexts/CommunityContext';
import { useMarketplace } from '../contexts/MarketplaceContext';
import { db } from '../lib/firebase';
import { COMMUNITY_LIMITS, formatMoney, toMillisSafe } from '../lib/validation';
import type {
  CollaborationListing,
  CommunityMemberProfile,
  CommunityNotificationPrefs,
  CommunityPost,
} from '../types/kulzbeat';

type FeedSort = 'latest' | 'trending' | 'announcements' | 'saved' | 'following';

export const CommunityHubPage: React.FC = () => {
  const { categorySlug } = useParams<{ categorySlug?: string }>();
  const location = useLocation();
  const navigate = useNavigate();

  const { user, isEmailVerified, isApprovedProducer, isSuspended } = useAuth();
  const { products } = useMarketplace();
  const {
    categories,
    tags,
    communitySettings,
    myProfile,
    notificationPrefs,
    isModerator,
    follows,
    notifications,
    unreadNotificationsCount,
    uploadCommunityMedia,
    createPost,
    updateNotificationPrefs,
    markNotificationRead,
    markAllNotificationsRead,
  } = useCommunity();

  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [recentCollabs, setRecentCollabs] = useState<CollaborationListing[]>([]);
  const [spotlightMembers, setSpotlightMembers] = useState<CommunityMemberProfile[]>([]);
  const [loadingFeed, setLoadingFeed] = useState(true);

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTag, setSelectedTag] = useState('');
  const [feedSort, setFeedSort] = useState<FeedSort>('latest');
  const [visibleLimit, setVisibleLimit] = useState(12);

  // Composer Modal State
  const [composerOpen, setComposerOpen] = useState(false);
  const [postCategoryId, setPostCategoryId] = useState('');
  const [postTitle, setPostTitle] = useState('');
  const [postBody, setPostBody] = useState('');
  const [postTagsInput, setPostTagsInput] = useState('');
  const [postImageUrl, setPostImageUrl] = useState('');
  const [postAudioUrl, setPostAudioUrl] = useState('');
  const [postAudioTitle, setPostAudioTitle] = useState('');
  const [linkedProductId, setLinkedProductId] = useState('');
  const [postAsAnnouncement, setPostAsAnnouncement] = useState(false);
  const [postPinned, setPostPinned] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState<'image' | 'audio' | null>(null);
  const [submittingPost, setSubmittingPost] = useState(false);
  const [composerError, setComposerError] = useState<string | null>(null);
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);

  // Notifications & Prefs Panel
  const [notifDrawerOpen, setNotifDrawerOpen] = useState(
    location.pathname === '/community/notifications',
  );
  const [showPrefsInsideDrawer, setShowPrefsInsideDrawer] = useState(false);

  useEffect(() => {
    if (location.pathname === '/community/notifications') {
      setNotifDrawerOpen(true);
    }
  }, [location.pathname]);

  const activeCategory = useMemo(
    () => categories.find((c) => c.slug === categorySlug) || null,
    [categories, categorySlug],
  );

  useEffect(() => {
    if (!postCategoryId && categories.length > 0) {
      setPostCategoryId(activeCategory?.id || categories[0].id);
    } else if (activeCategory) {
      setPostCategoryId(activeCategory.id);
    }
  }, [activeCategory, categories, postCategoryId]);

  const loadFeedData = useCallback(async () => {
    setLoadingFeed(true);
    try {
      const [postSnap, collabSnap, memberSnap] = await Promise.all([
        getDocs(
          query(
            collection(db, 'communityPosts'),
            where('status', 'in', ['published', 'edited']),
            orderBy('createdAt', 'desc'),
            limit(80),
          ),
        ).catch(() =>
          getDocs(
            query(
              collection(db, 'communityPosts'),
              where('status', 'in', ['published', 'edited']),
              limit(80),
            ),
          ),
        ),
        getDocs(
          query(
            collection(db, 'collaborationListings'),
            where('status', '==', 'open'),
            limit(8),
          ),
        ).catch(() => null),
        getDocs(query(collection(db, 'communityMemberProfiles'), limit(8))).catch(() => null),
      ]);

      const loadedPosts = postSnap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CommunityPost, 'id'>),
        }))
        .sort((a, b) => toMillisSafe(b.createdAt) - toMillisSafe(a.createdAt));
      setPosts(loadedPosts);

      if (collabSnap) {
        setRecentCollabs(
          collabSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<CollaborationListing, 'id'>),
          })),
        );
      }

      if (memberSnap) {
        setSpotlightMembers(
          memberSnap.docs
            .map((d) => d.data() as CommunityMemberProfile)
            .filter((m) => m.communityStatus === 'active')
            .slice(0, 6),
        );
      }
    } finally {
      setLoadingFeed(false);
    }
  }, []);

  useEffect(() => {
    void loadFeedData();
  }, [loadFeedData]);

  const myPublishedProducts = useMemo(() => {
    if (!user || (!isApprovedProducer && !isModerator)) return [];
    return products.filter(
      (p) =>
        p.producerUid === user.uid &&
        p.status === 'approved' &&
        p.isPublished &&
        !p.isSample,
    );
  }, [isApprovedProducer, isModerator, products, user]);

  const savedIds = useMemo(
    () =>
      new Set(follows.filter((f) => f.followType === 'discussion_save').map((f) => f.targetId)),
    [follows],
  );
  const followedIds = useMemo(
    () =>
      new Set(follows.filter((f) => f.followType === 'discussion_follow').map((f) => f.targetId)),
    [follows],
  );

  const filteredPosts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = posts.filter((post) => {
      if (activeCategory && post.categoryId !== activeCategory.id && post.categorySlug !== activeCategory.slug) {
        return false;
      }
      if (selectedTag && !post.tags.includes(selectedTag.toLowerCase())) {
        return false;
      }
      if (feedSort === 'announcements' && !post.isAnnouncement) {
        return false;
      }
      if (feedSort === 'saved' && !savedIds.has(post.id)) {
        return false;
      }
      if (feedSort === 'following' && !followedIds.has(post.id)) {
        return false;
      }
      if (q) {
        const hay = `${post.title} ${post.body} ${post.authorDisplayName} ${post.authorUsername} ${post.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (feedSort === 'trending') {
      return [...list].sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        return (b.engagementScore || 0) - (a.engagementScore || 0);
      });
    }

    return [...list].sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      return toMillisSafe(b.createdAt) - toMillisSafe(a.createdAt);
    });
  }, [activeCategory, feedSort, followedIds, posts, savedIds, searchTerm, selectedTag]);

  const paginatedPosts = filteredPosts.slice(0, visibleLimit);
  const hasMore = filteredPosts.length > visibleLimit;

  const canCreateDiscussion =
    Boolean(user && isEmailVerified && !isSuspended) &&
    myProfile?.communityStatus !== 'restricted' &&
    myProfile?.communityStatus !== 'suspended' &&
    (!communitySettings.postingRestrictedToApproved || isApprovedProducer || isModerator);

  const handleUploadFile = async (file: File, kind: 'image' | 'audio') => {
    setComposerError(null);
    setUploadingMedia(kind);
    try {
      const url = await uploadCommunityMedia(file, kind);
      if (kind === 'image') {
        setPostImageUrl(url);
      } else {
        setPostAudioUrl(url);
        if (!postAudioTitle) {
          setPostAudioTitle(file.name.replace(/\.[^.]+$/, ''));
        }
      }
    } catch (err) {
      setComposerError(err instanceof Error ? err.message : 'File upload failed.');
    } finally {
      setUploadingMedia(null);
    }
  };

  const handlePublishPost = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingPost(true);
    setComposerError(null);
    try {
      const parsedTags = postTagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const createdId = await createPost({
        categoryId: postCategoryId || categories[0]?.id || '',
        title: postTitle,
        body: postBody,
        tags: parsedTags,
        imageUrl: postImageUrl || undefined,
        audioUrl: postAudioUrl || undefined,
        audioTitle: postAudioTitle || undefined,
        linkedProductId: linkedProductId || undefined,
        isPinned: isModerator ? postPinned : false,
        isAnnouncement: isModerator ? postAsAnnouncement : false,
      });
      setPostTitle('');
      setPostBody('');
      setPostTagsInput('');
      setPostImageUrl('');
      setPostAudioUrl('');
      setPostAudioTitle('');
      setLinkedProductId('');
      setPostPinned(false);
      setPostAsAnnouncement(false);
      setComposerOpen(false);
      setBannerNotice('Discussion published to Kulzbeat Community.');
      await loadFeedData();
      navigate(`/community/post/${encodeURIComponent(createdId)}`);
    } catch (err) {
      setComposerError(err instanceof Error ? err.message : 'Could not publish discussion.');
    } finally {
      setSubmittingPost(false);
    }
  };

  const handleTogglePref = async (
    key: keyof Omit<CommunityNotificationPrefs, 'userUid' | 'updatedAt'>,
  ) => {
    if (!notificationPrefs) return;
    await updateNotificationPrefs({
      replies: notificationPrefs.replies,
      comments: notificationPrefs.comments,
      mentions: notificationPrefs.mentions,
      reactions: notificationPrefs.reactions,
      followedDiscussions: notificationPrefs.followedDiscussions,
      collabResponses: notificationPrefs.collabResponses,
      announcements: notificationPrefs.announcements,
      [key]: !notificationPrefs[key],
    }).catch(() => null);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 sm:py-10 space-y-6">
      {/* Top Hero / Header */}
      <header className="fluent-card rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-widest text-[#0078D4] dark:text-[#50B0F0]">
            Kulzbeat Community · Music Creator Network
          </p>
          <h1 className="font-display font-bold text-2xl sm:text-4xl tracking-tight text-[#1A1A1A] dark:text-[#F5F5F5]">
            {activeCategory ? activeCategory.name : 'Creator Discussions & Sessions'}
          </h1>
          <p className="text-sm text-[#475569] dark:text-slate-300 leading-relaxed">
            {activeCategory
              ? activeCategory.description
              : 'Connect with producers, vocalists, songwriters, audio engineers, and instrumentalists across mixing critiques, genre rooms, and open collaborations.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            to="/community/collaborations"
            className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-900/10 dark:border-white/10 bg-[#F3F6FA] dark:bg-[#1C1C1C] hover:border-[#0078D4] dark:hover:border-[#50B0F0] text-xs font-semibold text-[#1A1A1A] dark:text-[#F5F5F5] inline-flex items-center gap-2 whitespace-nowrap transition-colors"
          >
            <Briefcase className="w-4 h-4 text-[#0078D4] dark:text-[#50B0F0]" />
            <span>Collaboration Hub</span>
          </Link>

          {user && isEmailVerified && (
            <>
              <button
                type="button"
                onClick={() => setNotifDrawerOpen((prev) => !prev)}
                className="relative min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-900/10 dark:border-white/10 bg-[#F3F6FA] dark:bg-[#1C1C1C] hover:border-[#0078D4] dark:hover:border-[#50B0F0] text-xs font-semibold text-[#1A1A1A] dark:text-[#F5F5F5] inline-flex items-center gap-2 whitespace-nowrap transition-colors"
              >
                <Bell className="w-4 h-4 text-[#0078D4] dark:text-[#50B0F0]" />
                <span>Alerts</span>
                {unreadNotificationsCount > 0 && (
                  <span className="ml-0.5 px-1.5 py-0.5 rounded-md bg-[#0078D4] text-white text-[10px] font-bold tabular-nums">
                    {unreadNotificationsCount}
                  </span>
                )}
              </button>

              {myProfile && (
                <Link
                  to={`/community/member/${encodeURIComponent(myProfile.username)}`}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-900/10 dark:border-white/10 bg-[#F3F6FA] dark:bg-[#1C1C1C] hover:border-[#0078D4] dark:hover:border-[#50B0F0] text-xs font-semibold text-[#1A1A1A] dark:text-[#F5F5F5] inline-flex items-center gap-2 whitespace-nowrap transition-colors"
                >
                  <User className="w-4 h-4 text-[#0078D4] dark:text-[#50B0F0]" />
                  <span>My Profile</span>
                </Link>
              )}

              {isModerator && (
                <Link
                  to="/community/moderate"
                  className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#0078D4]/35 dark:border-[#50B0F0]/35 bg-[#0078D4]/10 dark:bg-[#50B0F0]/10 text-[#0F6CBD] dark:text-[#50B0F0] text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Moderation</span>
                </Link>
              )}
            </>
          )}

          {canCreateDiscussion ? (
            <button
              type="button"
              onClick={() => setComposerOpen(true)}
              className="min-h-[44px] px-5 py-2.5 rounded-xl fluent-btn-primary text-white text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap"
            >
              <MessageSquarePlus className="w-4 h-4" />
              <span>New Discussion</span>
            </button>
          ) : !user ? (
            <Link
              to="/auth"
              className="min-h-[44px] px-5 py-2.5 rounded-xl fluent-btn-primary text-white text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap"
            >
              <span>Sign In to Join</span>
            </Link>
          ) : null}
        </div>
      </header>

      {/* Moderation / Verification Notices */}
      {user && !isEmailVerified && (
        <div className="rounded-xl border border-[#0078D4]/30 dark:border-[#50B0F0]/35 bg-[#0078D4]/10 dark:bg-[#50B0F0]/10 p-4 text-xs text-[#0F6CBD] dark:text-[#50B0F0] flex items-center justify-between gap-3">
          <span>Verify your email address to start discussions, react, upload audio feedback, or respond to collaboration briefs.</span>
          <Link to="/auth" className="font-bold underline shrink-0">
            Verify Account
          </Link>
        </div>
      )}
      {myProfile && myProfile.communityStatus !== 'active' && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-600 dark:text-red-400">
          Your community posting privileges are currently marked as <strong>{myProfile.communityStatus}</strong> by moderation.
        </div>
      )}
      {bannerNotice && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-700 dark:text-emerald-300 flex items-center justify-between">
          <span>{bannerNotice}</span>
          <button type="button" onClick={() => setBannerNotice(null)} className="text-xs underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Expandable Notifications & Notification Preferences Panel */}
      {notifDrawerOpen && user && isEmailVerified && (
        <section className="fluent-card rounded-2xl border-[#0078D4]/35 dark:border-[#50B0F0]/35 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-900/10 dark:border-white/10">
            <div className="flex items-center gap-2.5">
              <Bell className="w-5 h-5 text-[#0078D4] dark:text-[#50B0F0]" />
              <h2 className="font-display font-bold text-lg text-[#1A1A1A] dark:text-[#F5F5F5]">
                Community Notifications
              </h2>
              <span className="text-xs text-[#64748B] dark:text-slate-400 tabular-nums">
                ({unreadNotificationsCount} unread)
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void markAllNotificationsRead()}
                className="px-3 py-2 rounded-lg border border-slate-900/10 dark:border-white/10 text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[#0078D4] dark:hover:border-[#50B0F0] transition-colors"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Mark All Read</span>
              </button>
              <button
                type="button"
                onClick={() => setShowPrefsInsideDrawer((prev) => !prev)}
                className={`px-3 py-2 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                  showPrefsInsideDrawer
                    ? 'border-[#0078D4] bg-[#0078D4]/12 text-[#0078D4] dark:border-[#50B0F0] dark:bg-[#50B0F0]/15 dark:text-[#50B0F0]'
                    : 'border-slate-900/10 dark:border-white/10 hover:border-[#0078D4] dark:hover:border-[#50B0F0]'
                }`}
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Preferences</span>
              </button>
              <button
                type="button"
                onClick={() => setNotifDrawerOpen(false)}
                aria-label="Close notifications"
                className="p-2 rounded-lg text-[#64748B] dark:text-slate-400 hover:bg-slate-900/5 dark:hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {showPrefsInsideDrawer && notificationPrefs ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
              {(
                [
                  { key: 'replies', label: 'Comment Replies' },
                  { key: 'comments', label: 'Post Comments' },
                  { key: 'mentions', label: '@Mentions' },
                  { key: 'reactions', label: 'Post Reactions' },
                  { key: 'followedDiscussions', label: 'Followed Threads' },
                  { key: 'collabResponses', label: 'Collab Responses' },
                  { key: 'announcements', label: 'Announcements' },
                ] as const
              ).map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between gap-2 p-3 rounded-xl border border-slate-900/10 dark:border-white/10 bg-[#F3F6FA] dark:bg-[#1C1C1C] cursor-pointer text-xs font-medium text-[#1A1A1A] dark:text-[#F5F5F5]"
                >
                  <span>{item.label}</span>
                  <input
                    type="checkbox"
                    checked={notificationPrefs[item.key]}
                    onChange={() => void handleTogglePref(item.key)}
                    className="accent-[#0078D4] dark:accent-[#50B0F0] w-4 h-4"
                  />
                </label>
              ))}
            </div>
          ) : notifications.length === 0 ? (
            <p className="text-sm text-[#64748B] dark:text-slate-400 py-4 text-center">
              No community notifications yet. Follow discussions or reply to creators to stay updated.
            </p>
          ) : (
            <div className="divide-y divide-slate-900/10 dark:divide-white/10 max-h-80 overflow-y-auto">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`py-3 flex items-start justify-between gap-3 ${
                    n.isRead ? 'opacity-65' : ''
                  }`}
                >
                  <Link
                    to={n.link || '/community'}
                    onClick={() => void markNotificationRead(n.id)}
                    className="min-w-0 flex-1 hover:text-[#0078D4] dark:hover:text-[#50B0F0]"
                  >
                    <p className="text-xs font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">{n.title}</p>
                    <p className="text-xs text-[#475569] dark:text-slate-300 mt-0.5">{n.body}</p>
                  </Link>
                  {!n.isRead && (
                    <button
                      type="button"
                      onClick={() => void markNotificationRead(n.id)}
                      className="text-[11px] font-semibold text-[#0078D4] dark:text-[#50B0F0] shrink-0"
                    >
                      Mark Read
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Main Responsive Layout: Categories Left | Feed Center | Collab & Tags Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Category Rooms */}
        <aside className="lg:col-span-3 space-y-4">
          <div className="fluent-card rounded-2xl p-4 space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-400 px-2 pb-1">
              Community Rooms
            </h2>
            <nav className="space-y-1" aria-label="Community categories">
              <Link
                to="/community"
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                  !activeCategory
                    ? 'fluent-btn-primary text-white'
                    : 'text-[#475569] dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/5'
                }`}
              >
                <span>Community Home</span>
                <span className="tabular-nums opacity-80">{posts.length}</span>
              </Link>

              {categories
                .filter((c) => c.isActive)
                .map((cat) => {
                  const isActive = activeCategory?.id === cat.id || activeCategory?.slug === cat.slug;
                  const target =
                    cat.slug === 'collaboration-hub'
                      ? '/community/collaborations'
                      : `/community/c/${encodeURIComponent(cat.slug)}`;
                  return (
                    <Link
                      key={cat.id}
                      to={target}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-medium transition-colors ${
                        isActive
                          ? 'fluent-btn-primary text-white font-semibold'
                          : 'text-[#475569] dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/5'
                      }`}
                    >
                      <span className="truncate">{cat.name}</span>
                      <span className="tabular-nums opacity-75 text-[11px]">
                        {cat.postCount || posts.filter((p) => p.categoryId === cat.id).length}
                      </span>
                    </Link>
                  );
                })}
            </nav>
          </div>
        </aside>

        {/* Center: Search, Sort Tabs & Discussion Feed */}
        <section className="lg:col-span-6 space-y-5 min-w-0">
          {/* Search & Filter Toolbar */}
          <div className="fluent-card rounded-2xl p-4 space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#64748B] dark:text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search discussions, tags, members, gear..."
                aria-label="Search community discussions"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'latest', label: 'Latest' },
                    { id: 'trending', label: 'Trending' },
                    { id: 'announcements', label: 'Announcements' },
                    ...(user ? [{ id: 'saved', label: 'Saved' }, { id: 'following', label: 'Following' }] : []),
                  ] as { id: FeedSort; label: string }[]
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFeedSort(tab.id)}
                    className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      feedSort === tab.id
                        ? 'fluent-btn-primary text-white'
                        : 'text-[#475569] dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/5'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {selectedTag && (
                <button
                  type="button"
                  onClick={() => setSelectedTag('')}
                  className="text-xs font-semibold text-[#0078D4] dark:text-[#50B0F0] hover:underline inline-flex items-center gap-1"
                >
                  <SlidersHorizontal className="w-3 h-3" />
                  Clear #{selectedTag}
                </button>
              )}
            </div>
          </div>

          {/* Feed Stream */}
          {loadingFeed ? (
            <div className="fluent-card rounded-2xl p-10 text-center text-sm text-[#64748B] dark:text-slate-400">
              Loading creator discussions...
            </div>
          ) : paginatedPosts.length === 0 ? (
            <div className="fluent-card rounded-2xl p-10 text-center space-y-3">
              <Sparkles className="w-8 h-8 text-[#0078D4] dark:text-[#50B0F0] mx-auto" />
              <h3 className="font-display font-bold text-lg text-[#1A1A1A] dark:text-[#F5F5F5]">
                No discussions match this filter yet
              </h3>
              <p className="text-sm text-[#475569] dark:text-slate-400 max-w-md mx-auto">
                Start the first conversation in this room—share mix feedback questions, workflow tips, or studio experiences with the Kulzbeat community.
              </p>
              {canCreateDiscussion && (
                <button
                  type="button"
                  onClick={() => setComposerOpen(true)}
                  className="px-5 py-2.5 rounded-xl fluent-btn-primary text-white text-xs font-semibold inline-flex items-center gap-2"
                >
                  <MessageSquarePlus className="w-4 h-4" />
                  <span>Start a Discussion</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {paginatedPosts.map((post) => (
                <CommunityPostCard
                  key={post.id}
                  post={post}
                  compact
                  onTagClick={(tag) => setSelectedTag(tag)}
                />
              ))}

              {hasMore && (
                <button
                  type="button"
                  onClick={() => setVisibleLimit((prev) => prev + 12)}
                  className="w-full py-3 rounded-xl fluent-card hover:border-[#0078D4] dark:hover:border-[#50B0F0] text-xs font-bold text-[#1A1A1A] dark:text-[#F5F5F5] transition-colors"
                >
                  Load More Discussions ({filteredPosts.length - paginatedPosts.length} remaining)
                </button>
              )}
            </div>
          )}
        </section>

        {/* Right: Collaborations, Tags & Active Creators */}
        <aside className="lg:col-span-3 space-y-5">
          {/* Open Collaborations */}
          <div className="fluent-card rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                Collaboration Hub
              </h2>
              <Link
                to="/community/collaborations"
                className="text-xs font-semibold text-[#0078D4] dark:text-[#50B0F0] hover:underline"
              >
                View All
              </Link>
            </div>
            {recentCollabs.length === 0 ? (
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                Looking for a producer, vocalist, or engineer? Post an opportunity brief in Collaboration Hub.
              </p>
            ) : (
              <div className="space-y-3">
                {recentCollabs.slice(0, 4).map((c) => (
                  <Link
                    key={c.id}
                    to="/community/collaborations"
                    className="block p-3 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] hover:border-[#0078D4] dark:hover:border-[#50B0F0] border border-slate-900/5 dark:border-white/5 transition-colors"
                  >
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#0078D4] dark:text-[#50B0F0]">
                      Seeking {c.seekingRole} · {c.genre}
                    </p>
                    <p className="text-xs font-semibold text-[#1A1A1A] dark:text-[#F5F5F5] mt-0.5 line-clamp-2">
                      {c.title}
                    </p>
                    <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-1">
                      by {c.authorDisplayName} · {c.compensationType}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Popular Topic Tags */}
          <div className="fluent-card rounded-2xl p-5 space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
              Active Topics
            </h2>
            {tags.length === 0 ? (
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                Tags appear as members label discussions.
              </p>
            ) : (
              <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-xs">
                {tags.slice(0, 14).map((tag) => (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => setSelectedTag(tag.slug)}
                    className={`font-medium transition-colors ${
                      selectedTag === tag.slug
                        ? 'text-[#0078D4] dark:text-[#50B0F0] underline font-bold'
                        : 'text-[#475569] dark:text-slate-300 hover:text-[#0078D4] dark:hover:text-[#50B0F0]'
                    }`}
                  >
                    #{tag.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Creator Spotlights */}
          {spotlightMembers.length > 0 && (
            <div className="fluent-card rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#0078D4] dark:text-[#50B0F0]" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                  Creator Network
                </h2>
              </div>
              <div className="space-y-2.5">
                {spotlightMembers.map((m) => (
                  <Link
                    key={m.uid}
                    to={`/community/member/${encodeURIComponent(m.username)}`}
                    className="flex items-center justify-between gap-2.5 py-1.5 hover:text-[#0078D4] dark:hover:text-[#50B0F0]"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">{m.displayName}</p>
                      <p className="text-[11px] text-[#64748B] dark:text-slate-400 truncate">
                        @{m.username} · {m.designation}
                      </p>
                    </div>
                    <span className="text-[11px] text-[#64748B] dark:text-slate-400 tabular-nums shrink-0">
                      {m.postsCount} posts
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* New Discussion Modal Composer */}
      {composerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Create new community discussion"
        >
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto fluent-card rounded-3xl p-6 sm:p-7 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display font-bold text-xl text-[#1A1A1A] dark:text-[#F5F5F5]">
                  Start a Discussion
                </h2>
                <p className="text-xs text-[#64748B] dark:text-slate-400">
                  Use @username to mention creators. Posting cooldown: {communitySettings.postCooldownSeconds}s.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                aria-label="Close discussion composer"
                className="p-2 rounded-lg text-[#64748B] dark:text-slate-400 hover:bg-slate-900/5 dark:hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handlePublishPost} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400 mb-1.5">
                    Category Room
                  </label>
                  <select
                    value={postCategoryId}
                    onChange={(e) => setPostCategoryId(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                  >
                    {categories
                      .filter((c) => c.isActive)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400 mb-1.5">
                    Topic Tags (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={postTagsInput}
                    onChange={(e) => setPostTagsInput(e.target.value)}
                    placeholder="afrobeat, mix-feedback, eq"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400 mb-1.5">
                  Discussion Title
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={COMMUNITY_LIMITS.postTitleMax}
                  value={postTitle}
                  onChange={(e) => setPostTitle(e.target.value)}
                  placeholder="How are you balancing log drums with sub bass in Afrobeat mixes?"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400 mb-1.5">
                  Message
                </label>
                <textarea
                  rows={5}
                  required
                  minLength={5}
                  maxLength={COMMUNITY_LIMITS.postBodyMax}
                  value={postBody}
                  onChange={(e) => setPostBody(e.target.value)}
                  placeholder="Share your technique, question, reference chain, or feedback request..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                />
              </div>

              {/* Media Upload Controls (Enforced by communitySettings) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {communitySettings.allowImageUploads && (
                  <label className="p-3 rounded-xl border border-dashed border-slate-900/20 dark:border-white/20 bg-[#F3F6FA] dark:bg-[#1C1C1C] hover:border-[#0078D4] dark:hover:border-[#50B0F0] cursor-pointer flex items-center gap-2.5 text-xs transition-colors">
                    <ImageIcon className="w-4 h-4 text-[#0078D4] dark:text-[#50B0F0] shrink-0" />
                    <span className="truncate">
                      {uploadingMedia === 'image'
                        ? 'Uploading image...'
                        : postImageUrl
                          ? 'Image attached (click to replace)'
                          : `Attach Image (JPG/PNG/WEBP <= ${communitySettings.maxImageSizeMb}MB)`}
                    </span>
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleUploadFile(f, 'image');
                      }}
                    />
                  </label>
                )}

                {communitySettings.allowAudioUploads && (
                  <label className="p-3 rounded-xl border border-dashed border-slate-900/20 dark:border-white/20 bg-[#F3F6FA] dark:bg-[#1C1C1C] hover:border-[#0078D4] dark:hover:border-[#50B0F0] cursor-pointer flex items-center gap-2.5 text-xs transition-colors">
                    <Music className="w-4 h-4 text-[#0078D4] dark:text-[#50B0F0] shrink-0" />
                    <span className="truncate">
                      {uploadingMedia === 'audio'
                        ? 'Uploading audio...'
                        : postAudioUrl
                          ? 'Audio preview attached'
                          : `Attach Audio Preview (MP3/WAV <= ${communitySettings.maxAudioSizeMb}MB)`}
                    </span>
                    <input
                      type="file"
                      accept=".mp3,.wav"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleUploadFile(f, 'audio');
                      }}
                    />
                  </label>
                )}
              </div>

              {postAudioUrl && (
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400 mb-1">
                    Audio Preview Label
                  </label>
                  <input
                    type="text"
                    maxLength={140}
                    value={postAudioTitle}
                    onChange={(e) => setPostAudioTitle(e.target.value)}
                    placeholder="e.g., Verse 2 Rough Mix Preview"
                    className="w-full px-3.5 py-2 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                  />
                </div>
              )}

              {/* Approved Producer Track Market Embed (Promotional Gate) */}
              {(isApprovedProducer || isModerator) && myPublishedProducts.length > 0 && (
                <div className="p-4 rounded-xl border border-[#0078D4]/30 dark:border-[#50B0F0]/30 bg-[#0078D4]/8 dark:bg-[#50B0F0]/10 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#0078D4] dark:text-[#50B0F0]">
                    <Store className="w-4 h-4" />
                    <span>
                      Embed Approved Track Market Beat (Limit: {communitySettings.maxPromoPostsPerDay}/day)
                    </span>
                  </div>
                  <select
                    value={linkedProductId}
                    onChange={(e) => setLinkedProductId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-xs text-[#1A1A1A] dark:text-[#F5F5F5]"
                  >
                    <option value="">No beat linked (regular discussion)</option>
                    {myPublishedProducts.map((prod) => (
                      <option key={prod.id} value={prod.id}>
                        {prod.title} · {formatMoney(prod.basePriceCents, prod.currency)}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {isModerator && (
                <div className="flex flex-wrap items-center gap-5 pt-1 text-xs font-medium">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={postPinned}
                      onChange={(e) => setPostPinned(e.target.checked)}
                      className="accent-[#0078D4] dark:accent-[#50B0F0] w-4 h-4"
                    />
                    <span>Pin to top of community feed</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={postAsAnnouncement}
                      onChange={(e) => setPostAsAnnouncement(e.target.checked)}
                      className="accent-[#0078D4] dark:accent-[#50B0F0] w-4 h-4"
                    />
                    <span className="inline-flex items-center gap-1">
                      <Megaphone className="w-3.5 h-3.5 text-[#0078D4] dark:text-[#50B0F0]" />
                      Official Community Announcement
                    </span>
                  </label>
                </div>
              )}

              {composerError && (
                <p className="text-xs text-red-500 bg-red-500/10 rounded-lg p-3">{composerError}</p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setComposerOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-900/10 dark:border-white/10 text-xs font-semibold hover:border-[#0078D4] dark:hover:border-[#50B0F0]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingPost || uploadingMedia !== null}
                  className="px-5 py-2.5 rounded-xl fluent-btn-primary text-white text-xs font-semibold disabled:opacity-60"
                >
                  {submittingPost ? 'Publishing...' : 'Publish Discussion'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
