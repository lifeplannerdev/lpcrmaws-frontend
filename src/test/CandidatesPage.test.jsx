import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { createServer, candidate, page, reply, lostAnswer, COUNTS } from './candidatesTestServer';

const ctx = vi.hoisted(() => ({ api: null, perms: [] }));
vi.mock('../context/ApiContext', () => ({ useApi: () => ctx.api }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 7, company: 'LP' } }) }));
vi.mock('../context/PermissionsContext', () => ({ usePermissions: () => ({ hasPermission: (p) => ctx.perms.includes(p) }) }));
vi.mock('../Components/layouts/Navbar', () => ({ default: () => <nav>Navbar</nav> }));

import CandidatesPage from '../Pages/CandidatesPage';

const server = createServer();
const LIST = 'GET candidates/';
const people = [candidate(), candidate({ id: 2, name: 'Biju Das', stage: 'screening' })];

beforeEach(() => {
  server.reset();
  ctx.api = { authFetch: server.authFetch, apiBaseUrl: '/api' };
  ctx.perms = [];
  server.routes[LIST] = ({ query }) => page(query.stage ? people.filter((p) => p.stage === query.stage) : people);
  server.routes['GET job-openings/'] = { results: [{ id: 5, title: 'Counsellor', company: 'LP', status: 'open' }], can: { manage: true } };
});
afterEach(() => vi.useRealTimers());

const open = (url = '/candidates') => render(
  <MemoryRouter initialEntries={[url]}>
    <Routes>
      <Route path="/candidates" element={<CandidatesPage />} />
      <Route path="/candidates/:id" element={<p>Detail page</p>} />
    </Routes>
  </MemoryRouter>,
);
const listCalls = () => server.sent('GET', 'candidates/');
const stageGroup = () => screen.getByRole('group', { name: 'Stage' });

describe('stage tabs', () => {
  it('shows every stage with its count and the total', async () => {
    open();
    await screen.findByText('Anu Nair');
    expect(within(stageGroup()).getByRole('button', { name: 'All 15' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(stageGroup()).getByRole('button', { name: 'Applied 3' })).toBeInTheDocument();
    expect(within(stageGroup()).getByRole('button', { name: 'Rejected 5' })).toBeInTheDocument();
  });

  it('asks the server for one stage and pages in fifties', async () => {
    open();
    await screen.findByText('Anu Nair');
    fireEvent.click(within(stageGroup()).getByRole('button', { name: /^Screening/ }));
    await waitFor(() => expect(screen.queryByText('Anu Nair')).not.toBeInTheDocument());
    expect(listCalls().at(-1).query).toEqual({ page: '1', page_size: '50', stage: 'screening' });
  });
});

describe('search', () => {
  it('waits 300 ms, asks once, and keeps the cursor in the box', async () => {
    open();
    await screen.findByText('Anu Nair');
    vi.useFakeTimers();
    const box = screen.getByRole('searchbox', { name: /search/i });
    box.focus();
    fireEvent.change(box, { target: { value: 'bi' } });
    fireEvent.change(box, { target: { value: 'biju' } });
    await act(async () => { await vi.advanceTimersByTimeAsync(299); });
    expect(listCalls()).toHaveLength(1);
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    expect(listCalls()).toHaveLength(2);
    expect(listCalls()[1].query.search).toBe('biju');
    expect(screen.getByRole('searchbox', { name: /search/i })).toBe(box);
    expect(document.activeElement).toBe(box);
  });

  it('ignores an older answer that arrives late', async () => {
    let finishOld;
    server.routes[LIST] = ({ query }) => (query.stage === 'applied'
      ? new Promise((done) => { finishOld = () => done(page([candidate({ name: 'Old Answer' })])); })
      : page([candidate({ name: 'New Answer' })]));
    open('/candidates?stage=applied');
    fireEvent.click(await screen.findByRole('button', { name: /^Screening/ }));
    await screen.findByText('New Answer');
    await act(async () => finishOld());
    expect(screen.queryByText('Old Answer')).not.toBeInTheDocument();
  });
});

describe('what a person may do', () => {
  it('shows Add candidate only when the server allows it', async () => {
    server.routes[LIST] = page(people, { can: { create: false, openings: false, read: true } });
    const { unmount } = open();
    await screen.findByText('Anu Nair');
    expect(screen.queryByRole('link', { name: /add candidate/i })).not.toBeInTheDocument();
    unmount();
    server.routes[LIST] = page(people);
    open();
    expect(await screen.findByRole('link', { name: /add candidate/i })).toHaveAttribute('href', '/candidates/new');
  });

  it('gives someone who may only add candidates the Add button instead of an error', async () => {
    ctx.perms = ['candidates:create'];
    server.routes[LIST] = () => reply({ detail: 'You do not have permission to perform this action.' }, 403);
    open();
    expect(await screen.findByRole('link', { name: /add candidate/i })).toHaveAttribute('href', '/candidates/new');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('searchbox', { name: /search/i })).toBeNull();
    expect(screen.queryByRole('link', { name: /my interviews/i })).toBeNull(); // the server refuses that too
  });

  it('asks for open openings only, and for owners of the chosen company', async () => {
    ctx.perms = ['candidates:read_any'];
    server.routes['GET candidate-staff/'] = { results: [{ id: 12, name: 'Flag Person', role: 'HR', company: 'FLAG' }] };
    open('/candidates?company=FDS');
    await screen.findByText('Anu Nair');
    expect(server.sent('GET', 'job-openings/')[0].query).toEqual({ status: 'open' });
    fireEvent.click(screen.getByRole('button', { name: /^filters/i }));
    fireEvent.focus(screen.getByLabelText('Owner'));
    expect(await screen.findByRole('button', { name: /flag person/i })).toBeInTheDocument();
    expect(server.sent('GET', 'candidate-staff/')[0].query).toEqual({ company: 'FDS' });
  });

  it('offers the company filter only to people who see every company', async () => {
    const { unmount } = open();
    await screen.findByText('Anu Nair');
    expect(screen.queryByLabelText('Company')).not.toBeInTheDocument();
    unmount();
    ctx.perms = ['candidates:read_any'];
    open();
    fireEvent.change(await screen.findByLabelText('Company'), { target: { value: 'FDS' } });
    await waitFor(() => expect(listCalls().at(-1).query.company).toBe('FDS'));
  });
});

describe('loading, empty and error', () => {
  it('shows a failed load as an error and loads again on request', async () => {
    server.routes[LIST] = () => reply({ detail: 'Server is resting' }, 500);
    open();
    expect(await screen.findByRole('alert')).toHaveTextContent('Server is resting');
    expect(screen.queryByText(/no candidates/i)).not.toBeInTheDocument();
    server.routes[LIST] = page(people);
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(await screen.findByText('Anu Nair')).toBeInTheDocument();
  });

  it('tells an empty pipeline apart from a filter without matches', async () => {
    server.routes[LIST] = page([], { stage_counts: {} });
    const { unmount } = open();
    expect(await screen.findByText(/no candidates yet/i)).toBeInTheDocument();
    unmount();
    open('/candidates?stage=offer');
    expect(await screen.findByText(/no candidates match/i)).toBeInTheDocument();
  });
});

describe('board', () => {
  const column = (name) => screen.getByRole('region', { name: new RegExp(`^${name}`) });
  const move = (card, stage) => fireEvent.change(within(card).getByLabelText(/move anu nair/i), { target: { value: stage } });
  const openBoard = async () => {
    open('/candidates?view=board');
    await screen.findByText('Anu Nair');
  };

  it('has a column per stage with the server count', async () => {
    await openBoard();
    expect(within(column('Applied')).getByText('Anu Nair')).toBeInTheDocument();
    expect(within(column('Applied')).getByText('3')).toBeInTheDocument();
    expect(within(column('Screening')).getByText('Biju Das')).toBeInTheDocument();
    expect(listCalls().map((c) => c.query.stage).sort()).toEqual(Object.keys(COUNTS).sort());
  });

  it('moves a card before the server answers', async () => {
    let finish;
    server.routes['POST candidates/1/stage/'] = () => new Promise((done) => {
      finish = () => done(reply(candidate({ stage: 'interview' })));
    });
    await openBoard();
    move(column('Applied'), 'interview');
    expect(within(column('Interview')).getByText('Anu Nair')).toBeInTheDocument();
    await waitFor(() => expect(server.sent('POST', 'candidates/1/stage/')[0].body).toEqual({ stage: 'interview' }));
    await act(async () => finish());
    expect(within(column('Interview')).getByText('2')).toBeInTheDocument();
  });

  it('does not let a read that began before a move put the card back', async () => {
    const answers = [];
    await openBoard();
    server.routes[LIST] = ({ query }) => new Promise((done) => {
      answers.push(() => done(page(people.filter((p) => p.stage === query.stage))));
    });
    server.routes['POST candidates/1/stage/'] = candidate({ stage: 'interview' });
    fireEvent.click(screen.getByRole('button', { name: /^filters/i }));
    fireEvent.click(screen.getByLabelText(/archived only/i));
    await waitFor(() => expect(answers).toHaveLength(7));
    move(column('Applied'), 'interview');
    await waitFor(() => expect(server.sent('POST', 'candidates/1/stage/')).toHaveLength(1));
    server.routes[LIST] = ({ query }) => page(query.stage === 'interview' ? [candidate({ stage: 'interview', name: 'Anu Fresh' })] : []);
    await act(async () => answers.forEach((answer) => answer()));
    expect(await within(column('Interview')).findByText('Anu Fresh')).toBeInTheDocument();
    expect(within(column('Applied')).queryByText('Anu Nair')).toBeNull();
  });

  it('keeps the card in its new column while a read answers before the move does', async () => {
    let finish;
    await openBoard();
    server.routes['POST candidates/1/stage/'] = () => new Promise((done) => {
      finish = () => {
        server.routes[LIST] = ({ query }) => page(query.stage === 'interview' ? [candidate({ stage: 'interview', name: 'Anu Fresh' })] : []);
        done(reply(candidate({ stage: 'interview' })));
      };
    });
    move(column('Applied'), 'interview');
    const before = listCalls().length;
    fireEvent.click(screen.getByRole('button', { name: /^filters/i }));
    fireEvent.click(screen.getByLabelText(/archived only/i));
    await waitFor(() => expect(listCalls()).toHaveLength(before + 7));
    await act(async () => {});
    expect(within(column('Interview')).getByText('Anu Nair')).toBeInTheDocument();
    await act(async () => finish());
    expect(await within(column('Interview')).findByText('Anu Fresh')).toBeInTheDocument();
  });

  it('puts the card back when the server refuses', async () => {
    server.routes['POST candidates/1/stage/'] = () => reply({ detail: 'Not allowed' }, 403);
    await openBoard();
    move(column('Applied'), 'interview');
    await waitFor(() => expect(within(column('Applied')).getByText('Anu Nair')).toBeInTheDocument());
    expect(within(column('Applied')).getByText('3')).toBeInTheDocument();
  });

  it('asks the server again when the answer to a move was lost', async () => {
    server.routes['POST candidates/1/stage/'] = lostAnswer;
    await openBoard();
    const before = listCalls().length;
    move(column('Applied'), 'interview');
    await waitFor(() => expect(listCalls().length).toBeGreaterThan(before));
  });

  it('asks a reason before rejecting', async () => {
    server.routes['POST candidates/1/stage/'] = candidate({ stage: 'rejected' });
    await openBoard();
    move(column('Applied'), 'rejected');
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Reject' }));
    expect(within(dialog).getByText(/enter a reason/i)).toBeInTheDocument();
    expect(server.sent('POST', 'candidates/1/stage/')).toHaveLength(0);
    fireEvent.change(within(dialog).getByLabelText(/reason/i), { target: { value: 'No German yet' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Reject' }));
    await waitFor(() => expect(within(column('Rejected')).getByText('Anu Nair')).toBeInTheDocument());
    expect(server.sent('POST', 'candidates/1/stage/')[0].body).toEqual({ stage: 'rejected', reason: 'No German yet' });
  });

  it('offers Hired only with the hire right, and no moves without the edit right', async () => {
    server.routes[LIST] = ({ query }) => page([
      candidate({ stage: 'applied' }),
      candidate({ id: 2, name: 'Biju Das', stage: 'screening', can: { edit: false, delete: false, hire: false } }),
      candidate({ id: 3, name: 'Cini Raj', stage: 'offer', can: { edit: true, delete: false, hire: true } }),
    ].filter((c) => c.stage === query.stage));
    await openBoard();
    expect(within(screen.getByLabelText(/move anu nair/i)).queryByRole('option', { name: 'Hired' })).toBeNull();
    expect(screen.queryByLabelText(/move biju das/i)).toBeNull();
    expect(within(screen.getByLabelText(/move cini raj/i)).getByRole('option', { name: 'Hired' })).toBeInTheDocument();
  });
});
