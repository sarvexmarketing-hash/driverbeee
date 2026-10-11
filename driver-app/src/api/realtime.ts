import { API_BASE_URL } from './client';

export type RealtimeDriverCallback = (event: {
  eventType: 'INSERT' | 'UPDATE' | 'DELETE';
  table: string;
  booking: any;
}) => void;

export class DriverRealtimeClient {
  private pollInterval: any = null;
  private isRunning: boolean = false;
  private callbacks: Set<RealtimeDriverCallback> = new Set();
  private lastKnownId: string | null = null;

  subscribe(driverId: string, callback: RealtimeDriverCallback): () => void {
    this.callbacks.add(callback);

    if (!this.isRunning) {
      this.startPolling(driverId);
    }

    return () => {
      this.callbacks.delete(callback);
      if (this.callbacks.size === 0) {
        this.stopPolling();
      }
    };
  }

  private startPolling(driverId: string) {
    this.isRunning = true;
    this.pollInterval = setInterval(async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/bookings?driverId=${encodeURIComponent(driverId)}&status=assigned`);
        const json = await res.json();
        if (json.success && json.bookings && json.bookings.length > 0) {
          const latest = json.bookings[0];
          if (latest.id !== this.lastKnownId) {
            this.lastKnownId = latest.id;
            this.callbacks.forEach((cb) =>
              cb({
                eventType: 'INSERT',
                table: 'bookings',
                booking: latest,
              })
            );
          }
        }
      } catch {}
    }, 3000);
  }

  private stopPolling() {
    this.isRunning = false;
    if (this.pollInterval) {
      clearInterval(this.pollInterval);
      this.pollInterval = null;
    }
  }
}

export const driverRealtimeClient = new DriverRealtimeClient();
