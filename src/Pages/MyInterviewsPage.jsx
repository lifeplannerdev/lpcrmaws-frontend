import React, { useCallback } from 'react';
import { CalendarClock, FileText, Phone } from 'lucide-react';
import toast from 'react-hot-toast';
import FeedbackForm from '../Components/candidates/FeedbackForm';
import InterviewFacts from '../Components/candidates/InterviewFacts';
import { EmptyPanel, ErrorPanel, Page, RowsSkeleton, StageBadge, panelClass } from '../Components/candidates/parts';
import { isSafeUrl, secondaryButtonClass } from '../Components/handover/itemTypes';
import { useAuth } from '../context/AuthContext';
import { useCandidatesApi } from '../hooks/useCandidatesApi';
import { useLoad } from '../hooks/useLoad';

export default function MyInterviewsPage() {
  const api = useCandidatesApi();
  const { user } = useAuth();
  const { data, error, reload } = useLoad(useCallback(() => api.myInterviews(), [api]));

  const send = async (interview, values) => {
    try {
      await api.sendFeedback(interview.id, values);
    } catch (err) {
      if (err.lost) reload();
      throw err;
    }
    toast.success('Feedback saved');
    reload();
  };

  return (
    <Page title="My interviews" icon={CalendarClock} subtitle="Candidates you were asked to interview. Times are India time.">
      {error && <div className="mb-4"><ErrorPanel title="Could not load your interviews." error={error} onRetry={reload} /></div>}
      {!error && !data && <RowsSkeleton rows={3} label="Loading interviews" />}
      {data?.results.length === 0 && (
        <EmptyPanel icon={CalendarClock} title="No interviews assigned to you" text="You get a notification when someone adds you to one." />
      )}
      <ul className="space-y-4">
        {data?.results.map((i) => {
          const { candidate: c } = i;
          return (
            <li key={i.id} className={`${panelClass} p-4 sm:p-6`}>
              <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold text-gray-900 break-words">{c.name}</h2>
                  <p className="text-sm text-gray-600 break-words">{c.position_applied}</p>
                </div>
                <StageBadge stage={c.stage} />
              </div>
              <InterviewFacts interview={i} />
              <div className="mt-3 flex flex-wrap gap-2">
                {c.phone && <a href={`tel:${c.phone}`} className={secondaryButtonClass}><Phone size={16} aria-hidden="true" /> {c.phone}</a>}
                {isSafeUrl(c.resume_url) && (
                  <a href={c.resume_url} target="_blank" rel="noopener noreferrer" className={secondaryButtonClass}><FileText size={16} aria-hidden="true" /> Resume</a>
                )}
              </div>
              {i.can?.feedback && i.status !== 'cancelled' && (
                <FeedbackForm interviewId={i.id} own={i.feedback.find((f) => f.user === user?.id)} onSubmit={(values) => send(i, values)} />
              )}
            </li>
          );
        })}
      </ul>
    </Page>
  );
}
