import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  DEFAULT_COMMUNITY_CATEGORIES,
  DEFAULT_COMMUNITY_NOTIFICATION_PREFS,
  DEFAULT_COMMUNITY_SETTINGS,
} from '../data/defaults';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  COMMUNITY_LIMITS,
  extractMentions,
  FIELD_LIMITS,
  generateSafeDocId,
  sanitizeText,
  toSlug,
  toUsernameSlug,
} from '../lib/validation';
import type {
  CommunityCategory,
  CommunityFollow,
  CommunityMemberProfile,
  CommunityNotification,
  CommunityNotificationPrefs,
  CommunityNotificationType,
  CommunityPost,
  CommunityReaction,
  CommunityReactionType,
  CommunitySettings,
  CommunityTag,
  CreatorDesignation,
} from '../types/kulzbeat';
import { useAuth } from './AuthContext';

interface CommunityContextValue {
  loading: boolean;
  categories: CommunityCategory[];
  tags: CommunityTag[];
  communitySettings: CommunitySettings;
  myProfile: CommunityMemberProfile | null;
  notificationPrefs: CommunityNotificationPrefs | null;
  isModerator: boolean;
  follows: CommunityFollow[];
  reactions: CommunityReaction[];
  notifications: CommunityNotification[];
  unreadNotificationsCount: number;
  refreshCommunityState: () => Promise<void>;
  ensureMemberProfile: () => Promise<CommunityMemberProfile | null>;
  uploadCommunityMedia: (file: File, kind: 'image' | 'audio' | 'avatar') => Promise<string>;
  createPost: (params: {
    categoryId: string;
    title: string;
    body: string;
    tags: string[];
    imageUrl?: string;
    audioUrl?: string;
    audioTitle?: string;
    linkedProductId?: string;
    isPinned?: boolean;
    isAnnouncement?: boolean;
  }) => Promise<string>;
  updatePost: (
    post: CommunityPost,
    updates: {
      categoryId: string;
      title: string;
      body: string;
      tags: string[];
      imageUrl?: string;
      audioUrl?: string;
      audioTitle?: string;
      linkedProductId?: string;
      linkedProductTitle?: string;
      linkedProducerSlug?: string;
      linkedProductPriceLabel?: string;
    },
  ) => Promise<void>;
  deletePost: (post: CommunityPost) => Promise<void>;
  addComment: (params: {
    post: CommunityPost;
    parentCommentId?: string;
    parentCommentAuthorUid?: string;
    body: string;
  }) => Promise<string>;
  deleteComment: (commentId: string, post: CommunityPost) => Promise<void>;
  toggleReaction: (params: {
    targetType: 'post' | 'comment';
    targetId: string;
    postId: string;
    reactionType: CommunityReactionType;
    currentCount: number;
    postEngagementScore?: number;
    targetAuthorUid?: string;
    targetTitle?: string;
  }) => Promise<void>;
  toggleFollowOrSave: (params: {
    followType: 'discussion_follow' | 'discussion_save' | 'member_follow';
    targetId: string;
    targetTitle: string;
    postRef?: CommunityPost;
  }) => Promise<void>;
  submitReport: (params: {
    targetType: 'post' | 'comment' | 'collaboration' | 'profile';
    targetId: string;
    targetAuthorUid: string;
    reason: string;
    details: string;
  }) => Promise<void>;
  updateMyProfile: (updates: {
    username: string;
    displayName: string;
    designation: CreatorDesignation;
    bio: string;
    avatarUrl?: string;
    interests: string[];
    location?: string;
    portfolioHighlight?: string;
  }) => Promise<void>;
  updateNotificationPrefs: (
    updates: Omit<CommunityNotificationPrefs, 'userUid' | 'updatedAt'>,
  ) => Promise<void>;
  sendNotification: (params: {
    recipientUid: string;
    type: CommunityNotificationType;
    title: string;
    body: string;
    link: string;
    targetId: string;
  }) => Promise<void>;
  markNotificationRead: (notificationId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  seedCommunityCategories: () => Promise<void>;
  isFollowingDiscussion: (postId: string) => boolean;
  isPostSaved: (postId: string) => boolean;
  isFollowingMember: (memberUid: string) => boolean;
  getMyReaction: (targetType: 'post' | 'comment', targetId: string) => CommunityReaction | undefined;
}

const CommunityContext = createContext<CommunityContextValue | undefined>(undefined);

export const CommunityProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    authReady,
    user,
    isAdmin,
    isApprovedProducer,
    isSuspended,
    userProfile,
    producerProfile,
  } = useAuth();

  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState<CommunityCategory[]>(DEFAULT_COMMUNITY_CATEGORIES);
  const [tags, setTags] = useState<CommunityTag[]>([]);
  const [communitySettings, setCommunitySettings] =
    useState<CommunitySettings>(DEFAULT_COMMUNITY_SETTINGS);
  const [myProfile, setMyProfile] = useState<CommunityMemberProfile | null>(null);
  const [notificationPrefs, setNotificationPrefs] = useState<CommunityNotificationPrefs | null>(
    null,
  );
  const [isModDocPresent, setIsModDocPresent] = useState(false);
  const [follows, setFollows] = useState<CommunityFollow[]>([]);
  const [reactions, setReactions] = useState<CommunityReaction[]>([]);
  const [notifications, setNotifications] = useState<CommunityNotification[]>([]);

  const isModerator = isAdmin || isModDocPresent;

  const ensureMemberProfile = useCallback(async (): Promise<CommunityMemberProfile | null> => {
    if (!user || !user.emailVerified || isSuspended) return null;
    const profileRef = doc(db, 'communityMemberProfiles', user.uid);
    const snap = await getDoc(profileRef);
    if (snap.exists()) {
      const existing = snap.data() as CommunityMemberProfile;
      if (isApprovedProducer && (!existing.isApprovedProducer || !existing.producerSlug)) {
        try {
          await updateDoc(profileRef, {
            isApprovedProducer: true,
            producerSlug: producerProfile?.slug || existing.producerSlug || '',
            avatarUrl: existing.avatarUrl || producerProfile?.avatarUrl || '',
            updatedAt: serverTimestamp(),
          });
          const refreshed = await getDoc(profileRef);
          const updated = refreshed.data() as CommunityMemberProfile;
          setMyProfile(updated);
          return updated;
        } catch {
          // Keep existing if sync update skipped
        }
      }
      setMyProfile(existing);
      return existing;
    }

    const baseName =
      producerProfile?.stageName ||
      userProfile?.displayName ||
      user.displayName ||
      'Kulzbeat Creator';
    const username = `${toUsernameSlug(baseName, user.uid)}-${user.uid.slice(0, 4).toLowerCase()}`;
    const designation: CreatorDesignation = isAdmin
      ? 'Administrator'
      : isApprovedProducer
        ? 'Producer'
        : userProfile?.requestedAccountType === 'producer'
          ? 'Producer'
          : 'Artist';

    const payload = {
      uid: user.uid,
      username,
      displayName: sanitizeText(baseName, FIELD_LIMITS.nameMax) || 'Kulzbeat Creator',
      designation,
      bio: sanitizeText(
        producerProfile?.bio || 'Creator inside the Kulzbeat Entertainment Hub community.',
        COMMUNITY_LIMITS.bioMax,
      ),
      avatarUrl: producerProfile?.avatarUrl || '',
      interests:
        producerProfile?.genres && producerProfile.genres.length > 0
          ? producerProfile.genres.slice(0, 8)
          : ['Music Production', 'Afrobeat'],
      location: '',
      producerSlug: isApprovedProducer && producerProfile?.slug ? producerProfile.slug : '',
      portfolioHighlight: '',
      isApprovedProducer: Boolean(isApprovedProducer),
      communityStatus: 'active' as const,
      postsCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(profileRef, payload);
      const createdSnap = await getDoc(profileRef);
      const created = createdSnap.exists()
        ? (createdSnap.data() as CommunityMemberProfile)
        : (payload as unknown as CommunityMemberProfile);
      setMyProfile(created);
      return created;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `communityMemberProfiles/${user.uid}`);
      return null;
    }
  }, [isAdmin, isApprovedProducer, isSuspended, producerProfile, user, userProfile]);

  const refreshCommunityState = useCallback(async () => {
    setLoading(true);
    try {
      const [catSnap, tagSnap, settingsSnap] = await Promise.all([
        getDocs(query(collection(db, 'communityCategories'), limit(40))).catch(() => null),
        getDocs(
          query(collection(db, 'communityTags'), orderBy('usageCount', 'desc'), limit(25)),
        ).catch(() => getDocs(query(collection(db, 'communityTags'), limit(25))).catch(() => null)),
        getDoc(doc(db, 'siteContent', 'communitySettings')).catch(() => null),
      ]);

      if (catSnap && !catSnap.empty) {
        const loadedCats = catSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CommunityCategory, 'id'>) }))
          .filter((c) => c.isActive || isModerator)
          .sort((a, b) => a.order - b.order);
        if (loadedCats.length > 0) {
          setCategories(loadedCats);
        } else {
          setCategories(DEFAULT_COMMUNITY_CATEGORIES);
        }
      } else {
        setCategories(DEFAULT_COMMUNITY_CATEGORIES);
      }

      if (tagSnap && !tagSnap.empty) {
        setTags(
          tagSnap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<CommunityTag, 'id'>) }))
            .sort((a, b) => b.usageCount - a.usageCount),
        );
      } else {
        setTags([]);
      }

      if (settingsSnap && settingsSnap.exists()) {
        setCommunitySettings({
          ...DEFAULT_COMMUNITY_SETTINGS,
          ...(settingsSnap.data() as Partial<CommunitySettings>),
          docType: 'communitySettings',
        });
      } else {
        setCommunitySettings(DEFAULT_COMMUNITY_SETTINGS);
      }

      if (user && user.emailVerified) {
        const [modSnap, prefsSnap, followSnap, reactSnap] = await Promise.all([
          getDoc(doc(db, 'communityModerators', user.uid)).catch(() => null),
          getDoc(doc(db, 'communityNotificationPrefs', user.uid)).catch(() => null),
          getDocs(
            query(
              collection(db, 'communityFollows'),
              where('userUid', '==', user.uid),
              limit(200),
            ),
          ).catch(() => null),
          getDocs(
            query(
              collection(db, 'communityReactions'),
              where('userUid', '==', user.uid),
              limit(250),
            ),
          ).catch(() => null),
        ]);

        setIsModDocPresent(Boolean(modSnap?.exists()));
        await ensureMemberProfile();

        if (prefsSnap && prefsSnap.exists()) {
          setNotificationPrefs(prefsSnap.data() as CommunityNotificationPrefs);
        } else {
          const defaultPrefs = {
            userUid: user.uid,
            ...DEFAULT_COMMUNITY_NOTIFICATION_PREFS,
            updatedAt: serverTimestamp(),
          };
          await setDoc(doc(db, 'communityNotificationPrefs', user.uid), defaultPrefs).catch(
            () => null,
          );
          setNotificationPrefs({
            userUid: user.uid,
            ...DEFAULT_COMMUNITY_NOTIFICATION_PREFS,
          });
        }

        if (followSnap) {
          setFollows(
            followSnap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<CommunityFollow, 'id'>),
            })),
          );
        }
        if (reactSnap) {
          setReactions(
            reactSnap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<CommunityReaction, 'id'>),
            })),
          );
        }
      } else {
        setIsModDocPresent(false);
        setMyProfile(null);
        setNotificationPrefs(null);
        setFollows([]);
        setReactions([]);
      }
    } finally {
      setLoading(false);
    }
  }, [ensureMemberProfile, isModerator, user]);

  useEffect(() => {
    if (authReady) {
      void refreshCommunityState();
    }
  }, [authReady, refreshCommunityState]);

  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) {
      setNotifications([]);
      return;
    }

    const q = query(
      collection(db, 'communityNotifications'),
      where('recipientUid', '==', user.uid),
      limit(60),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<CommunityNotification, 'id'>),
          }))
          .sort((a, b) => {
            const aMs =
              a.createdAt && typeof (a.createdAt as { toMillis?: () => number }).toMillis === 'function'
                ? (a.createdAt as { toMillis: () => number }).toMillis()
                : 0;
            const bMs =
              b.createdAt && typeof (b.createdAt as { toMillis?: () => number }).toMillis === 'function'
                ? (b.createdAt as { toMillis: () => number }).toMillis()
                : 0;
            return bMs - aMs;
          });
        setNotifications(list);
      },
      () => {
        setNotifications([]);
      },
    );
    return unsub;
  }, [authReady, user]);

  const sendNotification = useCallback(
    async (params: {
      recipientUid: string;
      type: CommunityNotificationType;
      title: string;
      body: string;
      link: string;
      targetId: string;
    }) => {
      if (!user || !user.emailVerified) return;
      if (!params.recipientUid || params.recipientUid === user.uid) return;
      if (myProfile?.communityStatus !== 'active') return;
      try {
        const actorName = sanitizeText(
          myProfile?.displayName || userProfile?.displayName || user.displayName || 'Creator',
          FIELD_LIMITS.nameMax,
        );
        const notifId = generateSafeDocId('cn');
        await setDoc(doc(db, 'communityNotifications', notifId), {
          recipientUid: params.recipientUid,
          actorUid: user.uid,
          actorName,
          type: params.type,
          title: sanitizeText(params.title, 160),
          body: sanitizeText(params.body, 500),
          link: sanitizeText(params.link, 200) || '/community',
          targetId: sanitizeText(params.targetId, 128),
          isRead: false,
          createdAt: serverTimestamp(),
        });
      } catch {
        // Notification dispatch failure never blocks primary write
      }
    },
    [myProfile, user, userProfile],
  );

  const uploadCommunityMedia = useCallback(
    async (file: File, kind: 'image' | 'audio' | 'avatar'): Promise<string> => {
      if (!user) throw new Error('Sign in required to upload media.');
      const token = await user.getIdToken();
      const formData = new FormData();
      formData.append('kind', kind);
      formData.append('file', file);

      const res = await fetch('/api/community/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const json = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !json.url) {
        throw new Error(json.error || 'Upload failed.');
      }
      return json.url;
    },
    [user],
  );

  const notifyMentions = useCallback(
    async (mentions: string[], link: string, targetId: string, contextTitle: string) => {
      if (!mentions.length || !user) return;
      const chunk = mentions.slice(0, 10);
      try {
        const snap = await getDocs(
          query(collection(db, 'communityMemberProfiles'), where('username', 'in', chunk), limit(10)),
        );
        await Promise.all(
          snap.docs.map((d) => {
            const member = d.data() as CommunityMemberProfile;
            if (member.uid === user.uid) return Promise.resolve();
            return sendNotification({
              recipientUid: member.uid,
              type: 'mention',
              title: `${myProfile?.displayName || 'A creator'} mentioned you`,
              body: `You were mentioned in "${sanitizeText(contextTitle, 80)}".`,
              link,
              targetId,
            });
          }),
        );
      } catch {
        // Ignore mention lookup errors
      }
    },
    [myProfile, sendNotification, user],
  );

  const upsertTags = useCallback(async (rawTags: string[]) => {
    const cleanTags = rawTags
      .map((t) => sanitizeText(t.replace(/^#/, ''), 40))
      .filter(Boolean)
      .slice(0, COMMUNITY_LIMITS.maxTags);
    await Promise.all(
      cleanTags.map(async (tagName) => {
        const slug = toSlug(tagName).slice(0, 48);
        if (!slug) return;
        try {
          const ref = doc(db, 'communityTags', slug);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            const prev = Number(snap.data().usageCount || 0);
            await updateDoc(ref, {
              usageCount: prev + 1,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(ref, {
              name: tagName,
              slug,
              usageCount: 1,
              updatedAt: serverTimestamp(),
            });
          }
        } catch {
          // Ignore tag indexing errors
        }
      }),
    );
  }, []);

  const createPost = useCallback(
    async (params: {
      categoryId: string;
      title: string;
      body: string;
      tags: string[];
      imageUrl?: string;
      audioUrl?: string;
      audioTitle?: string;
      linkedProductId?: string;
      isPinned?: boolean;
      isAnnouncement?: boolean;
    }): Promise<string> => {
      if (!user || !user.emailVerified) {
        throw new Error('Please sign in with a verified email to post.');
      }
      const profile = myProfile || (await ensureMemberProfile());
      if (!profile) throw new Error('Unable to initialize creator profile.');
      if (profile.communityStatus !== 'active') {
        throw new Error('Your community posting privileges are currently restricted.');
      }

      const category = categories.find((c) => c.id === params.categoryId) || categories[0];
      if (!category) throw new Error('Select a valid community category.');

      const token = await user.getIdToken();
      const valRes = await fetch('/api/community/validate-post', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          linkedProductId: params.linkedProductId || '',
        }),
      });
      const valJson = (await valRes.json()) as {
        ok?: boolean;
        error?: string;
        linkedProduct?: {
          id: string;
          title: string;
          producerSlug: string;
          priceLabel: string;
        };
      };
      if (!valRes.ok || !valJson.ok) {
        throw new Error(valJson.error || 'Post rejected by community guardrails.');
      }

      const cleanTitle = sanitizeText(params.title, COMMUNITY_LIMITS.postTitleMax);
      const cleanBody = sanitizeText(params.body, COMMUNITY_LIMITS.postBodyMax);
      if (cleanTitle.length < 3) throw new Error('Discussion title must be at least 3 characters.');
      if (cleanBody.length < 5) throw new Error('Discussion content must be at least 5 characters.');

      const cleanTags = Array.from(
        new Set(
          params.tags
            .map((t) => sanitizeText(t.replace(/^#/, ''), 40).toLowerCase())
            .filter(Boolean),
        ),
      ).slice(0, COMMUNITY_LIMITS.maxTags);
      const mentions = extractMentions(cleanBody, COMMUNITY_LIMITS.maxMentions);
      const postId = generateSafeDocId('cpost');

      await setDoc(doc(db, 'communityPosts', postId), {
        authorUid: user.uid,
        authorUsername: profile.username,
        authorDisplayName: profile.displayName,
        authorDesignation: profile.designation,
        authorAvatarUrl: profile.avatarUrl || '',
        categoryId: category.id,
        categorySlug: category.slug,
        categoryName: category.name,
        title: cleanTitle,
        body: cleanBody,
        tags: cleanTags,
        mentions,
        imageUrl: params.imageUrl || '',
        audioUrl: params.audioUrl || '',
        audioTitle: sanitizeText(params.audioTitle || '', 140),
        linkedProductId: valJson.linkedProduct?.id || '',
        linkedProductTitle: valJson.linkedProduct?.title || '',
        linkedProducerSlug: valJson.linkedProduct?.producerSlug || '',
        linkedProductPriceLabel: valJson.linkedProduct?.priceLabel || '',
        isPinned: isModerator ? Boolean(params.isPinned) : false,
        isAnnouncement: isModerator ? Boolean(params.isAnnouncement) : false,
        status: 'published',
        moderationReason: '',
        likesCount: 0,
        commentsCount: 0,
        savesCount: 0,
        engagementScore: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // Best-effort counter updates + mentions + tags
      await Promise.all([
        updateDoc(doc(db, 'communityMemberProfiles', user.uid), {
          postsCount: (profile.postsCount || 0) + 1,
          updatedAt: serverTimestamp(),
        }).catch(() => null),
        (async () => {
          const catRef = doc(db, 'communityCategories', category.id);
          const catSnap = await getDoc(catRef).catch(() => null);
          if (catSnap && catSnap.exists()) {
            await updateDoc(catRef, {
              postCount: Number(catSnap.data().postCount || 0) + 1,
              updatedAt: serverTimestamp(),
            }).catch(() => null);
          }
        })(),
        upsertTags(cleanTags),
        notifyMentions(mentions, `/community/post/${postId}`, postId, cleanTitle),
      ]);

      if (isModerator && params.isAnnouncement) {
        const membersSnap = await getDocs(
          query(collection(db, 'communityMemberProfiles'), limit(35)),
        ).catch(() => null);
        if (membersSnap) {
          await Promise.all(
            membersSnap.docs.map((d) => {
              const target = d.data() as CommunityMemberProfile;
              if (target.uid === user.uid) return Promise.resolve();
              return sendNotification({
                recipientUid: target.uid,
                type: 'announcement',
                title: `Official Announcement: ${cleanTitle}`,
                body: cleanBody.slice(0, 140),
                link: `/community/post/${postId}`,
                targetId: postId,
              });
            }),
          );
        }
      }

      setMyProfile((prev) => (prev ? { ...prev, postsCount: (prev.postsCount || 0) + 1 } : prev));
      return postId;
    },
    [
      categories,
      ensureMemberProfile,
      isModerator,
      myProfile,
      notifyMentions,
      sendNotification,
      upsertTags,
      user,
    ],
  );

  const updatePost = useCallback(
    async (
      post: CommunityPost,
      updates: {
        categoryId: string;
        title: string;
        body: string;
        tags: string[];
        imageUrl?: string;
        audioUrl?: string;
        audioTitle?: string;
        linkedProductId?: string;
        linkedProductTitle?: string;
        linkedProducerSlug?: string;
        linkedProductPriceLabel?: string;
      },
    ) => {
      if (!user) throw new Error('Sign in required.');
      const cat = categories.find((c) => c.id === updates.categoryId) || categories[0];
      const cleanTitle = sanitizeText(updates.title, COMMUNITY_LIMITS.postTitleMax);
      const cleanBody = sanitizeText(updates.body, COMMUNITY_LIMITS.postBodyMax);
      const cleanTags = Array.from(
        new Set(
          updates.tags
            .map((t) => sanitizeText(t.replace(/^#/, ''), 40).toLowerCase())
            .filter(Boolean),
        ),
      ).slice(0, COMMUNITY_LIMITS.maxTags);
      const mentions = extractMentions(cleanBody, COMMUNITY_LIMITS.maxMentions);

      await updateDoc(doc(db, 'communityPosts', post.id), {
        categoryId: cat?.id || post.categoryId,
        categorySlug: cat?.slug || post.categorySlug,
        categoryName: cat?.name || post.categoryName,
        title: cleanTitle,
        body: cleanBody,
        tags: cleanTags,
        mentions,
        imageUrl: updates.imageUrl ?? (post.imageUrl || ''),
        audioUrl: updates.audioUrl ?? (post.audioUrl || ''),
        audioTitle: sanitizeText(updates.audioTitle ?? (post.audioTitle || ''), 140),
        linkedProductId: updates.linkedProductId ?? (post.linkedProductId || ''),
        linkedProductTitle: updates.linkedProductTitle ?? (post.linkedProductTitle || ''),
        linkedProducerSlug: updates.linkedProducerSlug ?? (post.linkedProducerSlug || ''),
        linkedProductPriceLabel:
          updates.linkedProductPriceLabel ?? (post.linkedProductPriceLabel || ''),
        status: 'edited',
        updatedAt: serverTimestamp(),
      });
    },
    [categories, user],
  );

  const deletePost = useCallback(
    async (post: CommunityPost) => {
      if (!user) throw new Error('Sign in required.');
      await deleteDoc(doc(db, 'communityPosts', post.id));
      if (post.authorUid === user.uid && myProfile && myProfile.postsCount > 0) {
        await updateDoc(doc(db, 'communityMemberProfiles', user.uid), {
          postsCount: myProfile.postsCount - 1,
          updatedAt: serverTimestamp(),
        }).catch(() => null);
        setMyProfile((prev) =>
          prev && prev.postsCount > 0 ? { ...prev, postsCount: prev.postsCount - 1 } : prev,
        );
      }
      const catRef = doc(db, 'communityCategories', post.categoryId);
      const catSnap = await getDoc(catRef).catch(() => null);
      if (catSnap && catSnap.exists() && Number(catSnap.data().postCount || 0) > 0) {
        await updateDoc(catRef, {
          postCount: Number(catSnap.data().postCount) - 1,
          updatedAt: serverTimestamp(),
        }).catch(() => null);
      }
    },
    [myProfile, user],
  );

  const addComment = useCallback(
    async (params: {
      post: CommunityPost;
      parentCommentId?: string;
      parentCommentAuthorUid?: string;
      body: string;
    }): Promise<string> => {
      if (!user || !user.emailVerified) {
        throw new Error('Please sign in with a verified email to comment.');
      }
      const profile = myProfile || (await ensureMemberProfile());
      if (!profile || profile.communityStatus !== 'active') {
        throw new Error('Your community account cannot post comments right now.');
      }
      const cleanBody = sanitizeText(params.body, COMMUNITY_LIMITS.commentBodyMax);
      if (!cleanBody) throw new Error('Comment cannot be empty.');
      const mentions = extractMentions(cleanBody, COMMUNITY_LIMITS.maxMentions);
      const commentId = generateSafeDocId('ccom');

      await setDoc(doc(db, 'communityComments', commentId), {
        postId: params.post.id,
        parentCommentId: params.parentCommentId || '',
        authorUid: user.uid,
        authorUsername: profile.username,
        authorDisplayName: profile.displayName,
        authorDesignation: profile.designation,
        authorAvatarUrl: profile.avatarUrl || '',
        body: cleanBody,
        mentions,
        status: 'published',
        likesCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await updateDoc(doc(db, 'communityPosts', params.post.id), {
        commentsCount: (params.post.commentsCount || 0) + 1,
        engagementScore: (params.post.engagementScore || 0) + 2,
        updatedAt: serverTimestamp(),
      }).catch(() => null);

      const postLink = `/community/post/${params.post.id}`;
      await Promise.all([
        params.post.authorUid !== user.uid
          ? sendNotification({
              recipientUid: params.post.authorUid,
              type: 'comment',
              title: `${profile.displayName} commented on your discussion`,
              body: `"${cleanBody.slice(0, 120)}"`,
              link: postLink,
              targetId: params.post.id,
            })
          : Promise.resolve(),
        params.parentCommentId &&
        params.parentCommentAuthorUid &&
        params.parentCommentAuthorUid !== user.uid &&
        params.parentCommentAuthorUid !== params.post.authorUid
          ? sendNotification({
              recipientUid: params.parentCommentAuthorUid,
              type: 'reply',
              title: `${profile.displayName} replied to your comment`,
              body: `"${cleanBody.slice(0, 120)}"`,
              link: postLink,
              targetId: params.post.id,
            })
          : Promise.resolve(),
        notifyMentions(mentions, postLink, params.post.id, params.post.title),
        (async () => {
          const follSnap = await getDocs(
            query(
              collection(db, 'communityFollows'),
              where('followType', '==', 'discussion_follow'),
              where('targetId', '==', params.post.id),
              limit(30),
            ),
          ).catch(() => null);
          if (follSnap) {
            await Promise.all(
              follSnap.docs.map((d) => {
                const f = d.data() as CommunityFollow;
                if (
                  f.userUid === user.uid ||
                  f.userUid === params.post.authorUid ||
                  f.userUid === params.parentCommentAuthorUid
                ) {
                  return Promise.resolve();
                }
                return sendNotification({
                  recipientUid: f.userUid,
                  type: 'followed_discussion',
                  title: `New reply in "${params.post.title.slice(0, 60)}"`,
                  body: `${profile.displayName}: ${cleanBody.slice(0, 100)}`,
                  link: postLink,
                  targetId: params.post.id,
                });
              }),
            );
          }
        })(),
      ]);

      return commentId;
    },
    [ensureMemberProfile, myProfile, notifyMentions, sendNotification, user],
  );

  const deleteComment = useCallback(
    async (commentId: string, post: CommunityPost) => {
      if (!user) throw new Error('Sign in required.');
      await deleteDoc(doc(db, 'communityComments', commentId));
      if (post.commentsCount > 0) {
        await updateDoc(doc(db, 'communityPosts', post.id), {
          commentsCount: post.commentsCount - 1,
          engagementScore: Math.max(0, (post.engagementScore || 0) - 2),
          updatedAt: serverTimestamp(),
        }).catch(() => null);
      }
    },
    [user],
  );

  const toggleReaction = useCallback(
    async (params: {
      targetType: 'post' | 'comment';
      targetId: string;
      postId: string;
      reactionType: CommunityReactionType;
      currentCount: number;
      postEngagementScore?: number;
      targetAuthorUid?: string;
      targetTitle?: string;
    }) => {
      if (!user || !user.emailVerified) {
        throw new Error('Sign in with a verified email to react.');
      }
      const reactDocId = `react-${user.uid}-${params.targetType}-${params.targetId}`;
      const existing = reactions.find(
        (r) => r.targetType === params.targetType && r.targetId === params.targetId,
      );
      const targetCollection =
        params.targetType === 'post' ? 'communityPosts' : 'communityComments';

      if (existing && existing.reactionType === params.reactionType) {
        await deleteDoc(doc(db, 'communityReactions', existing.id));
        const nextCount = Math.max(0, params.currentCount - 1);
        const updatePayload: Record<string, unknown> = {
          likesCount: nextCount,
          updatedAt: serverTimestamp(),
        };
        if (params.targetType === 'post') {
          updatePayload.engagementScore = Math.max(0, (params.postEngagementScore || 0) - 1);
        }
        await updateDoc(doc(db, targetCollection, params.targetId), updatePayload).catch(
          () => null,
        );
        setReactions((prev) => prev.filter((r) => r.id !== existing.id));
        return;
      }

      if (existing) {
        await deleteDoc(doc(db, 'communityReactions', existing.id));
        await setDoc(doc(db, 'communityReactions', reactDocId), {
          userUid: user.uid,
          targetType: params.targetType,
          targetId: params.targetId,
          postId: params.postId,
          reactionType: params.reactionType,
          createdAt: serverTimestamp(),
        });
        setReactions((prev) =>
          prev.map((r) =>
            r.id === existing.id ? { ...r, reactionType: params.reactionType } : r,
          ),
        );
        return;
      }

      await setDoc(doc(db, 'communityReactions', reactDocId), {
        userUid: user.uid,
        targetType: params.targetType,
        targetId: params.targetId,
        postId: params.postId,
        reactionType: params.reactionType,
        createdAt: serverTimestamp(),
      });
      const updatePayload: Record<string, unknown> = {
        likesCount: params.currentCount + 1,
        updatedAt: serverTimestamp(),
      };
      if (params.targetType === 'post') {
        updatePayload.engagementScore = (params.postEngagementScore || 0) + 1;
      }
      await updateDoc(doc(db, targetCollection, params.targetId), updatePayload).catch(() => null);

      setReactions((prev) => [
        ...prev,
        {
          id: reactDocId,
          userUid: user.uid,
          targetType: params.targetType,
          targetId: params.targetId,
          postId: params.postId,
          reactionType: params.reactionType,
        },
      ]);

      if (params.targetAuthorUid && params.targetAuthorUid !== user.uid) {
        await sendNotification({
          recipientUid: params.targetAuthorUid,
          type: 'reaction',
          title: `${myProfile?.displayName || 'A creator'} reacted (${params.reactionType})`,
          body: params.targetTitle
            ? `Reacted to "${params.targetTitle.slice(0, 80)}".`
            : 'Reacted to your community contribution.',
          link: `/community/post/${params.postId}`,
          targetId: params.postId,
        });
      }
    },
    [myProfile, reactions, sendNotification, user],
  );

  const toggleFollowOrSave = useCallback(
    async (params: {
      followType: 'discussion_follow' | 'discussion_save' | 'member_follow';
      targetId: string;
      targetTitle: string;
      postRef?: CommunityPost;
    }) => {
      if (!user || !user.emailVerified) {
        throw new Error('Sign in with a verified email to save or follow.');
      }
      const existing = follows.find(
        (f) => f.followType === params.followType && f.targetId === params.targetId,
      );
      const docId = `cf-${user.uid}-${params.followType}-${params.targetId}`.slice(0, 128);

      if (existing) {
        await deleteDoc(doc(db, 'communityFollows', existing.id));
        setFollows((prev) => prev.filter((f) => f.id !== existing.id));
        if (params.followType === 'discussion_save' && params.postRef) {
          await updateDoc(doc(db, 'communityPosts', params.postRef.id), {
            savesCount: Math.max(0, (params.postRef.savesCount || 0) - 1),
            engagementScore: Math.max(0, (params.postRef.engagementScore || 0) - 2),
            updatedAt: serverTimestamp(),
          }).catch(() => null);
        }
        return;
      }

      await setDoc(doc(db, 'communityFollows', docId), {
        userUid: user.uid,
        followType: params.followType,
        targetId: params.targetId,
        targetTitle: sanitizeText(params.targetTitle, 180) || 'Community Item',
        createdAt: serverTimestamp(),
      });
      setFollows((prev) => [
        ...prev,
        {
          id: docId,
          userUid: user.uid,
          followType: params.followType,
          targetId: params.targetId,
          targetTitle: params.targetTitle,
        },
      ]);
      if (params.followType === 'discussion_save' && params.postRef) {
        await updateDoc(doc(db, 'communityPosts', params.postRef.id), {
          savesCount: (params.postRef.savesCount || 0) + 1,
          engagementScore: (params.postRef.engagementScore || 0) + 2,
          updatedAt: serverTimestamp(),
        }).catch(() => null);
      }
    },
    [follows, user],
  );

  const submitReport = useCallback(
    async (params: {
      targetType: 'post' | 'comment' | 'collaboration' | 'profile';
      targetId: string;
      targetAuthorUid: string;
      reason: string;
      details: string;
    }) => {
      if (!user || !user.emailVerified) {
        throw new Error('Sign in with a verified email to report content.');
      }
      const profile = myProfile || (await ensureMemberProfile());
      const reportId = generateSafeDocId('crep');
      await setDoc(doc(db, 'communityReports', reportId), {
        reporterUid: user.uid,
        reporterName: sanitizeText(
          profile?.displayName || user.displayName || 'Community Member',
          FIELD_LIMITS.nameMax,
        ),
        targetType: params.targetType,
        targetId: params.targetId,
        targetAuthorUid: params.targetAuthorUid,
        reason: sanitizeText(params.reason, 200),
        details: sanitizeText(params.details, 1500),
        status: 'open',
        resolutionNotes: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    },
    [ensureMemberProfile, myProfile, user],
  );

  const updateMyProfile = useCallback(
    async (updates: {
      username: string;
      displayName: string;
      designation: CreatorDesignation;
      bio: string;
      avatarUrl?: string;
      interests: string[];
      location?: string;
      portfolioHighlight?: string;
    }) => {
      if (!user || !user.emailVerified) throw new Error('Sign in required.');
      const cleanUsername = toUsernameSlug(updates.username, user.uid);
      const safeDesignation: CreatorDesignation =
        updates.designation === 'Administrator' && !isAdmin ? 'Producer' : updates.designation;

      await updateDoc(doc(db, 'communityMemberProfiles', user.uid), {
        username: cleanUsername,
        displayName: sanitizeText(updates.displayName, FIELD_LIMITS.nameMax),
        designation: safeDesignation,
        bio: sanitizeText(updates.bio, COMMUNITY_LIMITS.bioMax),
        avatarUrl: sanitizeText(updates.avatarUrl || '', FIELD_LIMITS.urlMax),
        interests: updates.interests.map((i) => sanitizeText(i, 40)).filter(Boolean).slice(0, 12),
        location: sanitizeText(updates.location || '', 80),
        portfolioHighlight: sanitizeText(updates.portfolioHighlight || '', 400),
        isApprovedProducer: Boolean(isApprovedProducer),
        producerSlug: isApprovedProducer && producerProfile?.slug ? producerProfile.slug : '',
        updatedAt: serverTimestamp(),
      });

      const refreshed = await getDoc(doc(db, 'communityMemberProfiles', user.uid));
      if (refreshed.exists()) {
        setMyProfile(refreshed.data() as CommunityMemberProfile);
      }
    },
    [isAdmin, isApprovedProducer, producerProfile, user],
  );

  const updateNotificationPrefs = useCallback(
    async (updates: Omit<CommunityNotificationPrefs, 'userUid' | 'updatedAt'>) => {
      if (!user || !user.emailVerified) throw new Error('Sign in required.');
      await setDoc(doc(db, 'communityNotificationPrefs', user.uid), {
        userUid: user.uid,
        ...updates,
        updatedAt: serverTimestamp(),
      });
      setNotificationPrefs({
        userUid: user.uid,
        ...updates,
      });
    },
    [user],
  );

  const markNotificationRead = useCallback(
    async (notificationId: string) => {
      if (!user) return;
      await updateDoc(doc(db, 'communityNotifications', notificationId), {
        isRead: true,
      }).catch(() => null);
    },
    [user],
  );

  const markAllNotificationsRead = useCallback(async () => {
    if (!user) return;
    const unread = notifications.filter((n) => !n.isRead);
    if (unread.length === 0) return;
    const batch = writeBatch(db);
    unread.slice(0, 50).forEach((n) => {
      batch.update(doc(db, 'communityNotifications', n.id), { isRead: true });
    });
    await batch.commit().catch(() => null);
  }, [notifications, user]);

  const seedCommunityCategories = useCallback(async () => {
    if (!isAdmin) throw new Error('Admin access required.');
    await Promise.all(
      DEFAULT_COMMUNITY_CATEGORIES.map((cat) =>
        setDoc(doc(db, 'communityCategories', cat.id), {
          name: cat.name,
          slug: cat.slug,
          description: cat.description,
          order: cat.order,
          isActive: cat.isActive,
          postCount: 0,
          updatedAt: serverTimestamp(),
        }),
      ),
    );
    await refreshCommunityState();
  }, [isAdmin, refreshCommunityState]);

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications],
  );

  const isFollowingDiscussion = useCallback(
    (postId: string) =>
      follows.some((f) => f.followType === 'discussion_follow' && f.targetId === postId),
    [follows],
  );

  const isPostSaved = useCallback(
    (postId: string) =>
      follows.some((f) => f.followType === 'discussion_save' && f.targetId === postId),
    [follows],
  );

  const isFollowingMember = useCallback(
    (memberUid: string) =>
      follows.some((f) => f.followType === 'member_follow' && f.targetId === memberUid),
    [follows],
  );

  const getMyReaction = useCallback(
    (targetType: 'post' | 'comment', targetId: string) =>
      reactions.find((r) => r.targetType === targetType && r.targetId === targetId),
    [reactions],
  );

  return (
    <CommunityContext.Provider
      value={{
        loading,
        categories,
        tags,
        communitySettings,
        myProfile,
        notificationPrefs,
        isModerator,
        follows,
        reactions,
        notifications,
        unreadNotificationsCount,
        refreshCommunityState,
        ensureMemberProfile,
        uploadCommunityMedia,
        createPost,
        updatePost,
        deletePost,
        addComment,
        deleteComment,
        toggleReaction,
        toggleFollowOrSave,
        submitReport,
        updateMyProfile,
        updateNotificationPrefs,
        sendNotification,
        markNotificationRead,
        markAllNotificationsRead,
        seedCommunityCategories,
        isFollowingDiscussion,
        isPostSaved,
        isFollowingMember,
        getMyReaction,
      }}
    >
      {children}
    </CommunityContext.Provider>
  );
};

export function useCommunity() {
  const ctx = useContext(CommunityContext);
  if (!ctx) throw new Error('useCommunity must be used within CommunityProvider');
  return ctx;
}
