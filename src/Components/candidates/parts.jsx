import React from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Loader2 } from 'lucide-react';
import Navbar from '../layouts/Navbar';
import { primaryButtonClass, secondaryButtonClass } from '../handover/itemTypes';
import { stageOf } from './stages';

export const panelClass = 'bg-white rounded-xl border border-gray-100 shadow-sm';
export const focusRing = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500';

// `onBack` may return false to stay on the page.
export function Page({ title, subtitle, icon, back, onBack, actions, children }) {
  return (
    <div className="min-h-screen bg-gray-50 pb-12">
      <Navbar />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {back && (
          <Link to={back} onClick={(e) => { if (onBack && !onBack()) e.preventDefault(); }} className={`inline-flex items-center gap-2 min-h-[44px] mb-2 text-sm font-medium text-gray-600 hover:text-indigo-700 rounded-lg ${focusRing}`}>
            <ArrowLeft size={16} aria-hidden="true" /> Candidates
          </Link>
        )}
        {title && (
          <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 flex items-center gap-3">
                {icon && React.createElement(icon, { className: 'h-7 w-7 text-indigo-600 shrink-0', 'aria-hidden': true })}
                {title}
              </h1>
              {subtitle && <p className="mt-1 text-sm text-gray-600 max-w-2xl">{subtitle}</p>}
            </div>
            {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
          </header>
        )}
        {children}
      </main>
    </div>
  );
}

export function StageBadge({ stage }) {
  const { label, badge } = stageOf(stage);
  return <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${badge}`}>{label}</span>;
}

export function ErrorPanel({ title, error, onRetry, children }) {
  return (
    <div role="alert" className="flex items-start gap-3 text-red-800 bg-red-50 border border-red-200 rounded-xl p-4">
      <AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        <p className="font-medium">{title}</p>
        {error && <p className="text-sm">{error.message}</p>}
        {(onRetry || children) && (
          <div className="mt-3 flex flex-wrap gap-2">
            {onRetry && <button type="button" onClick={onRetry} className={secondaryButtonClass}>Try again</button>}
            {children}
          </div>
        )}
      </div>
    </div>
  );
}

export function EmptyPanel({ icon, title, text, children }) {
  return (
    <div className={`${panelClass} py-12 px-4 text-center`}>
      {React.createElement(icon, { className: 'mx-auto h-12 w-12 text-gray-300 mb-3', 'aria-hidden': true })}
      <p className="font-medium text-gray-800">{title}</p>
      {text && <p className="mt-1 text-sm text-gray-600 max-w-md mx-auto">{text}</p>}
      {children && <div className="mt-4 flex justify-center">{children}</div>}
    </div>
  );
}

const bar = 'bg-gray-200 rounded';

export function RowsSkeleton({ rows = 6, label }) {
  return (
    <div role="status" aria-label={label} className={`${panelClass} divide-y divide-gray-100 motion-safe:animate-pulse`}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="p-4 flex items-center justify-between gap-4">
          <div className="space-y-2 flex-1">
            <div className={`${bar} h-4 w-40 max-w-full`} />
            <div className={`${bar} h-3 w-56 max-w-full`} />
          </div>
          <div className={`${bar} h-6 w-20 rounded-full`} />
        </div>
      ))}
    </div>
  );
}

export function PageSkeleton({ label }) {
  return (
    <div role="status" aria-label={label} className="motion-safe:animate-pulse space-y-6">
      <div className={`${panelClass} p-6 space-y-3`}>
        <div className={`${bar} h-7 w-56 max-w-full`} />
        <div className={`${bar} h-4 w-40`} />
        <div className={`${bar} h-11 w-full`} />
      </div>
      <div className="grid lg:grid-cols-3 gap-6">
        <div className={`${panelClass} lg:col-span-2 h-64`} />
        <div className={`${panelClass} h-64`} />
      </div>
    </div>
  );
}

export function FormMessage({ children }) {
  if (!children) return null;
  return <p role="alert" className="text-sm text-red-800 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{children}</p>;
}

export function DialogButtons({ saving, label, savingLabel, onCancel, danger = false, blocked = false }) {
  const danger600 = primaryButtonClass.replace('bg-indigo-600 hover:bg-indigo-700', 'bg-red-600 hover:bg-red-700');
  // The answer to adding something was lost: it cannot be sent again from here.
  if (blocked) {
    return (
      <div className="flex justify-end pt-2">
        <button type="button" onClick={onCancel} className={primaryButtonClass}>Close and check</button>
      </div>
    );
  }
  return (
    <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
      <button type="button" onClick={onCancel} disabled={saving} className={secondaryButtonClass}>Cancel</button>
      <button type="submit" disabled={saving} className={danger ? danger600 : primaryButtonClass}>
        {saving && <Loader2 size={16} className="motion-safe:animate-spin" aria-hidden="true" />}
        {saving ? savingLabel : label}
      </button>
    </div>
  );
}

export function PageLoadFailed() {
  return (
    <Page>
      <ErrorPanel title="This page did not load" error={{ message: 'The connection dropped, or the site was just updated.' }}>
        <button type="button" onClick={() => window.location.reload()} className={secondaryButtonClass}>Reload page</button>
      </ErrorPanel>
    </Page>
  );
}
