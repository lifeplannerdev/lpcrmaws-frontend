import React from 'react';
import { STATUS_META, smallRed } from './assetHelpers';

export function StatusChip({ status }) {
  const meta = STATUS_META[status];
  if (!meta) return null;
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${meta.className}`}>
      {meta.label}
    </span>
  );
}

export function QuantityChip({ quantity }) {
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border bg-gray-50 text-gray-700 border-gray-200 whitespace-nowrap">
      Qty {quantity ?? 1}
    </span>
  );
}

export function ErrorBanner({ message, onRetry }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 p-4 rounded-xl border border-red-200 bg-red-50 text-sm text-red-800">
      <span className="flex-1 min-w-[12rem]">{message}</span>
      {onRetry && (
        <button type="button" onClick={onRetry} className={smallRed}>
          Try again
        </button>
      )}
    </div>
  );
}
