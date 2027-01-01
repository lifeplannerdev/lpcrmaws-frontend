import React from 'react';
import { addDays, format, parseISO } from 'date-fns';
import { focusRing, panelClass } from '../candidates/parts';
import { STATUS } from './constants';

// Monday to Friday always; a weekend day only when something is due on it.
const daysOf = (weekStart, tasks) =>
  Array.from({ length: 7 }, (_, i) => format(addDays(parseISO(weekStart), i), 'yyyy-MM-dd'))
    .filter((day, i) => i < 5 || tasks.some((t) => t.date === day));

// One row per repeating task and writer, so a week reads across like a content calendar.
const rowsOf = (tasks) => {
  const rows = new Map();
  tasks.forEach((task) => {
    const key = `${task.template ?? `one-${task.id}`}-${task.assignee ?? 'nobody'}`;
    if (!rows.has(key)) rows.set(key, { key, title: task.title, assignee: task.assignee, writer: task.assignee_name, days: {} });
    rows.get(key).days[task.date] = task;
  });
  return [...rows.values()];
};

export function TaskCell({ task, onOpen, showDate = false }) {
  const status = STATUS[task.status];
  const day = format(parseISO(task.date), 'EEE d MMM');
  return (
    <button
      type="button"
      onClick={() => onOpen(task)}
      aria-label={`${task.title}, ${task.assignee_name || 'no writer'}, ${day}, ${status.label}`}
      className={`w-full h-full min-h-[4.5rem] text-left rounded-lg border px-3 py-2 hover:border-indigo-400 transition-colors ${status.cell} ${focusRing}`}
    >
      <span className={`block text-xs font-medium text-gray-500 ${showDate ? '' : 'md:hidden'}`}>{day}</span>
      <span className="block text-sm font-semibold text-gray-900 line-clamp-2 break-words">
        {task.topic || (showDate ? task.title : 'No topic yet')}
      </span>
      <span className={`block text-xs ${status.text}`}>
        {status.label}
        {task.is_overdue && <span className="font-semibold text-red-700">, overdue</span>}
      </span>
    </button>
  );
}

export default function WeekGrid({ weekStart, today, tasks, peopleIds, onOpen }) {
  const days = daysOf(weekStart, tasks);
  const columns = { '--days': days.length };
  const grid = 'md:grid md:grid-cols-[13rem_repeat(var(--days),minmax(0,1fr))] md:gap-2';

  return (
    <div className={`${panelClass} p-3`} style={columns}>
      <div className={`hidden ${grid} pb-2`} aria-hidden="true">
        <span />
        {days.map((day) => (
          <span key={day} className={`px-3 py-1 rounded-lg text-sm font-semibold ${day === today ? 'bg-indigo-600 text-white' : 'text-gray-700'}`}>
            {format(parseISO(day), 'EEE d')}
          </span>
        ))}
      </div>
      <ul className="divide-y divide-gray-100">
        {rowsOf(tasks).map((row) => (
          <li key={row.key} className={`${grid} py-2`}>
            <div className="mb-2 md:mb-0 md:py-2 min-w-0">
              <h2 className="text-sm font-semibold text-gray-900 break-words">{row.title}</h2>
              <p className="text-sm text-gray-600">{row.writer || 'No writer yet'}</p>
              {peopleIds && row.assignee && !peopleIds.has(row.assignee) && (
                <p className="text-xs font-medium text-red-700">Has no access to this page yet</p>
              )}
            </div>
            {days.map((day) => (
              <div key={day} className={row.days[day] ? 'mb-2 md:mb-0' : 'hidden md:block'}>
                {row.days[day] && <TaskCell task={row.days[day]} onOpen={onOpen} />}
              </div>
            ))}
          </li>
        ))}
      </ul>
    </div>
  );
}
