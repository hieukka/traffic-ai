import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { TrafficWebSocketClient } from '@/services/ws';
import { pushLocalAlert } from '@/services/notifications';
import { useAuthStore } from '@/store/authStore';
import type { RealtimeEvent } from '@/types';

export function useRealtimeEvents() {
  const token = useAuthStore((s) => s.token);
  const queryClient = useQueryClient();
  const [connected, setConnected] = useState(false);
  const [lastEvent, setLastEvent] = useState<RealtimeEvent | null>(null);

  useEffect(() => {
    if (!token) {
      setConnected(false);
      return;
    }

    const client = new TrafficWebSocketClient(
      (event) => {
        if (event.type === 'heartbeat') return;
        setLastEvent(event);

        queryClient.invalidateQueries({ queryKey: ['dashboard'] });
        if (event.type.startsWith('violation')) {
          queryClient.invalidateQueries({ queryKey: ['violations'] });
          queryClient.invalidateQueries({ queryKey: ['analytics'] });
        }
        if (event.type.startsWith('camera')) {
          queryClient.invalidateQueries({ queryKey: ['cameras'] });
        }

        if (event.severity === 'critical' || event.severity === 'warning') {
          void pushLocalAlert(event.title, event.message);
        }
      },
      (isConnected) => setConnected(isConnected)
    );

    client.connect();
    return () => client.disconnect();
  }, [token, queryClient]);

  return { connected, lastEvent };
}
