import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  BellOff,
  Bookmark,
  Disc3,
  Flame,
  Flag,
  Handshake,
  Heart,
  Lightbulb,
  Megaphone,
  MessageSquare,
  Pause,
  Pin,
  Play,
  Store,
} from 'lucide-react';
import { useAudioPlayer } from '../contexts/AudioPlayerContext';
import { useAuth } from '../contexts/AuthContext';
import { useCommunity } from '../contexts/CommunityContext';
import { toMillisSafe } from '../lib/validation';
import type { CommunityPost, CommunityReactionType } from '../types/kulzbeat';
import { CommunityReportModal } from './CommunityReportModal';

interface CommunityPostCardProps {
  post: CommunityPost;
  onTagClick?: (tag: string) => void;
  compact?: boolean;
}

export function renderTextWithMentions(text: string): React.ReactNode {
  const parts = text.split(/(@[a-zA-Z0-9_-]{2,40})/g);
  return parts.map((part, idx) => {
    if (part.startsWith('@') && part.length > 2) {
      const handle = part.slice(1).toLowerCase();
      return (
        <Link
          key={`${handle}-${idx}`}
          to={`/community/member/${encodeURIComponent(handle)}`}
          className="font-semibold text-[#0078D4] dark:text-[#50B0F0] hover:underline"
        >
          {part}
        </Link>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function formatRelativeTime(createdAt: unknown): string {
  const ms = toMillisSafe(createdAt);
  if (!ms) return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'Just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(ms).toLocaleDateString();
}

export const CommunityPostCard: React.FC<CommunityPostCardProps> = ({
  post,
  onTagClick,
  compact = false,
}) => {
  const { user, isEmailVerified } = useAuth();
  const { currentTrack, isPlaying, playTrack, togglePlayPause } = useAudioPlayer();
  const {
    getMyReaction,
    isFollowingDiscussion,
    isPostSaved,
    toggleReaction,
    toggleFollowOrSave,
  } = useCommunity();

  const [reportOpen, setReportOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const myReaction = getMyReaction('post', post.id);
  const isSaved = isPostSaved(post.id);
  const isFollowing = isFollowingDiscussion(post.id);

  const previewTrackId = `community-audio-${post.id}`;
  const isThisAudioPlaying = currentTrack?.id === previewTrackId && isPlaying;

  const handlePlayPreview = () => {
    if (!post.audioUrl) return;
    if (currentTrack?.id === previewTrackId) {
      togglePlayPause();
      return;
    }
    playTrack({
      id: previewTrackId,
      title: post.audioTitle || post.title,
      category: 'Beats',
      genre: post.tags[0] || 'Community Preview',
      bpm: 0,
      musicalKey: '',
      mood: '',
      duration: 'Preview',
      durationSeconds: 0,
      credits: `${post.authorDisplayName} (@${post.authorUsername})`,
      description: post.title,
      previewAudioUrl: post.audioUrl,
      artworkUrl: post.imageUrl || post.authorAvatarUrl || '/kulzbeat-icon.png',
      licensingStatus: 'Enquiry Only',
      licensingOptions: [],
      isPublished: true,
      isFeatured: false,
      isSample: false,
      createdBy: post.authorUid,
    });
  };

  const handleReact = async (type: CommunityReactionType) => {
    if (!user || !isEmailVerified) {
      setNotice('Sign in with a verified email to react.');
      return;
    }
    setNotice(null);
    try {
      await toggleReaction({
        targetType: 'post',
        targetId: post.id,
        postId: post.id,
        reactionType: type,
        currentCount: post.likesCount || 0,
        postEngagementScore: post.engagementScore || 0,
        targetAuthorUid: post.authorUid,
        targetTitle: post.title,
      });
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to react right now.');
    }
  };

  const handleFollowToggle = async (mode: 'discussion_follow' | 'discussion_save') => {
    if (!user || !isEmailVerified) {
      setNotice('Sign in with a verified email to save or follow discussions.');
      return;
    }
    setNotice(null);
    try {
      await toggleFollowOrSave({
        followType: mode,
        targetId: post.id,
        targetTitle: post.title,
        postRef: post,
      });
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Action failed.');
    }
  };

  const initial = (post.authorDisplayName || 'K').charAt(0).toUpperCase();

  return (
    <article className="fluent-card rounded-2xl p-5 sm:p-6 transition-colors hover:border-[#0078D4]/30 dark:hover:border-[#50B0F0]/35">
      {/* Top Pin / Announcement Marker (Typographic) */}
      {(post.isAnnouncement || post.isPinned) && (
        <div className="flex flex-wrap items-center gap-4 text-[11px] font-bold uppercase tracking-wider text-[#0078D4] dark:text-[#50B0F0] mb-3">
          {post.isAnnouncement && (
            <span className="inline-flex items-center gap-1.5">
              <Megaphone className="w-3.5 h-3.5" />
              Official Announcement
            </span>
          )}
          {post.isPinned && (
            <span className="inline-flex items-center gap-1.5">
              <Pin className="w-3.5 h-3.5" />
              Pinned Discussion
            </span>
          )}
        </div>
      )}

      {/* Author & Metadata Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to={`/community/member/${encodeURIComponent(post.authorUsername || post.authorUid)}`}
            className="shrink-0"
          >
            {post.authorAvatarUrl ? (
              <img
                src={post.authorAvatarUrl}
                alt={post.authorDisplayName}
                className="w-10 h-10 rounded-full object-cover border border-slate-900/10 dark:border-white/10"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-[#0078D4]/12 dark:bg-[#50B0F0]/15 text-[#0078D4] dark:text-[#50B0F0] font-display font-bold text-sm flex items-center justify-center border border-[#0078D4]/30 dark:border-[#50B0F0]/30">
                {initial}
              </div>
            )}
          </Link>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <Link
                to={`/community/member/${encodeURIComponent(post.authorUsername || post.authorUid)}`}
                className="font-semibold text-sm text-[#1A1A1A] dark:text-[#F5F5F5] hover:text-[#0078D4] dark:hover:text-[#50B0F0] truncate"
              >
                {post.authorDisplayName}
              </Link>
              <span className="text-xs text-[#64748B] dark:text-slate-400">
                @{post.authorUsername}
              </span>
            </div>
            <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5 truncate">
              <span>{post.authorDesignation}</span>
              <span className="mx-1.5">·</span>
              <Link
                to={`/community/c/${encodeURIComponent(post.categorySlug)}`}
                className="hover:text-[#1A1A1A] dark:hover:text-[#F5F5F5] font-medium"
              >
                {post.categoryName}
              </Link>
              <span className="mx-1.5">·</span>
              <span>{formatRelativeTime(post.createdAt)}</span>
              {post.status === 'edited' && <span className="ml-1.5">(edited)</span>}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => void handleFollowToggle('discussion_follow')}
            aria-label={isFollowing ? 'Unfollow discussion' : 'Follow discussion'}
            title={isFollowing ? 'Following discussion updates' : 'Follow discussion updates'}
            className={`min-h-[38px] px-2.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              isFollowing
                ? 'bg-[#0078D4]/12 text-[#0078D4] dark:bg-[#50B0F0]/15 dark:text-[#50B0F0]'
                : 'text-[#64748B] dark:text-slate-400 hover:bg-slate-900/5 dark:hover:bg-white/5'
            }`}
          >
            {isFollowing ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{isFollowing ? 'Following' : 'Follow'}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleFollowToggle('discussion_save')}
            aria-label={isSaved ? 'Remove bookmark' : 'Save discussion'}
            title={isSaved ? 'Saved' : 'Save discussion'}
            className={`min-h-[38px] px-2.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
              isSaved
                ? 'text-[#0078D4] dark:text-[#50B0F0]'
                : 'text-[#64748B] dark:text-slate-400 hover:bg-slate-900/5 dark:hover:bg-white/5'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Post Title & Body */}
      <div className="mt-4">
        <Link
          to={`/community/post/${encodeURIComponent(post.id)}`}
          className="block font-display font-bold text-lg sm:text-xl tracking-tight text-[#1A1A1A] dark:text-[#F5F5F5] hover:text-[#0078D4] dark:hover:text-[#50B0F0] transition-colors"
        >
          {post.title}
        </Link>
        <div
          className={`mt-2 text-sm text-[#475569] dark:text-slate-300 leading-relaxed whitespace-pre-line ${
            compact ? 'line-clamp-4' : ''
          }`}
        >
          {renderTextWithMentions(post.body)}
        </div>
      </div>

      {/* Attached Image Preview */}
      {post.imageUrl && (
        <Link to={`/community/post/${encodeURIComponent(post.id)}`} className="block mt-4">
          <img
            src={post.imageUrl}
            alt={post.title}
            className="w-full max-h-[380px] object-cover rounded-xl border border-slate-900/10 dark:border-white/10"
          />
        </Link>
      )}

      {/* Attached Audio Preview Player */}
      {post.audioUrl && (
        <div className="mt-4 rounded-xl border border-slate-900/10 dark:border-white/10 bg-[#F3F6FA] dark:bg-[#1C1C1C] px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={handlePlayPreview}
              aria-label={isThisAudioPlaying ? 'Pause audio preview' : 'Play audio preview'}
              className="w-10 h-10 rounded-full fluent-btn-primary text-white flex items-center justify-center shrink-0 transition-transform active:scale-95"
            >
              {isThisAudioPlaying ? (
                <Pause className="w-4 h-4" />
              ) : (
                <Play className="w-4 h-4 ml-0.5" />
              )}
            </button>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#1A1A1A] dark:text-[#F5F5F5] truncate">
                {post.audioTitle || 'Studio Audio Preview'}
              </p>
              <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                Community work-in-progress stream
              </p>
            </div>
          </div>
          <Disc3
            className={`w-4 h-4 shrink-0 text-[#0078D4] dark:text-[#50B0F0] ${
              isThisAudioPlaying ? 'animate-spin' : ''
            }`}
          />
        </div>
      )}

      {/* Approved Producer Track Market Beat Card */}
      {post.linkedProductId && post.linkedProductTitle && (
        <div className="mt-4 rounded-xl border border-[#0078D4]/30 dark:border-[#50B0F0]/30 bg-[#0078D4]/8 dark:bg-[#50B0F0]/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Store className="w-5 h-5 text-[#0078D4] dark:text-[#50B0F0] shrink-0" />
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#0078D4] dark:text-[#50B0F0]">
                Track Market Release · Verified Producer
              </p>
              <p className="font-display font-bold text-sm text-[#1A1A1A] dark:text-[#F5F5F5] truncate">
                {post.linkedProductTitle}
                {post.linkedProductPriceLabel ? ` · From ${post.linkedProductPriceLabel}` : ''}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {post.linkedProducerSlug && (
              <Link
                to={`/producers/${encodeURIComponent(post.linkedProducerSlug)}`}
                className="px-3 py-2 rounded-lg border border-slate-900/15 dark:border-white/15 bg-white/80 dark:bg-[#252525] text-xs font-semibold hover:border-[#0078D4] dark:hover:border-[#50B0F0] whitespace-nowrap transition-colors"
              >
                Storefront
              </Link>
            )}
            <Link
              to={`/market/${encodeURIComponent(post.linkedProductId)}`}
              className="px-3.5 py-2 rounded-lg fluent-btn-primary text-white text-xs font-semibold whitespace-nowrap"
            >
              Listen & Licence
            </Link>
          </div>
        </div>
      )}

      {/* Plain Typographic Topic Tags */}
      {post.tags.length > 0 && (
        <div className="mt-3.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#64748B] dark:text-slate-400">
          {post.tags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => onTagClick?.(tag)}
              className="hover:text-[#0078D4] dark:hover:text-[#50B0F0] font-medium transition-colors"
            >
              #{tag}
            </button>
          ))}
        </div>
      )}

      {notice && <p className="mt-3 text-xs text-red-500">{notice}</p>}

      {/* Action Footer */}
      <div className="mt-4 pt-3.5 border-t border-slate-900/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { type: 'like', label: 'Like', icon: Heart },
              { type: 'fire', label: 'Fire', icon: Flame },
              { type: 'helpful', label: 'Helpful', icon: Lightbulb },
              { type: 'collab', label: 'Collab', icon: Handshake },
            ] as const
          ).map((r) => {
            const Icon = r.icon;
            const active = myReaction?.reactionType === r.type;
            return (
              <button
                key={r.type}
                type="button"
                onClick={() => void handleReact(r.type)}
                className={`min-h-[38px] px-2.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  active
                    ? 'fluent-btn-primary text-white font-semibold'
                    : 'text-[#475569] dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/5'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{r.label}</span>
              </button>
            );
          })}
          <span className="ml-1 text-xs font-semibold tabular-nums text-[#64748B] dark:text-slate-400">
            {post.likesCount || 0} reactions
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to={`/community/post/${encodeURIComponent(post.id)}`}
            className="min-h-[38px] px-3 rounded-lg text-xs font-semibold text-[#1A1A1A] dark:text-[#F5F5F5] hover:bg-slate-900/5 dark:hover:bg-white/5 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <MessageSquare className="w-3.5 h-3.5 text-[#0078D4] dark:text-[#50B0F0]" />
            <span className="tabular-nums">{post.commentsCount || 0}</span>
            <span>Comments</span>
          </Link>

          {user && isEmailVerified && (
            <button
              type="button"
              onClick={() => setReportOpen(true)}
              aria-label="Report discussion"
              className="min-h-[38px] px-2.5 rounded-lg text-xs text-[#64748B] dark:text-slate-400 hover:text-red-500 hover:bg-slate-900/5 dark:hover:bg-white/5 inline-flex items-center gap-1"
            >
              <Flag className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Report</span>
            </button>
          )}
        </div>
      </div>

      {reportOpen && (
        <CommunityReportModal
          targetType="post"
          targetId={post.id}
          targetAuthorUid={post.authorUid}
          targetLabel={post.title}
          onClose={() => setReportOpen(false)}
          onSuccess={() => setNotice('Report submitted to community moderators.')}
        />
      )}
    </article>
  );
};
