export const STATUS_META = {
  IN_USE: { label: 'In use', className: 'bg-blue-50 text-blue-700 border-blue-200' },
  IN_POOL: { label: 'Unassigned pool', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  NEEDS_VERIFICATION: { label: 'Needs verification', className: 'bg-amber-50 text-amber-800 border-amber-300' },
  RETIRED: { label: 'Retired', className: 'bg-gray-100 text-gray-600 border-gray-300' },
};

export const LOG_ACTIONS = [
  ['CREATED', 'Created'],
  ['EDITED', 'Edited'],
  ['MOVED', 'Moved'],
  ['ASSIGNED', 'Assigned'],
  ['RETURNED', 'Returned'],
  ['POOLED', 'Pooled'],
  ['RETIRED', 'Retired'],
  ['QTY_CHANGED', 'Quantity changed'],
  ['IMPORTED', 'Imported'],
  ['DELETED', 'Deleted'],
];

export const NO_RECIPIENT_REASONS = [
  ['EMPLOYEE_LEFT', 'Employee left'],
  ['NO_SUCCESSOR', 'No successor'],
  ['SPARE', 'Spare or unused'],
  ['OTHER', 'Other'],
];

export const personName = (u) => {
  if (!u) return '';
  return (
    u.full_name ||
    `${u.first_name || ''} ${u.last_name || ''}`.trim() ||
    u.name ||
    u.username ||
    `User ${u.id}`
  );
};

// Prefer the category's `tracking`. The quantity > 1 fallback is only for old payloads
// that do not carry `category_details.tracking`.
export const isBulk = (asset) => {
  const tracking = asset?.category_details?.tracking;
  if (tracking) return tracking === 'BULK';
  return Number(asset?.quantity) > 1;
};

export const assetQuantity = (asset) => {
  const n = Number(asset?.quantity);
  return Number.isFinite(n) && n > 0 ? n : 1;
};

export const smallButton =
  'inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[32px] rounded-lg text-xs font-semibold border focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-1 transition-colors';
export const smallIndigo = `${smallButton} bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100`;
export const smallNeutral = `${smallButton} bg-white text-gray-700 border-gray-200 hover:bg-gray-50`;
export const smallRed = `${smallButton} bg-red-50 text-red-700 border-red-200 hover:bg-red-100`;
export const smallGreen = `${smallButton} bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100`;

const floorLabel = (room) => room.floor_details?.name || room.floor_name || 'No floor';
const floorLevel = (room) => room.floor_details?.level ?? Number.MAX_SAFE_INTEGER;

// Rooms grouped by branch, then floor, for a <select>.
export function groupRooms(rooms) {
  const groups = new Map();
  rooms.forEach((room) => {
    const branch = room.branch_details?.name || 'No branch';
    const key = `${branch}|${floorLabel(room)}`;
    if (!groups.has(key)) {
      groups.set(key, { label: `${branch} \u00b7 ${floorLabel(room)}`, level: floorLevel(room), branch, rooms: [] });
    }
    groups.get(key).rooms.push(room);
  });
  return Array.from(groups.values())
    .sort((a, b) => a.branch.localeCompare(b.branch) || a.level - b.level || a.label.localeCompare(b.label))
    .map((g) => ({ ...g, rooms: g.rooms.sort((a, b) => (a.name || '').localeCompare(b.name || '')) }));
}

const floorKey = (room) => (room.floor ? String(room.floor) : 'none');

// Groups one branch's rooms under their floor (lowest level first, "No floor" last).
export function groupByFloor(rooms) {
  const map = new Map();
  rooms.forEach((room) => {
    const key = floorKey(room);
    if (!map.has(key)) {
      map.set(key, {
        key,
        name: room.floor_details?.name || room.floor_name || (key === 'none' ? 'No floor' : `Floor ${key}`),
        level: key === 'none' ? Number.MAX_SAFE_INTEGER : room.floor_details?.level ?? 0,
        rooms: [],
      });
    }
    map.get(key).rooms.push(room);
  });
  return Array.from(map.values()).sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
}
