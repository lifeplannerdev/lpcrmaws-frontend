import { lazy } from 'react';
import { PageLoadFailed } from './parts';

// Without this, a page whose code cannot be fetched would blank the whole site.
export const lazyPage = (load) => lazy(() => load().catch(() => ({ default: PageLoadFailed })));
