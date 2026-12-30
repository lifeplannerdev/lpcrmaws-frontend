import { Suspense, createElement } from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import { lazyPage } from '../Components/candidates/lazyPage';

vi.mock('../Components/layouts/Navbar', () => ({ default: () => <nav>Menu</nav> }));

const show = (page) => render(<MemoryRouter><Suspense fallback={<p>Loading</p>}>{createElement(page)}</Suspense></MemoryRouter>);

describe('lazyPage', () => {
  it('shows the page once its code has arrived', async () => {
    show(lazyPage(async () => ({ default: () => <p>The page</p> })));
    expect(await screen.findByText('The page')).toBeInTheDocument();
  });

  it('offers a reload, with the menu still there, when the code cannot be fetched', async () => {
    show(lazyPage(() => Promise.reject(new TypeError('Failed to fetch dynamically imported module'))));
    expect(await screen.findByRole('alert')).toHaveTextContent('This page did not load');
    expect(screen.getByRole('button', { name: 'Reload page' })).toBeInTheDocument();
    expect(screen.getByText('Menu')).toBeInTheDocument();
  });
});
