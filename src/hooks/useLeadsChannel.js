import { useEffect, useRef } from 'react';
import { usePusher } from '../context/PusherContext';
import { useAuth } from '../context/AuthContext';

export const useLeadsChannel = ({
  onLeadCreated,
  onLeadUpdated,
  onLeadDeleted,
} = {}) => {
  const { pusher, isReady } = usePusher();
  const { user } = useAuth();

  const onLeadCreatedRef = useRef(onLeadCreated);
  const onLeadUpdatedRef = useRef(onLeadUpdated);
  const onLeadDeletedRef = useRef(onLeadDeleted);

  useEffect(() => {
    onLeadCreatedRef.current = onLeadCreated;
    onLeadUpdatedRef.current = onLeadUpdated;
    onLeadDeletedRef.current = onLeadDeleted;
  });

  // People who see every lead get events on the shared channel; everyone else
  // gets the events of their own leads on their user channel. Someone can get
  // one event on both, so the second copy is dropped.
  useEffect(() => {
    if (!isReady || !pusher) return;

    const sharedName = 'private-leads-updates';
    const channels = [pusher.subscribe(sharedName)];
    if (user?.id) channels.push(pusher.subscribe(`private-user-${user.id}`));

    const unpaired = []; // events seen on one channel only, newest last
    const bound = [];
    channels.forEach((channel) => {
      [
        ['lead.created', onLeadCreatedRef],
        ['lead.updated', onLeadUpdatedRef],
        ['lead.deleted', onLeadDeletedRef],
      ].forEach(([event, callbackRef]) => {
        const handler = (data) => {
          const key = event + JSON.stringify(data);
          const copy = unpaired.findIndex((seen) => seen.key === key && seen.channel !== channel);
          if (copy !== -1) {
            unpaired.splice(copy, 1);
            return;
          }
          unpaired.push({ key, channel });
          if (unpaired.length > 100) unpaired.shift();
          callbackRef.current?.(data);
        };
        channel.bind(event, handler);
        bound.push([channel, event, handler]);
      });
    });

    return () => {
      bound.forEach(([channel, event, handler]) => channel.unbind(event, handler));
      // The user channel is shared with useUserChannel, so it stays subscribed
      pusher.unsubscribe(sharedName);
    };
  }, [isReady, pusher, user?.id]);
};
