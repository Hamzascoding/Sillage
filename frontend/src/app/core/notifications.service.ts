import { Injectable, OnDestroy, effect, inject, signal } from '@angular/core';
import { ApiService } from './api.service';
import { AuthService } from './auth.service';
import { AppNotification } from './models';

const REFRESH_MS = 60_000;

/** Notifications internes de l'utilisateur connecté, rafraîchies chaque minute. */
@Injectable({ providedIn: 'root' })
export class NotificationsService implements OnDestroy {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);

  readonly items = signal<AppNotification[]>([]);
  readonly unread = signal(0);
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    effect(() => {
      this.stop();
      if (this.auth.isLoggedIn()) {
        this.refresh();
        this.timer = setInterval(() => this.refresh(), REFRESH_MS);
      } else {
        this.items.set([]);
        this.unread.set(0);
      }
    });
  }

  refresh(): void {
    if (!this.auth.isLoggedIn()) return;
    this.api.notifications().subscribe({
      next: ({ items, nonLues }) => {
        this.items.set(items);
        this.unread.set(nonLues);
      },
      error: () => undefined,
    });
  }

  markRead(notification: AppNotification): void {
    if (notification.lu) return;
    this.items.update((list) => list.map((n) => (n.id === notification.id ? { ...n, lu: true } : n)));
    this.unread.update((n) => Math.max(0, n - 1));
    this.api.markNotificationRead(notification.id).subscribe({ error: () => this.refresh() });
  }

  markAllRead(): void {
    this.items.update((list) => list.map((n) => ({ ...n, lu: true })));
    this.unread.set(0);
    this.api.markAllNotificationsRead().subscribe({ error: () => this.refresh() });
  }

  private stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  ngOnDestroy(): void {
    this.stop();
  }
}
