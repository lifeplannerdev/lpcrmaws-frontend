import '@testing-library/jest-dom';

// Newer Node versions ship a `localStorage` that is missing unless a file is given; tests get an in-memory one.
if (!globalThis.localStorage) {
  const store = {};
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: Object.defineProperties(store, {
      getItem: { value: (k) => (k in store ? store[k] : null) },
      setItem: { value: (k, v) => { store[k] = String(v); } },
      removeItem: { value: (k) => { delete store[k]; } },
      clear: { value: () => { Object.keys(store).forEach((k) => delete store[k]); } },
    }),
  });
}
