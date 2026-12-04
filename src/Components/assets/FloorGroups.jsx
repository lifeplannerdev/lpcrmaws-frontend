import React from 'react';
import { Layers, Layers3 } from 'lucide-react';
import { groupByFloor } from './assetHelpers';

// Room list for the space tree. Shows floor headings only when the branch uses floors.
export default function FloorGroups({ rooms, selectedId, onSelect, getCount, muted = false }) {
  const groups = groupByFloor(rooms);
  const showHeadings = groups.length > 1 || groups[0]?.key !== 'none';
  return (
    <div className="space-y-3">
      {groups.map((group) => (
        <div key={group.key} role="group" aria-label={showHeadings ? group.name : undefined}>
          {showHeadings && (
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-gray-500 mb-1.5">
              <Layers3 className="w-3.5 h-3.5" aria-hidden="true" />
              {group.name}
            </p>
          )}
          <div className="space-y-1.5">
            {group.rooms.map((room) => {
              const selected = Number(selectedId) === Number(room.id);
              return (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => onSelect(room.id)}
                  aria-pressed={selected}
                  className={`w-full text-left px-3 py-2 min-h-[40px] rounded-xl transition-all flex items-center justify-between gap-2 text-xs font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-1 ${
                    selected ? 'bg-indigo-600 text-white shadow-md' : 'bg-white hover:bg-gray-100 text-gray-700 border border-gray-200/60'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Layers className={`w-3.5 h-3.5 shrink-0 ${selected ? 'text-white' : muted ? 'text-gray-400' : 'text-indigo-500'}`} aria-hidden="true" />
                    <span className="truncate font-semibold">{room.name}</span>
                  </span>
                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${selected ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-600'}`}>
                    {getCount(room.id)} Assets
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
