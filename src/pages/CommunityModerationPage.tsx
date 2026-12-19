import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useCommunity } from '../contexts/CommunityContext';
import { AdminCommunityTab } from './admin/AdminCommunityTab';

export const CommunityModerationPage: React.FC = () => {
  const { authReady, user } = useAuth();
  const { isModerator } = useCommunity();

  if (!authReady) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-16 text-center text-sm text-[#64748B] dark:text-slate-400">
        Verifying moderator permissions...
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/community"
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#475569] dark:text-slate-300 hover:text-[#0078D4] dark:hover:text-[#50B0F0]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Community</span>
        </Link>
        {!user && (
          <Link
            to="/auth"
            className="px-4 py-2 rounded-xl fluent-btn-primary text-white text-xs font-semibold"
          >
            Sign In
          </Link>
        )}
      </div>

      <header className="fluent-card rounded-2xl p-6 flex items-center gap-3">
        <ShieldCheck className="w-6 h-6 text-[#0078D4] dark:text-[#50B0F0]" />
        <div>
          <h1 className="font-display font-bold text-2xl text-[#1A1A1A] dark:text-[#F5F5F5]">
            Community Moderation Desk
          </h1>
          <p className="text-xs text-[#64748B] dark:text-slate-400">
            {isModerator
              ? 'Review member reports, manage official announcements, and enforce community standards.'
              : 'Restricted to authorized Kulzbeat Community Moderators and Administrators.'}
          </p>
        </div>
      </header>

      <AdminCommunityTab />
    </div>
  );
};
