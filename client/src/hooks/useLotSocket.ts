import { useEffect, useMemo, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { SOCKET_BASE_URL } from '../api/axios';
import type { BayAvailabilityState } from '../types';

export interface BaySocketUpdate {
  lotId: number;
  slotId: number;
  state: BayAvailabilityState;
  holdExpiresAt?: string | null;
}

interface UseLotSocketOptions {
  lotIds: number[];
  token?: string | null;
  joinOwnerRoom?: boolean;
  onBayUpdate?: (update: BaySocketUpdate) => void;
  onOwnerEvent?: (event: string, payload: Record<string, unknown>) => void;
}

export function useLotSocket({
  lotIds,
  token,
  joinOwnerRoom = false,
  onBayUpdate,
  onOwnerEvent,
}: UseLotSocketOptions) {
  const [isConnected, setIsConnected] = useState(false);

  // Refs eliminate stale closures without tearing down Socket.io on every render
  const onBayUpdateRef = useRef(onBayUpdate);
  const onOwnerEventRef = useRef(onOwnerEvent);

  useEffect(() => {
    onBayUpdateRef.current = onBayUpdate;
    onOwnerEventRef.current = onOwnerEvent;
  }, [onBayUpdate, onOwnerEvent]);

  // Stable string key prevents socket reconnect churn when parent re-fetches stats
  const lotIdsKey = useMemo(
    () =>
      Array.from(new Set(lotIds.filter((id) => Number.isInteger(id) && id > 0)))
        .sort((a, b) => a - b)
        .join(','),
    [lotIds]
  );

  useEffect(() => {
    if (!lotIdsKey && !joinOwnerRoom) return;

    const ids = lotIdsKey ? lotIdsKey.split(',').map(Number) : [];
    const socket: Socket = io(SOCKET_BASE_URL, {
      reconnection: true,
      reconnectionAttempts: 8,
      reconnectionDelay: 1000,
      auth: token ? { token } : undefined,
    });

    const subscribeAll = () => {
      ids.forEach((id) => socket.emit('joinLot', id));
      if (joinOwnerRoom && token) {
        socket.emit('joinOwnerRoom');
      }
    };

    socket.on('connect', () => {
      setIsConnected(true);
      subscribeAll();
    });

    socket.on('disconnect', () => {
      setIsConnected(false);
    });

    socket.on('bayUpdate', (payload: BaySocketUpdate) => {
      onBayUpdateRef.current?.(payload);
    });

    const ownerEvents = ['bookingCreated', 'bookingConfirmed', 'gateCheckIn', 'gateCheckOut'] as const;
    ownerEvents.forEach((ev) => {
      socket.on(ev, (payload: Record<string, unknown>) => {
        onOwnerEventRef.current?.(ev, payload);
      });
    });

    return () => {
      ids.forEach((id) => socket.emit('leaveLot', id));
      socket.disconnect();
    };
  }, [lotIdsKey, joinOwnerRoom, token]);

  return { isConnected };
}
