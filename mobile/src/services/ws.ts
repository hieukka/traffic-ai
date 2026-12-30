import { WS_URL } from './api';
import { useAuthStore } from '@/store/authStore';
import type { RealtimeEvent } from '@/types';

type EventHandler = (event: RealtimeEvent) => void;
type StatusHandler = (connected: boolean) => void;

export class TrafficWebSocketClient {
  private socket: WebSocket | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private closedByUser = false;
  private onEvent: EventHandler;
  private onStatus?: StatusHandler;

  constructor(onEvent: EventHandler, onStatus?: StatusHandler) {
    this.onEvent = onEvent;
    this.onStatus = onStatus;
  }

  connect(): void {
    this.closedByUser = false;
    const token = useAuthStore.getState().token;
    if (!token) return;

    const url = `${WS_URL}?token=${encodeURIComponent(token)}`;
    this.socket = new WebSocket(url);

    this.socket.onopen = () => {
      this.onStatus?.(true);
    };

    this.socket.onmessage = (evt) => {
      try {
        const parsed = JSON.parse(evt.data) as RealtimeEvent;
        this.onEvent(parsed);
      } catch {
        // Ignore malformed messages
      }
    };

    this.socket.onclose = () => {
      this.onStatus?.(false);
      if (!this.closedByUser) {
        this.reconnectTimer = setTimeout(() => this.connect(), 4000);
      }
    };

    this.socket.onerror = () => {
      this.socket?.close();
    };
  }

  disconnect(): void {
    this.closedByUser = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.socket?.close();
    this.socket = null;
  }
}
