// The reason the server gave for refusing a request: its `detail`, or else its first field error.
export function serverMessage(data, fallback) {
  const first = data?.detail || (data && typeof data === 'object' ? Object.values(data)[0] : null);
  const text = Array.isArray(first) ? first[0] : first;
  return typeof text === 'string' && text ? text : fallback;
}
