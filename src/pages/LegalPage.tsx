import React from 'react';
import { Link } from 'react-router-dom';
import { useSiteData } from '../contexts/SiteDataContext';

export const LegalPage: React.FC<{ type: 'privacy' | 'terms' }> = ({ type }) => {
  const { settings } = useSiteData();

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-8 py-10 sm:py-14">
      <div className="fluent-card rounded-2xl p-6 sm:p-10 space-y-6">
        <p className="text-xs font-mono uppercase tracking-widest text-[#0078D4] dark:text-[#50B0F0]">
          {settings.companyName}
        </p>
        <h1 className="font-display font-extrabold text-3xl tracking-tight text-[#1A1A1A] dark:text-[#F5F5F5]">
          {type === 'privacy' ? 'Privacy Policy' : 'Terms of Use'}
        </h1>

        {type === 'privacy' ? (
          <div className="space-y-4 text-sm sm:text-base text-[#475569] dark:text-slate-300 leading-relaxed">
            <p>
              {settings.companyName} respects client and visitor privacy. Information submitted through our project booking system or licensing enquiry forms (such as your name, email address, phone number, and project brief) is stored securely in Cloud Firestore and accessed strictly by authorized studio administrators.
            </p>
            <p>
              Private booking details, internal studio notes, and client reference materials are never exposed publicly or cached in public offline storage.
            </p>
            <p>
              Theme preference (Dark or Light mode) is stored locally in your browser via <code>localStorage</code> solely to remember your display preference.
            </p>
            <p>
              For data access or deletion requests, contact us at{' '}
              <a
                href={`mailto:${settings.contactEmail}`}
                className="text-[#0078D4] dark:text-[#50B0F0] hover:underline font-medium"
              >
                {settings.contactEmail}
              </a>
              .
            </p>
          </div>
        ) : (
          <div className="space-y-4 text-sm sm:text-base text-[#475569] dark:text-slate-300 leading-relaxed">
            <p>
              Audio previews hosted on the {settings.companyName} catalogue are provided strictly for audition and discovery purposes. Playback of a public preview does not grant commercial, distribution, or synchronization rights.
            </p>
            <p>
              Proposed licensing categories (Personal Use, Non-Exclusive Commercial Use, Exclusive Licensing, and Custom Licensing) require formal review and written agreement issued by {settings.companyName}.
            </p>
            <p>
              Submitting a studio booking request does not automatically confirm studio availability; dates remain provisional until reviewed and approved by an authorized administrator.
            </p>
          </div>
        )}

        <div className="pt-4 border-t border-slate-900/5 dark:border-white/10">
          <Link
            to="/"
            className="text-xs font-semibold text-[#0078D4] dark:text-[#50B0F0] hover:underline"
          >
            Return to Home
          </Link>
        </div>
      </div>
    </div>
  );
};
