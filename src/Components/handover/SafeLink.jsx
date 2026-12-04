import React from 'react';
import { isSafeUrl } from './itemTypes';

// Opens http(s) URLs in a new tab; any other scheme (javascript:, data:, ...) is shown as plain text.
export default function SafeLink({ href, children }) {
  if (!isSafeUrl(href)) return <span className="text-sm text-gray-600 break-all">{href}</span>;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-sm text-indigo-700 underline break-all focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded"
    >
      {children}
    </a>
  );
}
