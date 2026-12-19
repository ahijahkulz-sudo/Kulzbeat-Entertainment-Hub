import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
  where,
} from 'firebase/firestore';
import {
  ArrowLeft,
  Briefcase,
  CheckCircle2,
  Flag,
  Inbox,
  Plus,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { CommunityReportModal } from '../components/CommunityReportModal';
import { useAuth } from '../contexts/AuthContext';
import { useCommunity } from '../contexts/CommunityContext';
import { db } from '../lib/firebase';
import {
  COMMUNITY_LIMITS,
  generateSafeDocId,
  sanitizeText,
  toMillisSafe,
} from '../lib/validation';
import type {
  CollaborationListing,
  CollaborationResponse,
  CollaborationRole,
} from '../types/kulzbeat';

const COLLAB_ROLES: CollaborationRole[] = [
  'Producer',
  'Artist',
  'Vocalist',
  'Songwriter',
  'Mixing Engineer',
  'Instrumentalist',
  'Studio Collaborator',
];

const COMPENSATION_TYPES = [
  'Revenue / Publishing Split',
  'Paid Commission / Flat Fee',
  'Credit & Cross-Promotion',
  'Studio Exchange / Barter',
  'To Be Negotiated Privately',
];

export const CollaborationHubPage: React.FC = () => {
  const { user, isEmailVerified, isSuspended } = useAuth();
  const { myProfile, isModerator, ensureMemberProfile, sendNotification } = useCommunity();

  const [listings, setListings] = useState<CollaborationListing[]>([]);
  const [myInboxResponses, setMyInboxResponses] = useState<CollaborationResponse[]>([]);
  const [mySentResponses, setMySentResponses] = useState<CollaborationResponse[]>([]);
  const [loading, setLoading] = useState(true);

  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'in_progress' | 'closed'>('open');
  const [genreQuery, setGenreQuery] = useState('');

  // Create Listing Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [seekingRole, setSeekingRole] = useState<CollaborationRole>('Producer');
  const [genre, setGenre] = useState('Afrobeat');
  const [projectType, setProjectType] = useState('Single / EP Track');
  const [compensationType, setCompensationType] = useState(COMPENSATION_TYPES[0]);
  const [compensationDetails, setCompensationDetails] = useState('');
  const [contactMethod, setContactMethod] = useState('Via Kulzbeat Collaboration Inbox');
  const [description, setDescription] = useState('');
  const [submittingListing, setSubmittingListing] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Pitch Response Modal
  const [pitchTarget, setPitchTarget] = useState<CollaborationListing | null>(null);
  const [pitchMessage, setPitchMessage] = useState('');
  const [pitchPortfolio, setPitchPortfolio] = useState('');
  const [submittingPitch, setSubmittingPitch] = useState(false);

  const [reportTarget, setReportTarget] = useState<CollaborationListing | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadCollaborations = useCallback(async () => {
    setLoading(true);
    try {
      const listSnap = await getDocs(query(collection(db, 'collaborationListings'), limit(80)));
      const loaded = listSnap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CollaborationListing, 'id'>),
        }))
        .sort((a, b) => toMillisSafe(b.createdAt) - toMillisSafe(a.createdAt));
      setListings(loaded);

      if (user && isEmailVerified) {
        const [inboxSnap, sentSnap] = await Promise.all([
          getDocs(
            query(
              collection(db, 'collaborationResponses'),
              where('listingAuthorUid', '==', user.uid),
              limit(80),
            ),
          ).catch(() => null),
          getDocs(
            query(
              collection(db, 'collaborationResponses'),
              where('responderUid', '==', user.uid),
              limit(80),
            ),
          ).catch(() => null),
        ]);
        if (inboxSnap) {
          setMyInboxResponses(
            inboxSnap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<CollaborationResponse, 'id'>),
            })),
          );
        }
        if (sentSnap) {
          setMySentResponses(
            sentSnap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<CollaborationResponse, 'id'>),
            })),
          );
        }
      }
    } finally {
      setLoading(false);
    }
  }, [isEmailVerified, user]);

  useEffect(() => {
    void loadCollaborations();
  }, [loadCollaborations]);

  const filteredListings = useMemo(() => {
    const gq = genreQuery.trim().toLowerCase();
    return listings.filter((item) => {
      if (roleFilter !== 'ALL' && item.seekingRole !== roleFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (
        gq &&
        !`${item.genre} ${item.title} ${item.description} ${item.projectType}`
          .toLowerCase()
          .includes(gq)
      ) {
        return false;
      }
      return true;
    });
  }, [genreQuery, listings, roleFilter, statusFilter]);

  const handleCreateListing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isEmailVerified) return;
    setSubmittingListing(true);
    setFormError(null);
    try {
      const profile = myProfile || (await ensureMemberProfile());
      if (!profile || profile.communityStatus !== 'active') {
        throw new Error('Active community profile required to post opportunities.');
      }
      const listingId = generateSafeDocId('collab');
      await setDoc(doc(db, 'collaborationListings', listingId), {
        authorUid: user.uid,
        authorUsername: profile.username,
        authorDisplayName: profile.displayName,
        authorDesignation: profile.designation,
        authorAvatarUrl: profile.avatarUrl || '',
        title: sanitizeText(title, 160),
        description: sanitizeText(description, COMMUNITY_LIMITS.collabDescMax),
        seekingRole,
        genre: sanitizeText(genre, 80) || 'Afrobeat',
        projectType: sanitizeText(projectType, 80) || 'Single Release',
        compensationType,
        compensationDetails: sanitizeText(compensationDetails, 300),
        status: 'open',
        contactMethod: sanitizeText(contactMethod, 160) || 'Via Kulzbeat Collaboration Inbox',
        responsesCount: 0,
        isFeatured: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setCreateOpen(false);
      setTitle('');
      setDescription('');
      setCompensationDetails('');
      setNotice('Collaboration opportunity posted to the hub.');
      await loadCollaborations();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to post collaboration.');
    } finally {
      setSubmittingListing(false);
    }
  };

  const handleSendPitch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isEmailVerified || !pitchTarget) return;
    setSubmittingPitch(true);
    try {
      const profile = myProfile || (await ensureMemberProfile());
      if (!profile || profile.communityStatus !== 'active') {
        throw new Error('Your community profile must be active to respond.');
      }
      const respId = generateSafeDocId('cresp');
      await setDoc(doc(db, 'collaborationResponses', respId), {
        listingId: pitchTarget.id,
        listingAuthorUid: pitchTarget.authorUid,
        responderUid: user.uid,
        responderName: profile.displayName,
        responderUsername: profile.username,
        message: sanitizeText(pitchMessage, 1500),
        portfolioLink: sanitizeText(pitchPortfolio, 400),
        status: 'pending',
        createdAt: serverTimestamp(),
      });

      await updateDoc(doc(db, 'collaborationListings', pitchTarget.id), {
        responsesCount: (pitchTarget.responsesCount || 0) + 1,
        updatedAt: serverTimestamp(),
      }).catch(() => null);

      await sendNotification({
        recipientUid: pitchTarget.authorUid,
        type: 'collab_response',
        title: `${profile.displayName} responded to "${pitchTarget.title.slice(0, 60)}"`,
        body: sanitizeText(pitchMessage, 140),
        link: '/community/collaborations',
        targetId: pitchTarget.id,
      });

      setPitchTarget(null);
      setPitchMessage('');
      setPitchPortfolio('');
      setNotice('Collaboration pitch sent privately to listing owner.');
      await loadCollaborations();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to send response.');
    } finally {
      setSubmittingPitch(false);
    }
  };

  const handleListingStatusChange = async (
    listingId: string,
    status: 'open' | 'in_progress' | 'closed',
  ) => {
    await updateDoc(doc(db, 'collaborationListings', listingId), {
      status,
      updatedAt: serverTimestamp(),
    });
    await loadCollaborations();
  };

  const handleResponseDecision = async (
    response: CollaborationResponse,
    status: 'accepted' | 'declined',
  ) => {
    await updateDoc(doc(db, 'collaborationResponses', response.id), { status });
    await sendNotification({
      recipientUid: response.responderUid,
      type: 'collab_response',
      title: `Your collaboration pitch was ${status}`,
      body: 'Open Collaboration Hub to review updated response status.',
      link: '/community/collaborations',
      targetId: response.listingId,
    });
    await loadCollaborations();
  };

  const canPostCollab = Boolean(
    user && isEmailVerified && !isSuspended && myProfile?.communityStatus === 'active',
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 sm:py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          to="/community"
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#475569] dark:text-slate-300 hover:text-[#0078D4] dark:hover:text-[#50B0F0]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Community Home</span>
        </Link>
        {canPostCollab ? (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="min-h-[44px] px-5 py-2.5 rounded-xl fluent-btn-primary text-white text-xs font-semibold inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>Post Collaboration Opportunity</span>
          </button>
        ) : !user ? (
          <Link
            to="/auth"
            className="min-h-[44px] px-5 py-2.5 rounded-xl fluent-btn-primary text-white text-xs font-semibold inline-flex items-center"
          >
            Sign In to Post Brief
          </Link>
        ) : null}
      </div>

      {/* Header */}
      <header className="fluent-card rounded-3xl p-6 sm:p-8 space-y-2">
        <p className="text-xs font-bold uppercase tracking-widest text-[#0078D4] dark:text-[#50B0F0]">
          Kulzbeat Collaboration Hub
        </p>
        <h1 className="font-display font-bold text-2xl sm:text-4xl tracking-tight text-[#1A1A1A] dark:text-[#F5F5F5]">
          Find Producers, Vocalists, Songwriters & Engineers
        </h1>
        <p className="text-sm text-[#475569] dark:text-slate-300 max-w-2xl">
          Advertise creative project briefs or pitch privately to collaborate on upcoming tracks, live sessions, gospel arrangements, Afrobeat records, and sound design projects.
        </p>
      </header>

      {notice && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-700 dark:text-emerald-300 flex items-center justify-between">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <div className="fluent-card rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {['ALL', ...COLLAB_ROLES].map((role) => (
            <button
              key={role}
              type="button"
              onClick={() => setRoleFilter(role)}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                roleFilter === role
                  ? 'fluent-btn-primary text-white'
                  : 'text-[#475569] dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/5'
              }`}
            >
              {role === 'ALL' ? 'All Roles' : `Looking for ${role}`}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            type="search"
            value={genreQuery}
            onChange={(e) => setGenreQuery(e.target.value)}
            placeholder="Filter by genre or keyword..."
            className="px-3.5 py-2 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-xs text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
          />
          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | 'open' | 'in_progress' | 'closed')
            }
            className="px-3 py-2 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-xs text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
          >
            <option value="open">Open Briefs</option>
            <option value="in_progress">In Progress</option>
            <option value="closed">Closed</option>
            <option value="all">All Statuses</option>
          </select>
        </div>
      </div>

      {/* Listings Grid */}
      {loading ? (
        <div className="fluent-card rounded-2xl p-10 text-center text-sm text-[#64748B] dark:text-slate-400">
          Loading collaboration opportunities...
        </div>
      ) : filteredListings.length === 0 ? (
        <div className="fluent-card rounded-2xl p-10 text-center space-y-2">
          <Briefcase className="w-8 h-8 text-[#0078D4] dark:text-[#50B0F0] mx-auto" />
          <p className="font-display font-bold text-lg text-[#1A1A1A] dark:text-[#F5F5F5]">
            No collaboration briefs match this filter
          </p>
          <p className="text-xs text-[#64748B] dark:text-slate-400">
            Post an opportunity or clear your active filters to see all open studio projects.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredListings.map((item) => {
            const isAuthor = Boolean(user && item.authorUid === user.uid);
            const alreadyResponded = mySentResponses.some((r) => r.listingId === item.id);
            return (
              <article
                key={item.id}
                className="fluent-card fluent-card-hover rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#0078D4] dark:text-[#50B0F0]">
                        Seeking {item.seekingRole} · {item.genre} · {item.status.replace('_', ' ')}
                      </p>
                      <h2 className="font-display font-bold text-lg text-[#1A1A1A] dark:text-[#F5F5F5] mt-1">
                        {item.title}
                      </h2>
                    </div>
                    {user && isEmailVerified && !isAuthor && (
                      <button
                        type="button"
                        onClick={() => setReportTarget(item)}
                        aria-label="Report collaboration brief"
                        className="p-1.5 text-[#64748B] dark:text-slate-400 hover:text-red-500"
                      >
                        <Flag className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <p className="text-sm text-[#475569] dark:text-slate-300 leading-relaxed whitespace-pre-line">
                    {item.description}
                  </p>

                  <div className="text-xs text-[#64748B] dark:text-slate-400 space-y-1 pt-1">
                    <p>
                      <strong className="text-[#1A1A1A] dark:text-[#F5F5F5]">Project Type:</strong>{' '}
                      {item.projectType}
                    </p>
                    <p>
                      <strong className="text-[#1A1A1A] dark:text-[#F5F5F5]">Arrangement:</strong>{' '}
                      {item.compensationType}
                      {item.compensationDetails ? ` — ${item.compensationDetails}` : ''}
                    </p>
                    <p>
                      <strong className="text-[#1A1A1A] dark:text-[#F5F5F5]">Contact:</strong>{' '}
                      {item.contactMethod}
                    </p>
                  </div>
                </div>

                <div className="pt-3.5 border-t border-slate-900/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
                  <Link
                    to={`/community/member/${encodeURIComponent(item.authorUsername || item.authorUid)}`}
                    className="text-xs font-semibold text-[#1A1A1A] dark:text-[#F5F5F5] hover:text-[#0078D4] dark:hover:text-[#50B0F0]"
                  >
                    Posted by {item.authorDisplayName} (@{item.authorUsername})
                  </Link>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-[#64748B] dark:text-slate-400 tabular-nums">
                      {item.responsesCount || 0} pitches
                    </span>

                    {isAuthor ? (
                      <>
                        <select
                          value={item.status}
                          onChange={(e) =>
                            void handleListingStatusChange(
                              item.id,
                              e.target.value as 'open' | 'in_progress' | 'closed',
                            )
                          }
                          aria-label="Update listing status"
                          className="px-2.5 py-1.5 rounded-lg bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-xs font-semibold"
                        >
                          <option value="open">Open</option>
                          <option value="in_progress">In Progress</option>
                          <option value="closed">Closed</option>
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            void deleteDoc(doc(db, 'collaborationListings', item.id)).then(
                              loadCollaborations,
                            )
                          }
                          aria-label="Delete collaboration brief"
                          className="p-2 rounded-lg text-red-500 hover:bg-red-500/10"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    ) : isModerator ? (
                      <button
                        type="button"
                        onClick={() =>
                          void deleteDoc(doc(db, 'collaborationListings', item.id)).then(
                            loadCollaborations,
                          )
                        }
                        className="px-3 py-1.5 rounded-lg border border-red-500/30 text-red-500 text-xs font-semibold"
                      >
                        Remove (Mod)
                      </button>
                    ) : null}

                    {!isAuthor && item.status === 'open' && user && isEmailVerified && (
                      <button
                        type="button"
                        disabled={alreadyResponded}
                        onClick={() => setPitchTarget(item)}
                        className="px-4 py-2 rounded-xl fluent-btn-primary text-white disabled:opacity-60 text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{alreadyResponded ? 'Pitch Sent' : 'Pitch Collaboration'}</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Private Collaboration Inbox (For Listing Owners & Responders) */}
      {user && isEmailVerified && (myInboxResponses.length > 0 || mySentResponses.length > 0) && (
        <section className="fluent-card rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-2">
            <Inbox className="w-5 h-5 text-[#0078D4] dark:text-[#50B0F0]" />
            <h2 className="font-display font-bold text-lg text-[#1A1A1A] dark:text-[#F5F5F5]">
              Collaboration Pitch Inbox
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                Received Pitches ({myInboxResponses.length})
              </h3>
              {myInboxResponses.length === 0 ? (
                <p className="text-xs text-[#64748B] dark:text-slate-400">
                  No incoming pitches on your briefs yet.
                </p>
              ) : (
                myInboxResponses.map((resp) => (
                  <div
                    key={resp.id}
                    className="p-4 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/5 dark:border-white/5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        to={`/community/member/${encodeURIComponent(resp.responderUsername)}`}
                        className="text-xs font-bold text-[#1A1A1A] dark:text-[#F5F5F5] hover:text-[#0078D4] dark:hover:text-[#50B0F0]"
                      >
                        {resp.responderName} (@{resp.responderUsername})
                      </Link>
                      <span className="text-[11px] font-bold uppercase text-[#0078D4] dark:text-[#50B0F0]">
                        {resp.status}
                      </span>
                    </div>
                    <p className="text-xs text-[#475569] dark:text-slate-300">{resp.message}</p>
                    {resp.portfolioLink && (
                      <p className="text-[11px] text-[#64748B] dark:text-slate-400 break-all">
                        Link: {resp.portfolioLink}
                      </p>
                    )}
                    {resp.status === 'pending' && (
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => void handleResponseDecision(resp, 'accepted')}
                          className="px-3 py-1.5 rounded-lg fluent-btn-primary text-white text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Accept</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleResponseDecision(resp, 'declined')}
                          className="px-3 py-1.5 rounded-lg border border-slate-900/15 dark:border-white/15 text-xs font-semibold"
                        >
                          Decline
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                Sent Pitches ({mySentResponses.length})
              </h3>
              {mySentResponses.length === 0 ? (
                <p className="text-xs text-[#64748B] dark:text-slate-400">
                  You haven&apos;t sent any collaboration pitches yet.
                </p>
              ) : (
                mySentResponses.map((resp) => (
                  <div
                    key={resp.id}
                    className="p-4 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/5 dark:border-white/5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold">Brief #{resp.listingId.slice(-6)}</span>
                      <span className="text-[11px] font-bold uppercase text-[#0078D4] dark:text-[#50B0F0]">
                        {resp.status}
                      </span>
                    </div>
                    <p className="text-xs text-[#475569] dark:text-slate-300">{resp.message}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      )}

      {/* Create Collaboration Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto fluent-card rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-xl text-[#1A1A1A] dark:text-[#F5F5F5]">
                Post Collaboration Opportunity
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-2 rounded-lg text-[#64748B] dark:text-slate-400 hover:bg-slate-900/5 dark:hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateListing} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400 mb-1">
                    Looking For
                  </label>
                  <select
                    value={seekingRole}
                    onChange={(e) => setSeekingRole(e.target.value as CollaborationRole)}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                  >
                    {COLLAB_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400 mb-1">
                    Genre
                  </label>
                  <input
                    type="text"
                    required
                    value={genre}
                    onChange={(e) => setGenre(e.target.value)}
                    placeholder="Afrobeat, Gospel, R&B..."
                    className="w-full px-3 py-2.5 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400 mb-1">
                  Opportunity Headline
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={160}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Seeking soulful female vocalist for 4-track Afro-Gospel EP"
                  className="w-full px-3 py-2.5 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400 mb-1">
                    Project Scope
                  </label>
                  <input
                    type="text"
                    required
                    value={projectType}
                    onChange={(e) => setProjectType(e.target.value)}
                    placeholder="Single, EP, Film Cue, Mixing..."
                    className="w-full px-3 py-2.5 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400 mb-1">
                    Compensation / Split
                  </label>
                  <select
                    value={compensationType}
                    onChange={(e) => setCompensationType(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                  >
                    {COMPENSATION_TYPES.map((ct) => (
                      <option key={ct} value={ct}>
                        {ct}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400 mb-1">
                  Optional Split / Budget Notes
                </label>
                <input
                  type="text"
                  maxLength={300}
                  value={compensationDetails}
                  onChange={(e) => setCompensationDetails(e.target.value)}
                  placeholder="e.g., 50/50 master + publishing split sheet"
                  className="w-full px-3 py-2.5 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400 mb-1">
                  Preferred Public Contact Instruction
                </label>
                <input
                  type="text"
                  required
                  maxLength={160}
                  value={contactMethod}
                  onChange={(e) => setContactMethod(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400 mb-1">
                  Project Brief & Requirements
                </label>
                <textarea
                  rows={4}
                  required
                  minLength={10}
                  maxLength={COMMUNITY_LIMITS.collabDescMax}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe tempo/vibe, sonic references, deliverables, and timeline..."
                  className="w-full px-3 py-2.5 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
                />
              </div>

              {formError && <p className="text-xs text-red-500">{formError}</p>}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-900/10 dark:border-white/10 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingListing}
                  className="px-5 py-2.5 rounded-xl fluent-btn-primary text-white text-xs font-semibold"
                >
                  {submittingListing ? 'Posting...' : 'Publish Brief'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Pitch Modal */}
      {pitchTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md fluent-card rounded-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display font-bold text-lg text-[#1A1A1A] dark:text-[#F5F5F5]">
                  Pitch Collaboration
                </h2>
                <p className="text-xs text-[#64748B] dark:text-slate-400">
                  Private message to {pitchTarget.authorDisplayName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPitchTarget(null)}
                className="p-1.5 rounded-lg text-[#64748B] dark:text-slate-400 hover:bg-slate-900/5 dark:hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSendPitch} className="space-y-3">
              <textarea
                rows={4}
                required
                minLength={5}
                maxLength={1500}
                value={pitchMessage}
                onChange={(e) => setPitchMessage(e.target.value)}
                placeholder="Introduce your role, relevant credits, and how you'd approach this session..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
              <input
                type="url"
                maxLength={400}
                value={pitchPortfolio}
                onChange={(e) => setPitchPortfolio(e.target.value)}
                placeholder="Optional portfolio or demo link (https://...)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F3F6FA] dark:bg-[#1C1C1C] border border-slate-900/10 dark:border-white/10 text-sm text-[#1A1A1A] dark:text-[#F5F5F5] focus:border-[#0078D4] dark:focus:border-[#50B0F0] focus:outline-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPitchTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-900/10 dark:border-white/10 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingPitch}
                  className="px-4 py-2 rounded-xl fluent-btn-primary text-white text-xs font-semibold"
                >
                  {submittingPitch ? 'Sending...' : 'Send Private Pitch'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {reportTarget && (
        <CommunityReportModal
          targetType="collaboration"
          targetId={reportTarget.id}
          targetAuthorUid={reportTarget.authorUid}
          targetLabel={reportTarget.title}
          onClose={() => setReportTarget(null)}
        />
      )}
    </div>
  );
};
