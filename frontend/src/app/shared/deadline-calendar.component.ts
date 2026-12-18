import { Component, Input, computed, signal, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { TPipe } from './t.pipe';
import { I18nService } from '../core/i18n.service';
export interface CalendarEvent {
  date: string; // AAAA-MM-JJ
  titre: string;
  sousTitre?: string;
  lien: string;
  kind: 'candidature' | 'favori';
}

interface Day {
  iso: string;
  day: number;
  inMonth: boolean;
  today: boolean;
  events: CalendarEvent[];
}

const WEEKDAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

const toIso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Calendrier mensuel des dates limites (candidatures en cours et favoris). */
@Component({
  selector: 'app-deadline-calendar',
  standalone: true,
  imports: [TPipe, RouterLink],
  template: `
    <div class="card p-4">
      <div class="mb-3 flex items-center justify-between">
        <h2 class="text-lg font-semibold">{{ 'Calendrier des échéances' | t }}</h2>
        <div class="flex items-center gap-1">
          <button type="button" class="rounded-champ px-2 py-1 hover:bg-surface" (click)="shift(-1)" [attr.aria-label]="'Mois précédent' | t">‹</button>
          <span class="min-w-32 text-center text-sm font-semibold capitalize">{{ monthLabel() }}</span>
          <button type="button" class="rounded-champ px-2 py-1 hover:bg-surface" (click)="shift(1)" [attr.aria-label]="'Mois suivant' | t">›</button>
        </div>
      </div>

      <div class="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-muted" aria-hidden="true">
        @for (d of weekdays; track d) {
          <span>{{ d | t }}</span>
        }
      </div>
      <div class="mt-1 grid grid-cols-7 gap-1" role="grid" [attr.aria-label]="'Échéances de {mois}' | t: { mois: monthLabel() }">
        @for (day of days(); track day.iso) {
          <button
            type="button"
            role="gridcell"
            class="flex aspect-square flex-col items-center justify-start rounded-lg p-1 text-xs transition"
            [class.text-muted]="!day.inMonth"
            [class.opacity-40]="!day.inMonth"
            [class.ring-2]="day.today"
            [class.ring-sillage]="day.today"
            [class.bg-surface]="day.events.length && selected() !== day.iso"
            [class.bg-sillage]="selected() === day.iso"
            [class.text-white]="selected() === day.iso"
            [disabled]="!day.events.length"
            (click)="selected.set(selected() === day.iso ? null : day.iso)"
            [attr.aria-label]="day.events.length ? ('{jour} : {n} échéance(s)' | t: { jour: day.day, n: day.events.length }) : null"
          >
            <span class="font-semibold">{{ day.day }}</span>
            @if (day.events.length) {
              <span class="mt-0.5 flex gap-0.5">
                @for (e of day.events.slice(0, 3); track $index) {
                  <span class="h-1.5 w-1.5 rounded-full" [class]="e.kind === 'candidature' ? 'bg-elan' : 'bg-sillage'" [class.bg-white]="selected() === day.iso"></span>
                }
              </span>
            }
          </button>
        }
      </div>

      <div class="mt-3 flex gap-4 text-xs text-muted">
        <span class="flex items-center gap-1"><span class="h-2 w-2 rounded-full bg-elan"></span> {{ 'Candidature en cours' | t }}</span>
        <span class="flex items-center gap-1"><span class="h-2 w-2 rounded-full bg-sillage"></span> {{ 'Favori' | t }}</span>
      </div>

      <ul class="mt-4 space-y-2">
        @for (e of listed(); track e.lien + e.date) {
          <li>
            <a [routerLink]="e.lien" class="flex items-start justify-between gap-3 rounded-lg p-2 text-sm hover:bg-surface">
              <span>
                <span class="font-semibold">{{ e.titre }}</span>
                @if (e.sousTitre) { <span class="block text-xs text-muted">{{ e.sousTitre | t }}</span> }
              </span>
              <span class="shrink-0 text-xs font-semibold" [class.text-elan-profond]="e.kind === 'candidature'">{{ format(e.date) }}</span>
            </a>
          </li>
        } @empty {
          <li class="text-sm text-muted">{{ 'Aucune échéance à venir.' | t }}</li>
        }
      </ul>
    </div>
  `,
})
export class DeadlineCalendarComponent {
  private readonly i18n = inject(I18nService);
  @Input() set events(value: CalendarEvent[]) {
    this._events.set(value ?? []);
  }

  readonly weekdays = WEEKDAYS;
  private readonly _events = signal<CalendarEvent[]>([]);
  private readonly cursor = signal(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  readonly selected = signal<string | null>(null);

  readonly monthLabel = computed(() =>
    this.cursor().toLocaleDateString(this.i18n.locale(), { month: 'long', year: 'numeric' }),
  );

  readonly days = computed<Day[]>(() => {
    const first = this.cursor();
    const start = new Date(first);
    start.setDate(1 - ((first.getDay() + 6) % 7)); // lundi
    const todayIso = toIso(new Date());
    const byDate = new Map<string, CalendarEvent[]>();
    for (const e of this._events()) byDate.set(e.date, [...(byDate.get(e.date) ?? []), e]);

    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      const iso = toIso(d);
      return {
        iso,
        day: d.getDate(),
        inMonth: d.getMonth() === first.getMonth(),
        today: iso === todayIso,
        events: byDate.get(iso) ?? [],
      };
    });
  });

  /** Échéances du jour choisi, sinon les 5 prochaines. */
  readonly listed = computed(() => {
    const day = this.selected();
    if (day) return this._events().filter((e) => e.date === day);
    const today = toIso(new Date());
    return this._events()
      .filter((e) => e.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 5);
  });

  shift(months: number): void {
    const c = this.cursor();
    this.cursor.set(new Date(c.getFullYear(), c.getMonth() + months, 1));
    this.selected.set(null);
  }

  format(iso: string): string {
    return new Date(`${iso}T12:00:00`).toLocaleDateString(this.i18n.locale(), { day: 'numeric', month: 'short' });
  }
}
