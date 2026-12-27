'use client';

import { useState } from 'react';
import { ApiError, apiFetch } from '../../../lib/apiClient';

type Options = { listingId: string; onRefresh: () => void; onError: (message: string | null) => void };

/** Removing photos with Undo. Both show at once; the server catches up behind. */
export const useRoomRemoval = ({ listingId, onRefresh, onError }: Options) => {
  const [hidden, setHidden] = useState<string[]>([]);
  // Confirmed removals, oldest first: Undo brings back the last one.
  const [undoable, setUndoable] = useState<string[]>([]);
  const [restoring, setRestoring] = useState(false);
  const url = (roomId: string) => `/api/app/listings/${listingId}/rooms/${roomId}`;
  const show = (roomId: string) => setHidden((prev) => prev.filter((id) => id !== roomId));

  const remove = async (roomId: string) => {
    onError(null);
    setHidden((prev) => [...prev, roomId]);
    try {
      await apiFetch(url(roomId), { method: 'DELETE' });
      setUndoable((prev) => [...prev, roomId]);
      onRefresh();
    } catch (err) {
      show(roomId);
      onError(err instanceof ApiError ? err.message : 'Could not remove that photo.');
    }
  };

  const undo = async () => {
    const roomId = undoable.at(-1);
    if (!roomId || restoring) return;
    onError(null);
    setRestoring(true);
    try {
      await apiFetch(`${url(roomId)}/restore`, { method: 'POST' });
      setUndoable((prev) => prev.filter((id) => id !== roomId));
      show(roomId);
      onRefresh();
    } catch (err) {
      // Gone for good: drop it, so Undo moves on to the one before.
      if (err instanceof ApiError && err.status === 404) setUndoable((prev) => prev.filter((id) => id !== roomId));
      onError(err instanceof ApiError ? err.message : 'Could not bring that photo back. Try again.');
    } finally {
      setRestoring(false);
    }
  };

  return { hidden, removedCount: undoable.length, restoring, remove, undo };
};
