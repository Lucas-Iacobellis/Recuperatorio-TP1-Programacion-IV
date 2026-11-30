import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { AuthService } from './auth.service';
import { StoreService } from './store.service';

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly store = inject(StoreService);
  private readonly auth = inject(AuthService);
  private readonly fired = new Set<string>();

  readonly mine = computed(() => this.store.notifications()
    .filter((n) => n.user_id === this.auth.user()?.id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at)));
  readonly unread = computed(() => this.mine().filter((n) => !n.read).length);
  readonly enabled = signal(false);

  constructor() {
    if (typeof Notification !== 'undefined') this.enabled.set(Notification.permission === 'granted');
    effect(() => {
      if (!this.enabled()) return;
      for (const n of this.mine()) {
        if (!n.read && !this.fired.has(n.id)) {
          this.fired.add(n.id);
          try { new Notification(n.title, { body: n.body }); } catch { /* permiso denegado */ }
        }
      }
    });
  }

  async requestPermission(): Promise<void> {
    if (typeof Notification === 'undefined') return;
    const result = await Notification.requestPermission();
    this.enabled.set(result === 'granted');
  }

  markAllRead(): void {
    const u = this.auth.user();
    if (u) this.store.markNotificationsRead(u.id);
  }
}
