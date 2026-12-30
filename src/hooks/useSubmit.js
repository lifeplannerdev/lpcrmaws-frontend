import { useCallback, useRef, useState } from 'react';
import { splitServerErrors } from '../Components/handover/serverErrors';

const IDLE = { saving: false, errors: {}, message: '', lost: false };

// One save at a time. Errors for `fields` go next to the field, the rest into `message`.
export function useSubmit(fields = []) {
  const [state, setState] = useState(IDLE);
  const running = useRef(false);
  const names = fields.join();

  const run = useCallback(async (save) => {
    if (running.current) return false;
    running.current = true;
    setState({ ...IDLE, saving: true });
    try {
      await save();
      setState(IDLE);
      return true;
    } catch (err) {
      const { fields: errors, message } = splitServerErrors(err, names.split(','), 'Could not save. Try again.');
      setState({ saving: false, errors, message, lost: Boolean(err.lost) });
      return false;
    } finally {
      running.current = false;
    }
  }, [names]);

  const refuse = useCallback((errors, message = '') => setState({ ...IDLE, errors, message }), []);
  const errorFor = (name) => (state.errors[name] ? [].concat(state.errors[name]).join(' ') : '');
  return { ...state, run, refuse, errorFor };
}
