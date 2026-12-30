export const isChanged = (now, start) => JSON.stringify(now) !== JSON.stringify(start);

// True when nothing was typed, or the person agrees to lose it.
export const okToDiscard = (dirty) => !dirty || window.confirm('Discard what you typed?');
