import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  ArrowLeft,
  CornerDownRight,
  Edit3,
  Flag,
  Heart,
  Megaphone,
  MessageSquare,
  Pin,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { CommunityPostCard, renderTextWithMentions } from '../components/CommunityPostCard';
import { CommunityReportModal } from '../components/CommunityReportModal';
import { useAuth } from '../contexts/AuthContext';
import { useCommunity } from '../contexts/CommunityContext';
import { db } from '../lib/firebase';
import { COMMUNITY_LIMITS, toMillisSafe } from '../lib/validation';
import type { CommunityComment, CommunityPost } from '../types/kulzbeat';

export const CommunityPostDetailPage: React.FC = () => {
  const { postId = '' } = useParams<{ postId: string }>();
  const navigate = useNavigate();

  const { user, isEmailVerified } = useAuth();
  const {
    categories,
    isModerator,
    myProfile,
    updatePost,
    deletePost,
    addComment,
    deleteComment,
    toggleReaction,
    getMyReaction,
  } = useCommunity();

  const [post, setPost] = useState<CommunityPost | null>(null);
  const [comments, setComments] = useState<CommunityComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Edit Post State
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editBody, setEditBody] = useState('');
  const [editCategoryId, setEditCategoryId] = useState('');
  const [editTags, setEditTags] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Comments & Replies State
  const [newCommentBody, setNewCommentBody] = useState('');
  const [replyingTo, setReplyingTo] = useState<CommunityComment | null>(null);
  const [replyBody, setReplyBody] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [reportingComment, setReportingComment] = useState<CommunityComment | null>(null);

  const loadThread = useCallback(async () => {
    if (!postId) return;
    setLoading(true);
    setError(null);
    try {
      const [postSnap, commSnap] = await Promise.all([
        getDoc(doc(db, 'communityPosts', postId)),
        getDocs(
          query(
            collection(db, 'communityComments'),
            where('postId', '==', postId),
            where('status', '==', 'published'),
            limit(150),
          ),
        ).catch(() =>
          getDocs(
            query(collection(db, 'communityComments'), where('postId', '==', postId), limit(150)),
          ),
        ),
      ]);

      if (!postSnap.exists()) {
        setPost(null);
        setError('Discussion not found or has been removed.');
        return;
      }

      const loadedPost: CommunityPost = {
        id: postSnap.id,
        ...(postSnap.data() as Omit<CommunityPost, 'id'>),
      };
      setPost(loadedPost);
      setEditTitle(loadedPost.title);
      setEditBody(loadedPost.body);
      setEditCategoryId(loadedPost.categoryId);
      setEditTags(loadedPost.tags.join(', '));

      const loadedComments = commSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<CommunityComment, 'id'>) }))
        .filter((c) => c.status === 'published' || isModerator || c.authorUid === user?.uid)
        .sort((a, b) => toMillisSafe(a.createdAt) - toMillisSafe(b.createdAt));
      setComments(loadedComments);
    } catch {
      setError('Unable to load discussion thread.');
    } finally {
      setLoading(false);
    }
  }, [isModerator, postId, user?.uid]);

  useEffect(() => {
    void loadThread();
  }, [loadThread]);

  const topLevelComments = useMemo(
    () => comments.filter((c) => !c.parentCommentId),
    [comments],
  );
  const repliesByParent = useMemo(() => {
    const map = new Map<string, CommunityComment[]>();
    for (const c of comments) {
      if (c.parentCommentId) {
        const list = map.get(c.parentCommentId) || [];
        list.push(c);
        map.set(c.parentCommentId, list);
      }
    }
    return map;
  }, [comments]);

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!post) return;
    setSavingEdit(true);
    try {
      await updatePost(post, {
        categoryId: editCategoryId,
        title: editTitle,
        body: editBody,
        tags: editTags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
      });
      setEditing(false);
      await loadThread();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save edits.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeletePost = async () => {
    if (!post) return;
    await deletePost(post);
    navigate('/community');
  };

  const handleToggleModeratorFlag = async (field: 'isPinned' | 'isAnnouncement') => {
    if (!post || !isModerator) return;
    await updateDoc(doc(db, 'communityPosts', post.id), {
      [field]: !post[field],
      updatedAt: serverTimestamp(),
    });
    await loadThread();
  };

  const handleModeratorStatusChange = async (status: 'published' | 'removed') => {
    if (!post || !isModerator) return;
    await updateDoc(doc(db, 'communityPosts', post.id), {
      status,
      moderationReason:
        status === 'removed' ? 'Removed by community moderation for guideline review.' : '',
      updatedAt: serverTimestamp(),
    });
    await loadThread();
  };

  const handleSubmitComment = async (e: React.FormEvent, parent?: CommunityComment) => {
    e.preventDefault();
    if (!post) return;
    const text = parent ? replyBody : newCommentBody;
    if (!text.trim()) return;
    setPostingComment(true);
    setError(null);
    try {
      await addComment({
        post,
        parentCommentId: parent?.id || '',
        parentCommentAuthorUid: parent?.authorUid,
        body: text,
      });
      if (parent) {
        setReplyBody('');
        setReplyingTo(null);
      } else {
        setNewCommentBody('');
      }
      await loadThread();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to post comment.');
    } finally {
      setPostingComment(false);
    }
  };

  const handleReactComment = async (comment: CommunityComment) => {
    if (!post) return;
    await toggleReaction({
      targetType: 'comment',
      targetId: comment.id,
      postId: post.id,
      reactionType: 'like',
      currentCount: comment.likesCount || 0,
      targetAuthorUid: comment.authorUid,
      targetTitle: post.title,
    }).catch(() => null);
    await loadThread();
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center text-sm text-[#64748B] dark:text-slate-400">
        Loading community discussion...
      </div>
    );
  }

  if (!post) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display font-bold text-2xl text-[#1A1A1A] dark:text-[#F5F5F5]">
          Discussion Unavailable
        </h1>
        <p className="text-sm text-[#64748B] dark:text-slate-400">
          {error || 'This thread could not be located.'}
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

  const isAuthor = Boolean(user && post.authorUid === user.uid);
  const canModerateOrEdit = isAuthor || isModerator;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/community"
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#475569] dark:text-slate-300 hover:text-[#0078D4] dark:hover:text-[#50B0F0]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Community Feed</span>
        </Link>

        {canModerateOrEdit && (
          <div className="flex flex-wrap items-center gap-2">
            {isModerator && (
              <>
                <button
                  type="button"
                  onClick={() => void handleToggleModeratorFlag('isPinned')}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                    post.isPinned
                      ? 'border-[#0078D4] bg-[#0078D4]/12 text-[#0078D4] dark:border-[#50B0F0] dark:bg-[#50B0F0]/15 dark:text-[#50B0F0]'
                      : 'border-slate-900/10 dark:border-white/10 hover:border-[#0078D4] dark:hover:border-[#50B0F0]'
                  }`}
                >
                  <Pin className="w-3.5 h-3.5" />
                  <span>{post.isPinned ? 'Unpin' : 'Pin'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleToggleModeratorFlag('isAnnouncement')}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                    post.isAnnouncement
                      ? 'border-[#0078D4] bg-[#0078D4]/12 text-[#0078D4] dark:border-[#50B0F0] dark:bg-[#50B0F0]/15 dark:text-[#50B0F0]'
                      : 'border-slate-900/10 dark:border-white/10 hover:border-[#0078D4] dark:hover:border-[#50B0F0]'
                  }`}
                >
                  <Megaphone className="w-3.5 h-3.5" />
                  <span>{post.isAnnouncement ? 'Unmark Announcement' : 'Mark Announcement'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void handleModeratorStatusChange(
                      post.status === 'removed' ? 'published' : 'removed',
                    )
                  }
                  className="px-3 py-1.5 rounded-lg border border-red-500/30 text-red-500 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>{post.status === 'removed' ? 'Restore Post' : 'Hide Post'}</span>
                </button>
              </>
            )}

            {isAuthor && (
              <button
                type="button"
                onClick={() => setEditing((prev) => !prev)}
                className="px-3 py-1.5 rounded-lg border border-slate-900/10 dark:border-white/10 text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[#0078D4] dark:hover:border-[#50B0F0]"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>{editing ? 'Cancel Edit' : 'Edit'}</span>
              </button>
            )}

            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="px-3 py-1.5 rounded-lg border border-red-500/30 text-red-500 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleDeletePost()}
                className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold"
              >
                Confirm Delete
              </button>
            )}
          </div>
        )}
      </div>

      {post.status === 'removed' && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-500">
          This discussion has been hidden by community moderation. {post.moderationReason}
        </div>
      )}

      {editing ? (
        <form
          onSubmit={handleSaveEdit}
          className="fluent-card rounded-2xl p-6 space-y-4"
        >
          <h2 className="font-display font-bold text-lg text-[#1A1A1A] dark:text-[#F5F5F5]">
            Edit Discussion
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <select
              value={editCategoryId}
              onChange={(e) => setEditCategoryId(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={editTags}
              onChange={(e) => setEditTags(e.target.value)}
              placeholder="comma-separated tags"
              className="px-3.5 py-2.5 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
            />
          </div>
          <input
            type="text"
            required
            minLength={3}
            maxLength={COMMUNITY_LIMITS.postTitleMax}
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
          />
          <textarea
            rows={6}
            required
            minLength={5}
            maxLength={COMMUNITY_LIMITS.postBodyMax}
            value={editBody}
            onChange={(e) => setEditBody(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="px-4 py-2 rounded-xl border border-slate-900/10 dark:border-white/10 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingEdit}
              className="px-5 py-2 rounded-xl fluent-btn-primary text-white text-xs font-semibold"
            >
              {savingEdit ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      ) : (
        <CommunityPostCard post={post} />
      )}

      {error && <p className="text-xs text-red-500 bg-red-500/10 rounded-xl p-3">{error}</p>}

      {/* Comment Composer */}
      <section className="fluent-card rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-[#0078D4] dark:text-[#50B0F0]" />
          <h2 className="font-display font-bold text-lg text-[#1A1A1A] dark:text-[#F5F5F5]">
            Comments & Feedback ({comments.length})
          </h2>
        </div>

        {user && isEmailVerified && myProfile?.communityStatus === 'active' ? (
          <form onSubmit={(e) => void handleSubmitComment(e)} className="space-y-3">
            <textarea
              rows={3}
              required
              maxLength={COMMUNITY_LIMITS.commentBodyMax}
              value={newCommentBody}
              onChange={(e) => setNewCommentBody(e.target.value)}
              placeholder="Write constructive feedback, workflow tips, or use @username to mention creators..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={postingComment || !newCommentBody.trim()}
                className="px-5 py-2.5 rounded-xl fluent-btn-primary text-white text-xs font-semibold disabled:opacity-60"
              >
                {postingComment ? 'Posting...' : 'Post Comment'}
              </button>
            </div>
          </form>
        ) : (
          <p className="text-xs text-[#64748B] dark:text-slate-400">
            <Link to="/auth" className="font-semibold text-[#0078D4] dark:text-[#50B0F0] underline">
              Sign in with a verified account
            </Link>{' '}
            to join the conversation.
          </p>
        )}

        {/* Threaded Comments List */}
        <div className="space-y-4 pt-2">
          {topLevelComments.length === 0 ? (
            <p className="text-sm text-[#64748B] dark:text-slate-400 py-4 text-center">
              No comments yet. Be the first creator to weigh in.
            </p>
          ) : (
            topLevelComments.map((comment) => {
              const replies = repliesByParent.get(comment.id) || [];
              const liked = Boolean(getMyReaction('comment', comment.id));
              return (
                <div
                  key={comment.id}
                  className="rounded-xl border border-slate-900/10 dark:border-white/10 bg-[#F3F6FA] dark:bg-[#1C1C1C] p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        to={`/community/member/${encodeURIComponent(comment.authorUsername || comment.authorUid)}`}
                        className="text-xs font-bold text-[#1A1A1A] dark:text-[#F5F5F5] hover:text-[#0078D4] dark:hover:text-[#50B0F0]"
                      >
                        {comment.authorDisplayName}
                      </Link>
                      <span className="ml-2 text-[11px] text-[#64748B] dark:text-slate-400">
                        @{comment.authorUsername} · {comment.authorDesignation}
                      </span>
                    </div>
                    {(user?.uid === comment.authorUid || isModerator) && (
                      <button
                        type="button"
                        onClick={() => void deleteComment(comment.id, post).then(loadThread)}
                        aria-label="Delete comment"
                        className="text-xs text-[#64748B] dark:text-slate-400 hover:text-red-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <p className="text-sm text-[#475569] dark:text-slate-300 leading-relaxed whitespace-pre-line">
                    {renderTextWithMentions(comment.body)}
                  </p>

                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <button
                      type="button"
                      onClick={() => void handleReactComment(comment)}
                      className={`inline-flex items-center gap-1 font-medium ${
                        liked
                          ? 'text-[#0078D4] dark:text-[#50B0F0] font-bold'
                          : 'text-[#64748B] dark:text-slate-400 hover:text-[#1A1A1A] dark:hover:text-[#F5F5F5]'
                      }`}
                    >
                      <Heart className="w-3.5 h-3.5" />
                      <span className="tabular-nums">{comment.likesCount || 0}</span>
                    </button>

                    {user && isEmailVerified && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setReplyingTo(replyingTo?.id === comment.id ? null : comment);
                            setReplyBody(`@${comment.authorUsername} `);
                          }}
                          className="text-[#64748B] dark:text-slate-400 hover:text-[#0078D4] dark:hover:text-[#50B0F0] font-medium inline-flex items-center gap-1"
                        >
                          <CornerDownRight className="w-3.5 h-3.5" />
                          <span>Reply</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setReportingComment(comment)}
                          className="text-[#64748B] dark:text-slate-400 hover:text-red-500 inline-flex items-center gap-1"
                        >
                          <Flag className="w-3 h-3" />
                          <span>Report</span>
                        </button>
                      </>
                    )}
                  </div>

                  {/* Inline Reply Composer */}
                  {replyingTo?.id === comment.id && (
                    <form
                      onSubmit={(e) => void handleSubmitComment(e, comment)}
                      className="pt-2 pl-4 border-l border-[#0078D4]/30 dark:border-[#50B0F0]/30 space-y-2"
                    >
                      <textarea
                        rows={2}
                        required
                        maxLength={COMMUNITY_LIMITS.commentBodyMax}
                        value={replyBody}
                        onChange={(e) => setReplyBody(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#252525] border border-slate-900/10 dark:border-white/10 text-xs text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setReplyingTo(null)}
                          className="px-3 py-1.5 rounded-lg text-xs text-[#64748B] dark:text-slate-400"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={postingComment}
                          className="px-3.5 py-1.5 rounded-lg fluent-btn-primary text-white text-xs font-semibold"
                        >
                          Send Reply
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Nested Replies */}
                  {replies.length > 0 && (
                    <div className="pl-4 sm:pl-6 pt-2 space-y-2.5 border-l border-slate-900/10 dark:border-white/10">
                      {replies.map((reply) => (
                        <div key={reply.id} className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <Link
                                to={`/community/member/${encodeURIComponent(reply.authorUsername || reply.authorUid)}`}
                                className="text-xs font-bold text-[#1A1A1A] dark:text-[#F5F5F5] hover:text-[#0078D4] dark:hover:text-[#50B0F0]"
                              >
                                {reply.authorDisplayName}
                              </Link>
                              <span className="ml-2 text-[11px] text-[#64748B] dark:text-slate-400">
                                @{reply.authorUsername} · {reply.authorDesignation}
                              </span>
                            </div>
                            {(user?.uid === reply.authorUid || isModerator) && (
                              <button
                                type="button"
                                onClick={() => void deleteComment(reply.id, post).then(loadThread)}
                                aria-label="Delete reply"
                                className="text-xs text-[#64748B] dark:text-slate-400 hover:text-red-500"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                          <p className="text-xs sm:text-sm text-[#475569] dark:text-slate-300 leading-relaxed">
                            {renderTextWithMentions(reply.body)}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>

      {reportingComment && (
        <CommunityReportModal
          targetType="comment"
          targetId={reportingComment.id}
          targetAuthorUid={reportingComment.authorUid}
          targetLabel={`Comment by ${reportingComment.authorDisplayName}`}
          onClose={() => setReportingComment(null)}
        />
      )}
    </div>
  );
};
