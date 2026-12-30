import { useCallback, useRef, useState } from 'react';
import { splitServerErrors } from '../Components/handover/serverErrors';

const IDLE = { saving: false, errors: {}, message: '', lost: false };

// One save at a time. Errors for `fields` go next to the field, the rest into `message`.
// With `once`, a save whose answer was lost blocks every further one until unblock(): sending it again could add it twice.
export function useSubmit(fields = [], { once = false } = {}) {
  const [state, setState] = useState(IDLE);
  const running = useRef(false);
  const stopped = useRef(false);
  const names = fields.join();

  const run = useCallback(async (save) => {
    if (running.current || stopped.current) return false;
    running.current = true;
    setState({ ...IDLE, saving: true });
    try {
      await save();
      setState(IDLE);
      return true;
    } catch (err) {
      const { fields: errors, message } = splitServerErrors(err, names.split(','), 'Could not save. Try again.');
      stopped.current = once && Boolean(err.lost);
      setState({ saving: false, errors, message, lost: Boolean(err.lost) });
      return false;
    } finally {
      running.current = false;
    }
  }, [names, once]);

  const refuse = useCallback((errors, message = '') => {
    if (!stopped.current) setState({ ...IDLE, errors, message });
  }, []);
  const unblock = useCallback(() => {
    stopped.current = false;
    setState(IDLE);
  }, []);
  const errorFor = (name) => (state.errors[name] ? [].concat(state.errors[name]).join(' ') : '');
  return { ...state, blocked: once && state.lost, run, refuse, unblock, errorFor };
}
