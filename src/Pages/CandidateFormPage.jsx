import React, { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import FormField from '../Components/handover/FormField';
import { inputClass, primaryButtonClass, secondaryButtonClass } from '../Components/handover/itemTypes';
import StaffPicker from '../Components/candidates/StaffPicker';
import { ErrorPanel, FormMessage, Page, PageSkeleton, panelClass } from '../Components/candidates/parts';
import { canRead, seesAllCompanies } from '../Components/candidates/access';
import { isChanged, okToDiscard } from '../Components/candidates/discard';
import { FILE_ACCEPT, checkFile } from '../Components/candidates/format';
import { COMPANIES, companyLabel, stageOf } from '../Components/candidates/stages';
import { useAuth } from '../context/AuthContext';
import { usePermissions } from '../context/PermissionsContext';
import { useCandidatesApi } from '../hooks/useCandidatesApi';
import { useLoad } from '../hooks/useLoad';
import { useSubmit } from '../hooks/useSubmit';

const TEXT_FIELDS = ['name', 'phone', 'email', 'position_applied', 'source', 'company'];
const FIELDS = [...TEXT_FIELDS, 'opening', 'owner', 'resume'];

const startOf = (c, company) => ({
  ...Object.fromEntries(TEXT_FIELDS.map((f) => [f, c?.[f] || ''])),
  company: c ? c.company || '' : company,
  opening: c?.opening ? String(c.opening) : '',
  owner: c?.owner ? [{ id: c.owner, name: c.owner_name }] : [],
});

const valuesOf = (form) => ({
  ...Object.fromEntries(TEXT_FIELDS.map((f) => [f, form[f].trim()])),
  opening: form.opening,
  owner: form.owner[0] ? String(form.owner[0].id) : '',
});

const lastDigits = (phone) => String(phone || '').replace(/\D/g, '').slice(-10);
const samePerson = (c, v) => c.name.trim().toLowerCase() === v.name.toLowerCase()
  && ((v.phone && lastDigits(c.phone) === lastDigits(v.phone))
    || (v.email && c.email?.toLowerCase() === v.email.toLowerCase()));

function CandidateForm({ candidate, openings, openingsError, reloadOpenings, onDirty }) {
  const api = useCandidatesApi();
  const navigate = useNavigate();
  const { state } = useLocation();
  const { user } = useAuth();
  const { hasPermission } = usePermissions();
  const [start] = useState(() => startOf(candidate, user?.company || ''));
  const [form, setForm] = useState(start);
  const [resume, setResume] = useState(null);
  const [unsure, setUnsure] = useState(false); // an earlier attempt got no answer
  const reads = canRead(hasPermission);
  // Someone who cannot search the candidates cannot find out whether a lost one was saved.
  const { saving, message, blocked, run, refuse, errorFor } = useSubmit(FIELDS, { once: !candidate && !reads });
  const dirty = !blocked && (isChanged(form, start) || Boolean(resume));
  useEffect(() => onDirty(dirty), [onDirty, dirty]);
  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const choices = openings.filter((o) => o.company === form.company || String(o.id) === form.opening);
  if (candidate?.opening && !choices.some((o) => o.id === candidate.opening) && form.company === candidate.company) {
    choices.push({ id: candidate.opening, title: candidate.opening_title, company: candidate.company });
  }

  const chooseOpening = (e) => {
    const { value } = e.target;
    const chosen = choices.find((o) => String(o.id) === value);
    setForm((f) => ({ ...f, opening: value, position_applied: chosen ? chosen.title : f.position_applied }));
  };
  const chooseFile = (e) => {
    const file = e.target.files?.[0] || null;
    const problem = file ? checkFile(file) : '';
    if (problem) e.target.value = '';
    setResume(problem ? null : file);
    refuse(problem ? { resume: problem } : {});
  };

  const finish = (saved, text) => {
    if (!reads) {
      const twins = (saved.duplicates || []).map((d) => `${d.name} (${stageOf(d.stage).label})`).join(', ');
      toast.success(twins ? `${text}. The same phone or email is also on: ${twins}` : text);
      navigate('/candidates', { replace: true });
      return;
    }
    toast.success(text);
    navigate(`/candidates/${saved.id}`, { replace: true, state: { from: state?.from, duplicates: saved.duplicates || [] } });
  };

  const save = async (values) => {
    if (candidate) {
      // Only what was touched, so a colleague's newer stage, owner or phone is not put back.
      const before = valuesOf(start);
      const changed = Object.fromEntries(Object.entries(values).filter(([k, v]) => v !== before[k]));
      if (resume) changed.resume = resume;
      if (!Object.keys(changed).length) return navigate(`/candidates/${candidate.id}`, { replace: true, state: { from: state?.from } });
      return finish(await api.update(candidate.id, changed), 'Candidate saved');
    }
    if (unsure) {
      const found = await api.list({ search: values.phone || values.email, company: values.company });
      const already = found.results.find((c) => samePerson(c, values));
      if (already) return finish(already, 'The candidate was already saved');
    }
    const filled = Object.fromEntries(Object.entries(values).filter(([, v]) => v !== ''));
    try {
      return finish(await api.create({ ...filled, resume }), 'Candidate added');
    } catch (err) {
      if (err.lost) setUnsure(true);
      throw err;
    }
  };

  const submit = (e) => {
    e.preventDefault();
    const values = valuesOf(form);
    const problems = {};
    if (!values.name) problems.name = 'Enter a name.';
    if (!values.phone && !values.email) problems.phone = 'Enter a phone number or an email.';
    if (values.email && !/^\S+@\S+\.\S+$/.test(values.email)) problems.email = 'Enter a full email address, like name@example.com.';
    if (!values.opening && !values.position_applied) problems.position_applied = 'Choose an opening or enter a position.';
    if (!values.company) problems.company = 'Choose a company.';
    if (Object.keys(problems).length) return refuse(problems);
    return run(() => save(values));
  };

  const input = (field, label, props = {}) => (
    <FormField id={`candidate-${field}`} label={label} required={props.required} error={errorFor(field)} hint={props.hint}>
      {(d) => (
        <input
          id={`candidate-${field}`}
          type={props.type || 'text'}
          readOnly={props.readOnly}
          autoComplete="off"
          value={form[field]}
          onChange={set(field)}
          aria-describedby={d}
          aria-invalid={!!errorFor(field)}
          className={`${inputClass} min-h-[44px] read-only:text-gray-600`}
        />
      )}
    </FormField>
  );

  return (
    <form onSubmit={submit} noValidate className={`${panelClass} p-4 sm:p-6 max-w-3xl space-y-5`}>
      <FormMessage>{blocked ? 'No answer from the server. It may have been saved, so ask someone who can see the candidates before you add it again.' : message}</FormMessage>
      <div className="grid sm:grid-cols-2 gap-5">
        {input('name', 'Name', { required: true })}
        {seesAllCompanies(hasPermission) || !form.company ? (
          <FormField id="candidate-company" label="Company" required error={errorFor('company')}>
            {(d) => (
              <select
                id="candidate-company"
                value={form.company}
                onChange={(e) => setForm((f) => ({ ...f, company: e.target.value, opening: '', owner: [] }))}
                aria-describedby={d}
                className={`${inputClass} min-h-[44px]`}
              >
                <option value="" disabled>Choose a company</option>
                {COMPANIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
            )}
          </FormField>
        ) : (
          <div className="text-sm">
            <p className="font-medium text-gray-800 mb-1">Company</p>
            <p className="py-2.5 text-gray-900">{companyLabel(form.company)}</p>
            {errorFor('company') && <p role="alert" className="text-red-700">{errorFor('company')}</p>}
          </div>
        )}
        {input('phone', 'Phone', { type: 'tel', hint: 'A phone number or an email is needed.' })}
        {input('email', 'Email', { type: 'email' })}
        <FormField id="candidate-opening" label="Opening" error={errorFor('opening')}>
          {(d) => (
            <>
              <select id="candidate-opening" value={form.opening} onChange={chooseOpening} aria-describedby={d} className={`${inputClass} min-h-[44px]`}>
                <option value="">No opening, enter a position</option>
                {choices.map((o) => <option key={o.id} value={o.id}>{o.title}</option>)}
              </select>
              {openingsError && (
                <p role="alert" className="mt-1 text-sm text-red-700">
                  Could not load openings. <button type="button" onClick={reloadOpenings} className="underline font-medium">Reload them</button>
                </p>
              )}
            </>
          )}
        </FormField>
        {input('position_applied', 'Position', { readOnly: Boolean(form.opening), hint: form.opening ? 'Taken from the opening.' : undefined })}
        {input('source', 'Source', { hint: 'For example referral, Indeed or walk-in.' })}
        <StaffPicker id="candidate-owner" label="Owner" company={form.company} selected={form.owner} onChange={(owner) => setForm((f) => ({ ...f, owner }))} error={errorFor('owner')} />
      </div>
      <FormField id="candidate-resume" label={candidate?.resume_url ? 'Replace resume' : 'Resume (optional)'} error={errorFor('resume')} hint="PDF, Word, JPG or PNG, at most 10 MB.">
        {(d) => (
          <input
            id="candidate-resume"
            type="file"
            accept={FILE_ACCEPT}
            onChange={chooseFile}
            aria-describedby={d}
            className="block w-full text-sm text-gray-700 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 file:mr-3 file:min-h-[44px] file:px-4 file:rounded-xl file:border file:border-solid file:border-gray-200 file:bg-white file:text-sm file:font-medium file:text-gray-700 file:cursor-pointer"
          />
        )}
      </FormField>
      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
        <button type="button" onClick={() => { if (okToDiscard(dirty)) navigate(-1); }} disabled={saving} className={secondaryButtonClass}>{blocked ? 'Close' : 'Cancel'}</button>
        {!blocked && (
          <button type="submit" disabled={saving} className={primaryButtonClass}>
            {saving && <Loader2 size={16} className="motion-safe:animate-spin" aria-hidden="true" />}
            {saving ? 'Saving...' : candidate ? 'Save changes' : unsure ? 'Try again' : 'Add candidate'}
          </button>
        )}
      </div>
    </form>
  );
}

function CandidateFormScreen({ id }) {
  const api = useCandidatesApi();
  const { state } = useLocation();
  const { data, error, reload } = useLoad(useCallback(() => (id ? api.detail(id) : Promise.resolve(null)), [api, id]));
  const { data: openings, error: openingsError, reload: reloadOpenings } = useLoad(useCallback(() => api.openings('open'), [api]));
  const ready = !id || data;
  const [dirty, setDirty] = useState(false);

  return (
    <Page back={`/candidates${state?.from || ''}`} onBack={() => okToDiscard(dirty)} title={id ? 'Edit candidate' : 'Add candidate'}>
      {error && <ErrorPanel title="Could not load this candidate." error={error} onRetry={error.status === 404 ? undefined : reload} />}
      {!error && !ready && <PageSkeleton label="Loading candidate" />}
      {!error && id && data && !data.can?.edit && <ErrorPanel title="You cannot edit this candidate." />}
      {!error && ready && (!id || data.can?.edit) && (
        <CandidateForm candidate={id ? data : null} openings={openings?.results || []} openingsError={openingsError} reloadOpenings={reloadOpenings} onDirty={setDirty} />
      )}
    </Page>
  );
}

export default function CandidateFormPage() {
  const { id } = useParams();
  return <CandidateFormScreen key={id || 'new'} id={id} />;
}
