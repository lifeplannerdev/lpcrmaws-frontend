import React, { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useCandidatesApi } from '../../hooks/useCandidatesApi';
import { HireDialog, RejectDialog } from './StageDialogs';
import { stageOf } from './stages';

// Moves a candidate. A plain move shows at once and is put back on failure; rejecting and hiring ask first.
// show(candidate) draws the candidate in its (new) stage, reload() asks the server for the truth.
// hold() keeps slower reads off the screen until the move is answered; `reloadAfter` also reads again after a success.
export function useStageMove({ show, reload, hold, reloadAfter = false }) {
  const api = useCandidatesApi();
  const [asking, setAsking] = useState(null);
  const moving = useRef(new Set());

  const done = (candidate) => {
    show(candidate);
    if (reloadAfter) reload();
    toast.success(`${candidate.name} is now in ${stageOf(candidate.stage).label}`);
  };

  const move = async (candidate, stage) => {
    if (stage === candidate.stage || moving.current.has(candidate.id)) return;
    if (stage === 'rejected' || stage === 'hired') {
      setAsking({ candidate, stage });
      return;
    }
    moving.current.add(candidate.id);
    const release = hold();
    show({ ...candidate, stage });
    try {
      done(await api.moveStage(candidate.id, stage));
    } catch (err) {
      show(candidate);
      if (err.lost) reload();
      toast.error(err.message);
    } finally {
      moving.current.delete(candidate.id);
      release();
    }
  };

  const close = () => setAsking(null);
  const finish = async (request) => {
    try {
      done(await request);
      close();
    } catch (err) {
      if (err.lost) reload();
      throw err;
    }
  };

  let dialog = null;
  if (asking?.stage === 'rejected') {
    dialog = <RejectDialog candidate={asking.candidate} onClose={close} onSubmit={(reason) => finish(api.moveStage(asking.candidate.id, 'rejected', reason))} />;
  } else if (asking) {
    dialog = <HireDialog candidate={asking.candidate} onClose={close} onSubmit={(userId) => finish(api.hire(asking.candidate.id, userId))} />;
  }
  return { move, dialog };
}
