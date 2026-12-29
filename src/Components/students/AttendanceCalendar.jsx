import React, { useMemo, useState } from 'react';

const STATUS = {
  present: { label: 'Present', short: 'P', tone: 'bg-green-100 text-green-800 border-green-200' },
  absent: { label: 'Absent', short: 'A', tone: 'bg-red-100 text-red-800 border-red-200' },
  late: { label: 'Late', short: 'L', tone: 'bg-amber-100 text-amber-800 border-amber-200' },
  leave: { label: 'Leave', short: 'Lv', tone: 'bg-purple-100 text-purple-800 border-purple-200' },
  offday: { label: 'Off day', short: 'Off', tone: 'bg-slate-100 text-slate-600 border-slate-200' },
  pending: { label: 'Fee pending', short: 'Fee', tone: 'bg-orange-100 text-orange-800 border-orange-200' },
};
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// Calendar days are local; toISOString would shift them to UTC.
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const monthKey = (isoDate) => isoDate.slice(0, 7);
const firstOf = (key) => new Date(`${key}-01T00:00:00`);
const monthName = (key, style) => firstOf(key).toLocaleDateString('en-GB', { month: style, year: 'numeric' });

export default function AttendanceCalendar({ records, joinedDate, endDate, fallbackBatch }) {
  const today = iso(new Date());

  const { byDay, months, unmarked, due } = useMemo(() => {
    const map = new Map();
    records.forEach((r) => {
      if (r.session_date) map.set(r.session_date, [...(map.get(r.session_date) || []), r]);
    });
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const lastDue = endDate && endDate < iso(yesterday) ? endDate : iso(yesterday);
    const isDue = (date) => Boolean(joinedDate) && date >= joinedDate && date <= lastDue;

    const dates = [...map.keys(), joinedDate, today].filter(Boolean).sort();
    const keys = [];
    const counts = {};
    for (const d = firstOf(monthKey(dates[0])); monthKey(iso(d)) <= monthKey(dates.at(-1)); d.setDate(d.getDate() + 1)) {
      const date = iso(d);
      const key = monthKey(date);
      if (keys.at(-1) !== key) keys.push(key);
      if (isDue(date) && !map.has(date) && d.getDay() !== 0) counts[key] = (counts[key] || 0) + 1;
    }
    return { byDay: map, months: keys, unmarked: counts, due: isDue };
  }, [records, joinedDate, endDate, today]);

  const [chosen, setChosen] = useState(null);
  const month = chosen && months.includes(chosen) ? chosen : monthKey(today);

  const first = firstOf(month);
  const length = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const blanks = (first.getDay() + 6) % 7;

  const classes = [...new Set(records
    .filter((r) => r.session_date && monthKey(r.session_date) === month)
    .map((r) => `${r.batch_name || fallbackBatch || ''} ${r.grade_code || ''}`.trim()))].sort();

  const renderDay = (number) => {
    const d = new Date(first.getFullYear(), first.getMonth(), number);
    const date = iso(d);
    const marks = byDay.get(date) || [];
    const name = `${number} ${d.toLocaleDateString('en-GB', { month: 'long' })}`;
    const entries = marks.map((r) => ({
      id: r.id,
      style: STATUS[r.status] || STATUS.pending,
      batch: r.batch_name || fallbackBatch || '',
      level: r.grade_code || '',
    }));
    const offDay = !marks.length && due(date) && d.getDay() === 0;
    const missing = !marks.length && due(date) && !offDay;

    let summary = entries.map((e) => `${e.style.label}, ${`${e.batch} ${e.level}`.trim()}`).join('; ');
    if (marks.length > 1) summary = `Marked twice. ${summary}`;
    if (!marks.length) summary = missing ? 'Not marked' : offDay ? 'Off day' : 'No entry due';

    return (
      <li
        key={date}
        aria-label={`${name}: ${summary}`}
        className={`min-h-16 sm:min-h-24 min-w-0 rounded-lg border p-1 sm:p-2 flex flex-col gap-1 ${
          missing ? 'border-2 border-dashed border-red-500 bg-red-50'
            : marks.length > 1 ? 'border-2 border-amber-500 bg-white'
              : 'border-gray-100 bg-white'
        }`}
      >
        <span aria-hidden="true" className={`text-xs font-bold ${date === today ? 'self-start rounded-full bg-indigo-600 px-1.5 text-white' : 'text-gray-500'}`}>
          {number}
        </span>
        {entries.map((e) => (
          <span key={e.id} aria-hidden="true" className={`rounded-md border px-1 py-0.5 sm:px-1.5 ${e.style.tone}`}>
            <span className="block text-xs font-bold">
              <span className="sm:hidden">{e.style.short} {e.level}</span>
              <span className="hidden sm:inline">{e.style.label}</span>
            </span>
            <span className="hidden sm:block truncate text-[11px] opacity-80">{`${e.batch} ${e.level}`}</span>
          </span>
        ))}
        {missing && <span aria-hidden="true" className="text-[9px] sm:text-xs font-bold text-red-700 leading-tight">Not marked</span>}
        {offDay && <span aria-hidden="true" className="text-[11px] sm:text-xs text-gray-400">Off day</span>}
      </li>
    );
  };

  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-4">
        {months.map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setChosen(key)}
            aria-pressed={key === month}
            aria-label={`${monthName(key, 'short')}${unmarked[key] ? `, ${unmarked[key]} not marked` : ''}`}
            className={`shrink-0 flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-indigo-600 ${
              key === month ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-gray-200 bg-white text-gray-600 hover:bg-slate-50'
            }`}
          >
            {monthName(key, 'short')}
            {unmarked[key] > 0 && <span className="rounded-full bg-red-600 px-1.5 text-xs font-bold text-white">{unmarked[key]}</span>}
          </button>
        ))}
      </div>

      <h4 className="text-base font-bold text-gray-900 mb-1">{monthName(month, 'long')}</h4>
      <p className="text-sm text-gray-500 mb-3">
        {unmarked[month] ? `${unmarked[month]} working days not marked.` : 'No unmarked working days.'}
      </p>

      {/* Phone cells only have room for the level, so name the batches here. */}
      {classes.length > 0 && <p className="sm:hidden text-sm text-gray-500 mb-3">Classes: {classes.join(', ')}</p>}

      <div aria-hidden="true" className="grid grid-cols-7 gap-1 sm:gap-2 mb-1 text-center text-xs font-semibold text-gray-500">
        {WEEKDAYS.map((w) => <span key={w}>{w}</span>)}
      </div>
      <ul className="grid grid-cols-7 gap-1 sm:gap-2">
        {Array.from({ length: blanks }, (_, i) => <li key={`blank-${i}`} aria-hidden="true" />)}
        {Array.from({ length }, (_, i) => renderDay(i + 1))}
      </ul>
    </div>
  );
}
