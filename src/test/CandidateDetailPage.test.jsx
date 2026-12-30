import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { createServer, candidate, detail, interview, reply, lostAnswer } from './candidatesTestServer';

const ctx = vi.hoisted(() => ({ api: null, perms: [], call: null }));
vi.mock('../context/ApiContext', () => ({ useApi: () => ctx.api }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 9, company: 'LP' } }) }));
vi.mock('../context/PermissionsContext', () => ({ usePermissions: () => ({ hasPermission: (p) => ctx.perms.includes(p) }) }));
vi.mock('../Components/layouts/Navbar', () => ({ default: () => <nav>Navbar</nav> }));
vi.mock('../hooks/useVoxbayCall', () => ({ useVoxbayCall: () => ({ initiateCall: ctx.call, callingNumber: null }) }));

import CandidateDetailPage from '../Pages/CandidateDetailPage';

const server = createServer();
const GET = 'GET candidates/1/';
beforeEach(() => {
  server.reset();
  ctx.api = { authFetch: server.authFetch, apiBaseUrl: '/api' };
  ctx.perms = [];
  ctx.call = vi.fn();
  server.routes[GET] = detail();
  server.routes['GET candidate-staff/'] = { results: [
    { id: 9, name: 'Ivy Interviewer', role: 'Trainer', company: 'LP' },
    { id: 12, name: 'Flag Person', role: 'Trainer', company: 'FLAG' },
  ] };
});

afterEach(() => vi.restoreAllMocks());

function Where() {
  const { pathname, state } = useLocation();
  return <p data-testid="where">{pathname} {JSON.stringify(state)}</p>;
}
const open = async (state) => {
  render(
    <MemoryRouter initialEntries={[{ pathname: '/candidates/1', state }]}>
      <Routes>
        <Route path="/candidates/:id" element={<CandidateDetailPage />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
};
const ready = () => screen.findByRole('heading', { name: 'Anu Nair' });
const button = (name) => screen.queryByRole('button', { name });

describe('candidate page', () => {
  it('shows only what the server lets this person do', async () => {
    server.routes[GET] = detail({ can: { edit: false, delete: false, hire: false }, interviews: [interview({ can: { edit: false, feedback: false } })] });
    await open();
    await ready();
    [/archive/i, /delete/i, /^hire/i, /schedule interview/i, /add note/i, /upload/i, /^screening$/i, /change$/i].forEach((name) => expect(button(name)).toBeNull());
    expect(screen.queryByRole('link', { name: /edit/i })).toBeNull();
    expect(screen.getByRole('link', { name: /whatsapp/i })).toHaveAttribute('href', 'https://wa.me/919876543210');
  });

  it('moves the stage with one tap', async () => {
    server.routes['POST candidates/1/stage/'] = candidate({ stage: 'screening' });
    await open();
    await ready();
    fireEvent.click(button(/^screening$/i));
    await waitFor(() => expect(server.sent('POST', 'candidates/1/stage/')[0]?.body).toEqual({ stage: 'screening' }));
  });

  it('shows the new history line after a move and after hiring', async () => {
    const line = (id, text) => ({ id, kind: 'stage', text, author_name: 'Hari HR', created_at: '2026-12-30T05:00:00Z' });
    const can = { edit: true, delete: false, hire: true };
    server.routes[GET] = detail({ can });
    server.routes['POST candidates/1/stage/'] = () => {
      server.routes[GET] = detail({ can, stage: 'offer', events: [line(1, 'Applied to Offer')] });
      return candidate({ can, stage: 'offer' });
    };
    server.routes['POST candidates/1/hire/'] = () => {
      server.routes[GET] = detail({ stage: 'hired', events: [line(2, 'Hired as Ivy')] });
      return candidate({ stage: 'hired' });
    };
    await open();
    await ready();
    fireEvent.click(button(/^offer$/i));
    expect(await screen.findByText('Applied to Offer')).toBeInTheDocument();
    fireEvent.click(button(/^hire$/i));
    const dialog = await screen.findByRole('dialog');
    fireEvent.focus(within(dialog).getByLabelText(/staff record/i));
    fireEvent.click(await within(dialog).findByRole('button', { name: /ivy interviewer/i }));
    fireEvent.click(within(dialog).getByRole('button', { name: /mark as hired/i }));
    expect(await screen.findByText('Hired as Ivy')).toBeInTheDocument();
  });

  it('asks a reason before rejecting and shows it afterwards', async () => {
    server.routes['POST candidates/1/stage/'] = () => {
      server.routes[GET] = detail({ stage: 'rejected', rejection_reason: 'Joined elsewhere' });
      return candidate({ stage: 'rejected', rejection_reason: 'Joined elsewhere' });
    };
    await open();
    await ready();
    fireEvent.click(button(/^rejected$/i));
    fireEvent.change(await screen.findByLabelText(/reason/i), { target: { value: 'Joined elsewhere' } });
    fireEvent.click(button('Reject'));
    expect(await screen.findByText('Joined elsewhere', { selector: 'p' })).toBeInTheDocument();
  });

  it('schedules an interview with the India offset', async () => {
    server.routes['POST candidates/1/interviews/'] = () => reply(interview(), 201);
    await open();
    await ready();
    fireEvent.click(button(/schedule interview/i));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/date and time/i), { target: { value: '2026-12-31T00:15' } });
    fireEvent.change(within(dialog).getByLabelText(/^how/i), { target: { value: 'phone' } });
    fireEvent.focus(within(dialog).getByLabelText(/interviewers/i));
    fireEvent.click(await within(dialog).findByRole('button', { name: /ivy interviewer/i }));
    // The server decides who fits: staff who may work for every company come from another one.
    expect(within(dialog).getByRole('button', { name: /flag person/i })).toBeInTheDocument();
    expect(server.sent('GET', 'candidate-staff/')[0].query).toEqual({ company: 'LP', for: 'interviewer' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Schedule' }));
    await waitFor(() => expect(server.sent('POST', 'candidates/1/interviews/')).toHaveLength(1));
    expect(server.sent('POST', 'candidates/1/interviews/')[0].body).toEqual({
      at: '2026-12-31T00:15:00+05:30', mode: 'phone', place: '', interviewers: [9],
    });
  });

  it('sends only what changed on an interview', async () => {
    server.routes[GET] = detail({ interviews: [interview()] });
    server.routes['PATCH candidate-interviews/31/'] = interview({ place: '' });
    await open();
    await ready();
    expect(screen.getByText(/31 Dec 2026/)).toBeInTheDocument();
    fireEvent.click(button(/^change$/i));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/place or link/i), { target: { value: '' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(server.sent('PATCH', 'candidate-interviews/31/')[0]?.body).toEqual({ place: '' }));
  });

  it('takes a note and shows it in the history', async () => {
    server.routes['POST candidates/1/notes/'] = () => {
      const event = { id: 4, kind: 'note', text: 'Speaks B1', author_name: 'Hari HR', created_at: '2026-12-30T05:00:00Z' };
      server.routes[GET] = detail({ events: [event] });
      return reply(event, 201);
    };
    await open();
    await ready();
    fireEvent.change(screen.getByLabelText(/note/i), { target: { value: 'Speaks B1' } });
    fireEvent.click(button(/add note/i));
    expect(await screen.findByText('Speaks B1', { selector: 'p' })).toBeInTheDocument();
    expect(screen.getByLabelText(/note/i)).toHaveValue('');
  });

  it('locks the note while it is being saved', async () => {
    let finish;
    server.routes['POST candidates/1/notes/'] = () => new Promise((done) => { finish = () => done(reply({ id: 4 }, 201)); });
    await open();
    await ready();
    const box = screen.getByLabelText(/note/i);
    fireEvent.change(box, { target: { value: 'Speaks B1' } });
    fireEvent.click(button(/add note/i));
    expect(box).toHaveAttribute('readonly');
    await waitFor(() => expect(finish).toBeDefined());
    await act(async () => finish());
    expect(box).toHaveValue('');
    expect(box).not.toHaveAttribute('readonly');
  });

  it('does not send a note again after a lost answer until the history was checked', async () => {
    server.routes['POST candidates/1/notes/'] = lostAnswer;
    await open();
    await ready();
    const box = screen.getByLabelText(/note/i);
    fireEvent.change(box, { target: { value: 'Speaks B1' } });
    fireEvent.click(button(/add note/i));
    expect(await screen.findByText(/may have been saved/i, { selector: '[role=alert]' })).toBeInTheDocument();
    expect(button(/add note/i)).toBeNull();
    expect(box).toHaveAttribute('readonly');
    fireEvent.submit(box.closest('form'));
    expect(server.sent('POST', 'candidates/1/notes/')).toHaveLength(1);
    await waitFor(() => expect(button(/not there/i)).toBeEnabled());
    fireEvent.click(button(/not there/i));
    expect(box).toHaveValue('Speaks B1');
    expect(button(/add note/i)).toBeEnabled();
  });

  it('keeps the note blocked while the history could not be read again', async () => {
    server.routes['POST candidates/1/notes/'] = () => { server.routes[GET] = () => reply({ detail: 'Down' }, 500); return lostAnswer(); };
    await open();
    await ready();
    fireEvent.change(screen.getByLabelText(/note/i), { target: { value: 'Speaks B1' } });
    fireEvent.click(button(/add note/i));
    expect(await screen.findByText(/may be out of date/i)).toBeInTheDocument();
    expect(button(/not there/i)).toBeDisabled();
  });

  it('does not schedule an interview again after a lost answer', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    server.routes['POST candidates/1/interviews/'] = () => {
      server.routes[GET] = detail({ interviews: [interview({ place: 'Room 7' })] });
      return lostAnswer();
    };
    await open();
    await ready();
    fireEvent.click(button(/schedule interview/i));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/date and time/i), { target: { value: '2026-12-31T00:15' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Schedule' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/check/i);
    expect(within(dialog).queryByRole('button', { name: 'Schedule' })).toBeNull();
    fireEvent.submit(dialog.querySelector('form'));
    expect(server.sent('POST', 'candidates/1/interviews/')).toHaveLength(1);
    fireEvent.click(within(dialog).getByRole('button', { name: /close and check/i }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(confirm).not.toHaveBeenCalled();
    expect(await screen.findByText(/room 7/i)).toBeInTheDocument();
  });

  it('asks before dropping a typed reason or interview, and not when nothing was typed', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    await open();
    await ready();
    fireEvent.click(button(/^rejected$/i));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(confirm).not.toHaveBeenCalled();
    fireEvent.click(button(/^rejected$/i));
    fireEvent.change(await screen.findByLabelText(/reason/i), { target: { value: 'No visa' } });
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText(/reason/i)).toHaveValue('No visa');
    confirm.mockReturnValue(true);
    fireEvent.click(button('Cancel'));
    expect(screen.queryByRole('dialog')).toBeNull();
    confirm.mockReturnValue(false);
    fireEvent.click(button(/schedule interview/i));
    fireEvent.change(await screen.findByLabelText(/place or link/i), { target: { value: 'Room 7' } });
    fireEvent.click(button('Close'));
    expect(confirm).toHaveBeenCalledTimes(3);
    expect(screen.getByLabelText(/place or link/i)).toHaveValue('Room 7');
  });

  it('refuses a wrong file before sending and uploads a good one with its kind', async () => {
    server.routes['POST candidates/1/files/'] = () => reply({ id: 3 }, 201);
    await open();
    await ready();
    const input = screen.getByLabelText(/choose file/i);
    fireEvent.change(input, { target: { files: [new File(['x'], 'cv.exe')] } });
    expect(await screen.findByText(/PDF, DOC, DOCX, JPG or PNG/, { selector: '[role=alert]' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/file type/i), { target: { value: 'certificate' } });
    fireEvent.change(input, { target: { files: [new File(['x'], 'b1.pdf')] } });
    await waitFor(() => expect(server.sent('POST', 'candidates/1/files/')).toHaveLength(1));
    expect(server.sent('POST', 'candidates/1/files/')[0].body.kind).toBe('certificate');
  });

  it('loads the page again when the answer to an upload was lost', async () => {
    server.routes['POST candidates/1/files/'] = lostAnswer;
    await open();
    await ready();
    fireEvent.change(screen.getByLabelText(/choose file/i), { target: { files: [new File(['x'], 'b1.pdf')] } });
    await waitFor(() => expect(server.sent('GET', 'candidates/1/')).toHaveLength(2));
    expect(await screen.findByText(/may have been saved/i, { selector: '[role=alert]' })).toBeInTheDocument();
  });

  it('hires an existing staff member of that company', async () => {
    server.routes[GET] = detail({ stage: 'offer', can: { edit: true, delete: false, hire: true } });
    server.routes['POST candidates/1/hire/'] = candidate({ stage: 'hired' });
    await open();
    await ready();
    fireEvent.click(button(/^hire$/i));
    const dialog = await screen.findByRole('dialog');
    fireEvent.focus(within(dialog).getByLabelText(/staff record/i));
    const person = await within(dialog).findByRole('button', { name: /ivy interviewer/i });
    expect(within(dialog).getByRole('button', { name: /flag person/i })).toBeInTheDocument();
    expect(server.sent('GET', 'candidate-staff/')[0].query).toEqual({ company: 'LP', for: 'hire' });
    expect(within(dialog).queryByRole('link', { name: /add staff/i })).toBeNull();
    fireEvent.click(person);
    fireEvent.click(within(dialog).getByRole('button', { name: /mark as hired/i }));
    await waitFor(() => expect(server.sent('POST', 'candidates/1/hire/')[0]?.body).toEqual({ user_id: 9 }));
  });

  it('opens the staff form filled in when the person may create staff', async () => {
    ctx.perms = ['staff:create', 'staff:edit_tenant'];
    server.routes[GET] = detail({ can: { edit: true, delete: false, hire: true } });
    await open();
    await ready();
    fireEvent.click(button(/^hire$/i));
    fireEvent.click(await screen.findByRole('link', { name: /add staff/i }));
    const where = await screen.findByTestId('where');
    expect(where).toHaveTextContent('/staff/create');
    expect(where).toHaveTextContent('"firstName":"Anu","lastName":"Nair","email":"anu@example.test","personalPhone":"9876543210","company":"LP"');
  });

  it('archives, and deletes only after a second yes', async () => {
    server.routes[GET] = detail({ can: { edit: true, delete: true, hire: false } });
    server.routes['POST candidates/1/archive/'] = candidate({ archived_at: '2026-12-30T05:00:00Z' });
    server.routes['DELETE candidates/1/'] = () => reply(null, 204);
    await open();
    await ready();
    fireEvent.click(button(/^archive$/i));
    await waitFor(() => expect(server.sent('POST', 'candidates/1/archive/')[0]?.body).toEqual({ archived: true }));
    fireEvent.click(button(/delete permanently/i));
    expect(server.sent('DELETE', 'candidates/1/')).toHaveLength(0);
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /delete permanently/i }));
    expect(await screen.findByTestId('where')).toHaveTextContent('/candidates');
  });

  it('gives the feedback form to the assigned interviewer', async () => {
    server.routes[GET] = detail({ interviews: [interview({ can: { edit: false, feedback: true } })] });
    server.routes['POST candidate-interviews/31/feedback/'] = interview();
    await open();
    await ready();
    fireEvent.click(button(/save feedback/i));
    expect(screen.getByText(/choose a score/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: '4' }));
    fireEvent.change(screen.getByLabelText('Feedback'), { target: { value: 'Clear speaker' } });
    fireEvent.click(button(/save feedback/i));
    await waitFor(() => expect(server.sent('POST', 'candidate-interviews/31/feedback/')[0]?.body).toEqual({ score: 4, feedback: 'Clear speaker' }));
  });

  it('keeps the feedback form folded for an editor who is not the interviewer', async () => {
    server.routes[GET] = detail({ interviews: [interview({ interviewers: [], can: { edit: true, feedback: true } })] });
    await open();
    await ready();
    expect(screen.queryByRole('radio', { name: '4' })).toBeNull();
    fireEvent.click(button(/add feedback/i));
    expect(screen.getByRole('radio', { name: '4' })).toBeInTheDocument();
  });

  it('tells a missing candidate apart from a failed load', async () => {
    server.routes[GET] = () => reply({ detail: 'Not found.' }, 404);
    await open();
    expect(await screen.findByText(/candidate not found/i)).toBeInTheDocument();
    expect(button(/try again/i)).toBeNull();
  });

  it('shows a failed load with a retry', async () => {
    server.routes[GET] = () => reply({ detail: 'Down' }, 500);
    await open();
    expect(await screen.findByRole('alert')).toHaveTextContent('Down');
    expect(button(/try again/i)).toBeInTheDocument();
  });

  it('warns about people with the same phone or email after saving', async () => {
    await open({ duplicates: [{ id: 8, name: 'Anu N', stage: 'rejected' }] });
    await ready();
    expect(screen.getByRole('link', { name: /Anu N/ })).toHaveAttribute('href', '/candidates/8');
  });
});
