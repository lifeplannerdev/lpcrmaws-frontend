import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { createServer, candidate, detail, page, reply, lostAnswer } from './candidatesTestServer';

const ctx = vi.hoisted(() => ({ api: null, perms: [] }));
vi.mock('../context/ApiContext', () => ({ useApi: () => ctx.api }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 7, company: 'LP' } }) }));
vi.mock('../context/PermissionsContext', () => ({ usePermissions: () => ({ hasPermission: (p) => ctx.perms.includes(p) }) }));
vi.mock('../Components/layouts/Navbar', () => ({ default: () => <nav>Navbar</nav> }));

import CandidateFormPage from '../Pages/CandidateFormPage';

const server = createServer();
beforeEach(() => {
  server.reset();
  ctx.api = { authFetch: server.authFetch, apiBaseUrl: '/api' };
  ctx.perms = [];
  server.routes['GET job-openings/'] = { can: { manage: true }, results: [
    { id: 5, title: 'Counsellor', company: 'LP', status: 'open' },
    { id: 6, title: 'Dance trainer', company: 'FDS', status: 'open' },
  ] };
  server.routes['GET candidates/1/'] = detail();
  server.routes['GET candidate-staff/'] = { results: [
    { id: 7, name: 'Hari HR', role: 'HR', company: 'LP' }, { id: 12, name: 'Flag Person', role: 'HR', company: 'FLAG' },
  ] };
});

function Where() {
  const { pathname, state } = useLocation();
  return <p data-testid="where">{pathname} {JSON.stringify(state)}</p>;
}
const open = (path) => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/candidates/new" element={<CandidateFormPage />} />
      <Route path="/candidates/edit/:id" element={<CandidateFormPage />} />
      <Route path="*" element={<Where />} />
    </Routes>
  </MemoryRouter>,
);
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const submit = () => fireEvent.click(screen.getByRole('button', { name: /^(add candidate|save changes|try again)$/i }));
const created = () => server.sent('POST', 'candidates/');
const fillNew = async () => {
  await screen.findByRole('option', { name: 'Counsellor' });
  type(/^name/i, 'Anu Nair');
  type(/phone/i, '9876543210');
  type(/position/i, 'Counsellor');
};

describe('adding a candidate', () => {
  it('needs a phone or an email, and a position, but no resume', async () => {
    open('/candidates/new');
    await screen.findByRole('option', { name: 'Counsellor' });
    type(/^name/i, 'Anu Nair');
    submit();
    expect(screen.getByText(/enter a phone number or an email/i)).toBeInTheDocument();
    expect(screen.getByText(/choose an opening or enter a position/i)).toBeInTheDocument();
    expect(created()).toHaveLength(0);
    server.routes['POST candidates/'] = () => reply({ ...candidate({ id: 44 }), duplicates: [{ id: 8, name: 'Anu N', stage: 'applied' }] }, 201);
    type(/phone/i, '9876543210');
    type(/position/i, 'Counsellor');
    submit();
    const where = await screen.findByTestId('where');
    expect(where).toHaveTextContent('/candidates/44');
    expect(where).toHaveTextContent('"id":8');
    expect(created()[0].body).toMatchObject({ name: 'Anu Nair', phone: '9876543210', company: 'LP', position_applied: 'Counsellor' });
    expect(created()[0].body).not.toHaveProperty('stage');
    expect(created()[0].body).not.toHaveProperty('status');
  });

  it('offers only openings of the chosen company and takes the title from the opening', async () => {
    ctx.perms = ['candidates:read_any'];
    server.routes['POST candidates/'] = () => reply({ ...candidate({ id: 44 }), duplicates: [] }, 201);
    open('/candidates/new');
    await screen.findByRole('option', { name: 'Counsellor' });
    expect(screen.queryByRole('option', { name: 'Dance trainer' })).toBeNull();
    type(/company/i, 'FDS');
    type(/^opening/i, '6');
    type(/^name/i, 'Anu');
    type(/phone/i, '9876543210');
    submit();
    await waitFor(() => expect(created()[0]?.body).toMatchObject({ company: 'FDS', opening: '6', position_applied: 'Dance trainer' }));
  });

  it('puts a server refusal next to its field', async () => {
    server.routes['POST candidates/'] = () => reply({ phone: ['Not a phone number.'] }, 400);
    open('/candidates/new');
    await fillNew();
    submit();
    expect(await screen.findByText('Not a phone number.')).toBeInTheDocument();
    expect(screen.getByLabelText(/^name/i)).toHaveValue('Anu Nair');
  });

  it('does not add the person twice after a lost answer', async () => {
    server.routes['POST candidates/'] = lostAnswer;
    open('/candidates/new');
    await fillNew();
    submit();
    expect(await screen.findByText(/may have been saved/i)).toBeInTheDocument();
    server.routes['GET candidates/'] = page([candidate({ id: 44 })]);
    submit();
    expect(await screen.findByTestId('where')).toHaveTextContent('/candidates/44');
    expect(created()).toHaveLength(1);
  });
});

describe('editing a candidate', () => {
  const saved = () => server.sent('PATCH', 'candidates/1/');
  beforeEach(() => { server.routes['PATCH candidates/1/'] = { ...candidate(), duplicates: [] }; });

  it('sends cleared fields empty and nothing that was not touched, least of all the stage', async () => {
    open('/candidates/edit/1');
    await screen.findByDisplayValue('Anu Nair');
    type(/email/i, '');
    type(/source/i, '');
    fireEvent.click(screen.getByRole('button', { name: /remove hari hr/i }));
    submit();
    await screen.findByTestId('where');
    expect(saved()[0].body).toEqual({ email: '', source: '', owner: '' });
  });

  it('offers owners of the chosen company and drops the old owner when the company changes', async () => {
    ctx.perms = ['candidates:edit_any'];
    open('/candidates/edit/1');
    await screen.findByDisplayValue('Anu Nair');
    type(/company/i, 'FLAG');
    fireEvent.focus(screen.getByLabelText('Owner'));
    fireEvent.click(await screen.findByRole('button', { name: /flag person/i }));
    submit();
    await waitFor(() => expect(saved()[0]?.body).toEqual({ company: 'FLAG', owner: '12' }));
  });

  it('keeps an opening that has since closed', async () => {
    server.routes['GET candidates/1/'] = detail({ opening: 99, opening_title: 'Old role', position_applied: 'Old role' });
    open('/candidates/edit/1');
    await screen.findByDisplayValue('Anu Nair');
    expect(screen.getByLabelText(/^opening/i)).toHaveValue('99');
    type(/^name/i, 'Anu K Nair');
    submit();
    await waitFor(() => expect(saved()[0]?.body).toEqual({ name: 'Anu K Nair' }));
  });

  it('does not open the form without the edit right', async () => {
    server.routes['GET candidates/1/'] = detail({ can: { edit: false, delete: false, hire: false } });
    open('/candidates/edit/1');
    expect(await screen.findByText(/cannot edit this candidate/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/^name/i)).toBeNull();
  });
});
