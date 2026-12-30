import { useCallback, useEffect, useState } from 'react';

// Runs `load` (a memoised function returning a promise) and again when it changes or on reload().
// Only the newest answer counts. `data` stays the previous answer while loading and after a failure.
export function useLoad(load) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState({ load: null, version: -1, data: undefined, error: null });

  useEffect(() => {
    let live = true;
    load().then(
      (data) => { if (live) setResult({ load, version, data, error: null }); },
      (error) => { if (live) setResult((prev) => ({ load, version, data: prev.data, error })); },
    );
    return () => { live = false; };
  }, [load, version]);

  const loading = result.load !== load || result.version !== version;
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const setData = useCallback((change) => setResult((prev) => ({ ...prev, data: change(prev.data) })), []);
  return { data: result.data, error: loading ? null : result.error, loading, reload, setData };
}

export function useDebounced(value, delay = 300) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
}
