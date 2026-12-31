import React, { useCallback, useState } from 'react';
import { addWeeks, format, parseISO, startOfWeek } from 'date-fns';
import { ChevronLeft, ChevronRight, PenLine, Plus, Repeat } from 'lucide-react';
import { primaryButtonClass, secondaryButtonClass } from '../../Components/handover/itemTypes';
import { EmptyPanel, ErrorPanel, Page, RowsSkeleton } from '../../Components/candidates/parts';
import WeekGrid, { TaskCell } from '../../Components/contentTasks/WeekGrid';
import TaskDialog from '../../Components/contentTasks/TaskDialog';
import AddTaskDialog from '../../Components/contentTasks/AddTaskDialog';
import RepeatingDialog from '../../Components/contentTasks/RepeatingDialog';
import { useAuth } from '../../context/AuthContext';
import { useContentTasksApi } from '../../hooks/useContentTasksApi';
import { useLoad } from '../../hooks/useLoad';

const monday = (date) => format(startOfWeek(date, { weekStartsOn: 1 }), 'yyyy-MM-dd');

const summaryOf = (tasks, manage) => {
  const count = (status) => tasks.filter((t) => t.status === status).length;
  const waiting = count('SUBMITTED');
  const changes = count('CHANGES');
  return [
    `${count('APPROVED')} of ${tasks.length} approved`,
    waiting && `${waiting} ${manage ? 'to review' : 'waiting for review'}`,
    changes && `${changes} sent back`,
  ].filter(Boolean).join(', ');
};

export default function ContentTasksPage() {
  const api = useContentTasksApi();
  const { user } = useAuth();
  const [weekStart, setWeekStart] = useState(() => monday(new Date()));
  const { data, error, loading, reload, setData } = useLoad(useCallback(() => api.week(weekStart), [api, weekStart]));
  const [open, setOpen] = useState(null);
  const [adding, setAdding] = useState(false);
  const [repeating, setRepeating] = useState(false);

  // The previous week's answer stays up, dimmed, while the next one loads.
  const manage = Boolean(data?.can?.manage);
  const shown = data?.week_start || weekStart;
  const move = (weeks) => setWeekStart(monday(addWeeks(parseISO(weekStart), weeks)));

  // A saved draft comes back with the dialog still open; anything else closes it.
  const changed = (task) => {
    if (task) {
      const swap = (list) => list.map((t) => (t.id === task.id ? task : t));
      setData((old) => ({ ...old, tasks: swap(old.tasks), earlier: swap(old.earlier) }));
      setOpen(task);
    } else {
      setOpen(null);
    }
    reload();
  };

  const actions = manage && (
    <>
      <button type="button" onClick={() => setRepeating(true)} className={secondaryButtonClass}><Repeat size={16} aria-hidden="true" /> Repeating tasks</button>
      <button type="button" onClick={() => setAdding(true)} className={primaryButtonClass}><Plus size={16} aria-hidden="true" /> Add task</button>
    </>
  );

  return (
    <Page title="Processing weekly tasks" icon={PenLine} subtitle="Research and writing for posters, reels and podcasts." actions={actions}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Previous week" onClick={() => move(-1)} className={secondaryButtonClass}><ChevronLeft size={16} aria-hidden="true" /></button>
          <p className="font-semibold text-gray-900 tabular-nums" aria-live="polite">
            {format(parseISO(shown), 'd MMM')} to {format(addWeeks(parseISO(shown), 1).getTime() - 86400000, 'd MMM yyyy')}
          </p>
          <button type="button" aria-label="Next week" onClick={() => move(1)} className={secondaryButtonClass}><ChevronRight size={16} aria-hidden="true" /></button>
          {weekStart !== monday(new Date()) && (
            <button type="button" onClick={() => setWeekStart(monday(new Date()))} className={secondaryButtonClass}>This week</button>
          )}
        </div>
        {data?.tasks.length > 0 && <p className="text-sm text-gray-600">{summaryOf(data.tasks, manage)}</p>}
      </div>

      {error && <ErrorPanel title="Could not load tasks." error={error} onRetry={reload} />}
      {!error && !data && <RowsSkeleton rows={3} label="Loading tasks" />}
      {data && (
        <div aria-busy={loading} className={`space-y-6 transition-opacity ${loading ? 'opacity-60' : ''}`}>
          {data.tasks.length > 0 ? (
            <WeekGrid
              weekStart={data.week_start}
              today={data.today}
              tasks={data.tasks}
              peopleIds={manage ? new Set(data.people.map((p) => p.id)) : null}
              onOpen={setOpen}
            />
          ) : (
            <EmptyPanel icon={PenLine} title="No tasks in this week" text={manage ? 'Add a task, or set up what repeats every week.' : 'Nothing is assigned to you.'} />
          )}
          {data.earlier.length > 0 && (
            <section aria-labelledby="earlier-title">
              <h2 id="earlier-title" className="mb-2 font-semibold text-gray-900">Still open from earlier</h2>
              <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {data.earlier.map((task) => <li key={task.id}><TaskCell task={task} onOpen={setOpen} showDate /></li>)}
              </ul>
            </section>
          )}
        </div>
      )}

      {open && (
        <TaskDialog key={`${open.id}-${open.status}`} task={open} userId={user?.id} manage={manage} people={data.people} api={api} onClose={() => setOpen(null)} onChanged={changed} />
      )}
      {adding && (
        <AddTaskDialog
          date={monday(parseISO(data.today)) === data.week_start ? data.today : data.week_start}
          people={data.people}
          api={api}
          onClose={() => setAdding(false)}
          onAdded={() => { setAdding(false); reload(); }}
        />
      )}
      {repeating && <RepeatingDialog people={data.people} api={api} onClose={() => setRepeating(false)} onChanged={reload} />}
    </Page>
  );
}
