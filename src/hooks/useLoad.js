import { useCallback, useEffect, useRef, useState } from 'react';

// Runs `load` (a memoised function returning a promise) and again when it changes or on reload().
// Only the newest answer counts. `data` stays the previous answer while loading and after a failure.
// A read that overlaps setData(), or the time between hold() and its release, may be older than what
// is on screen, so its answer is dropped and asked for again.
export function useLoad(load) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState({ load: null, version: -1, data: undefined, error: null });

  const edits = useRef(0);
  const holds = useRef(0);
  const missed = useRef(false);

  useEffect(() => {
    let live = true;
    const editsBefore = edits.current;
    missed.current = false;
    load().then(
      (data) => {
        if (!live) return;
        if (holds.current) missed.current = true;
        else if (edits.current !== editsBefore) setVersion((v) => v + 1);
        else setResult({ load, version, data, error: null });
      },
      (error) => { if (live) setResult((prev) => ({ load, version, data: prev.data, error })); },
    );
    return () => { live = false; };
  }, [load, version]);

  const loading = result.load !== load || result.version !== version;
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const setData = useCallback((change) => {
    edits.current += 1;
    setResult((prev) => ({ ...prev, data: change(prev.data) }));
  }, []);
  const hold = useCallback(() => {
    holds.current += 1;
    return () => {
      holds.current -= 1;
      if (!holds.current && missed.current) reload();
    };
  }, [reload]);
  return { data: result.data, error: loading ? null : result.error, loading, reload, setData, hold };
}

export function useDebounced(value, delay = 300) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
}
