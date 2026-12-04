import React, { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { useHandoverApi } from '../../hooks/useHandoverApi';
import { errorDetail } from './serverErrors';
import { secondaryButtonClass } from './itemTypes';

const SHOW_SECONDS = 15;

// Shows the vault password in place for 15 seconds. The password lives only in this component's state.
export default function RevealButton({ itemId, caseId, label }) {
  const api = useHandoverApi();
  const [password, setPassword] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const timer = useRef(null);
  const mounted = useRef(true);

  const stopTimer = () => {
    clearInterval(timer.current);
    timer.current = null;
  };

  const hide = () => {
    stopTimer();
    setPassword(null);
    setSecondsLeft(0);
  };

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      clearInterval(timer.current);
      timer.current = null;
    };
  }, []);

  // When the countdown reaches zero, stop the interval and drop the password.
  useEffect(() => {
    if (password !== null && secondsLeft <= 0) {
      clearInterval(timer.current);
      timer.current = null;
      setPassword(null);
    }
  }, [password, secondsLeft]);

  const reveal = async () => {
    hide();
    setError('');
    setLoading(true);
    try {
      const data = await api.reveal(itemId, caseId);
      if (!mounted.current) return;
      setPassword(data?.password ?? '');
      setSecondsLeft(SHOW_SECONDS);
      timer.current = setInterval(() => setSecondsLeft((s) => s - 1), 1000);
    } catch (err) {
      if (mounted.current) setError(errorDetail(err, 'Could not reveal the password.'));
    } finally {
      if (mounted.current) setLoading(false);
    }
  };

  if (password !== null) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          readOnly
          autoComplete="off"
          spellCheck={false}
          value={password}
          aria-label={`Password for ${label}`}
          className="font-mono text-sm px-3 py-2 min-h-[44px] w-full sm:w-56 bg-amber-50 border border-amber-200 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
          onFocus={(e) => e.target.select()}
        />
        <span className="text-xs text-gray-600" aria-live="polite">Hides in {secondsLeft}s</span>
        <button type="button" onClick={hide} className={secondaryButtonClass}>
          <EyeOff size={16} aria-hidden="true" /> Hide now
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={reveal}
        disabled={loading}
        aria-label={`Reveal password for ${label}`}
        className={`${secondaryButtonClass} disabled:opacity-50`}
      >
        {loading ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
        Reveal password
      </button>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </div>
  );
}
