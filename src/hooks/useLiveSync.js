import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { applyRowChange, sameRow } from '../utils/liveRows';
import { supabase } from '../utils/supabase';
import { useAuth } from './useAuth';
import { useSubscription } from './useSubscription';

const TABLES = ['deals', 'customers', 'activities'];

/**
 * Shows changes made on another device or tab without a refresh.
 * Mounted once, in the app layout.
 */
export function useLiveSync() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { isGuestAccount } = useSubscription();
  const userId = isGuestAccount ? null : user?.id;

  useEffect(() => {
    if (!userId) return undefined;
    let connectedBefore = false;

    const onChange = (table) => (change) => {
      const row = change.new;
      if (table === 'activities') {
        // Several lists hold activities (all, per deal), so read those again when something really changed
        const shown = queryClient.getQueriesData({ queryKey: ['activities', userId] }).flatMap(([, rows]) => rows || []);
        const changed = change.eventType === 'DELETE' ? shown.some((r) => r.id === change.old?.id) : !shown.some((r) => sameRow(r, row));
        if (changed) queryClient.invalidateQueries({ queryKey: ['activities'] });
        return;
      }
      queryClient.setQueriesData({ queryKey: [table, userId] }, (rows) => (Array.isArray(rows) ? applyRowChange(rows, change) : rows));
      if (change.eventType === 'UPDATE') queryClient.invalidateQueries({ queryKey: ['trash'] });
    };

    const channel = supabase.channel(`live:${userId}`);
    for (const table of TABLES) {
      const mine = { schema: 'public', table, filter: `owner_id=eq.${userId}` };
      channel
        .on('postgres_changes', { event: 'INSERT', ...mine }, onChange(table))
        .on('postgres_changes', { event: 'UPDATE', ...mine }, onChange(table))
        // Deletes carry only the id, so they cannot be filtered by owner
        .on('postgres_changes', { event: 'DELETE', schema: 'public', table }, onChange(table));
    }
    channel.subscribe((status) => {
      if (status !== 'SUBSCRIBED') return;
      // Whatever changed while the connection was down never arrives, so read the lists again
      if (connectedBefore) TABLES.forEach((table) => queryClient.invalidateQueries({ queryKey: [table] }));
      connectedBefore = true;
    });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, queryClient]);
}
