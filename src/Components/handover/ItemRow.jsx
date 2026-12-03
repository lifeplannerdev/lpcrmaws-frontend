import React from 'react';
import { Pencil } from 'lucide-react';
import { ITEM_TYPES, STATUS_STYLES, itemDetail } from './itemTypes';

export default function ItemRow({ item, canManage = false, onEdit }) {
  const type = ITEM_TYPES[item.item_type] || ITEM_TYPES.NOTE;
  const Icon = type.icon;
  const status = STATUS_STYLES[item.status] || STATUS_STYLES.ACTIVE;
  const detail = itemDetail(item);

  return (
    <li className="flex items-start gap-3 py-3 px-1">
      <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600 shrink-0" aria-hidden="true">
        <Icon size={18} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="font-medium text-gray-900 break-words">{item.title}</p>
          <span
            className={`text-xs font-medium px-2 py-0.5 rounded-full border ${status.className}`}
          >
            {status.label}
          </span>
        </div>
        {item.item_type === 'FILE' && item.file_url ? (
          <a
            href={item.file_url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm text-indigo-700 underline break-all focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded"
          >
            Open file
          </a>
        ) : item.item_type === 'LINK' && item.url ? (
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm text-indigo-700 underline break-all focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded"
          >
            {item.url}
          </a>
        ) : detail ? (
          <p className="text-sm text-gray-600 break-words line-clamp-2">{detail}</p>
        ) : null}
      </div>
      {canManage && (
        <button
          type="button"
          onClick={() => onEdit?.(item)}
          aria-label={`Edit ${item.title}`}
          className="p-2.5 min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-gray-500 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          <Pencil size={16} aria-hidden="true" />
        </button>
      )}
    </li>
  );
}
