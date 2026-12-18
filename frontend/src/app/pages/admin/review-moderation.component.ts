import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { ModeratedReview, ReviewCounts, ReviewFilter } from '../../core/models';
import { FrDatePipe } from '../../shared/fr-date.pipe';
import { SpaceLayoutComponent } from '../../shared/space-layout.component';
import { StarsComponent } from '../../shared/stars.component';

import { TPipe } from '../../shared/t.pipe';
const CRITERES: Record<string, string> = {
  encadrement: 'Encadrement',
  missions: 'Missions',
  apprentissage: 'Apprentissage',
  ambiance: 'Ambiance',
  gratification: 'Gratification',
};

/** Modération des avis : en attente, signalés, publiés, rejetés, avec historique. */
@Component({
  selector: 'app-review-moderation',
  standalone: true,
  imports: [TPipe, RouterLink, SpaceLayoutComponent, StarsComponent, FrDatePipe],
  template: `
    <app-space-layout [titre]="auth.isPlatformAdmin() ? 'Modération des avis' : 'Avis de mes étudiants'"
                      [sousTitre]="auth.isPlatformAdmin() ? 'Tous les avis du site. Chaque école modère d’abord ceux de ses étudiants.' : 'Avis déposés par vos étudiants. Un avis publié doit être respectueux et factuel.'">
      <div class="mb-4 flex gap-2 overflow-x-auto border-b border-bordure" role="tablist">
        @for (t of tabs; track t.value) {
          <button type="button" role="tab" class="flex shrink-0 items-center gap-2 px-3 py-2 text-sm font-semibold" [attr.aria-selected]="tab() === t.value"
                  [class.border-b-2]="tab() === t.value" [class.border-sillage]="tab() === t.value" [class.text-sillage]="tab() === t.value"
                  (click)="load(t.value)">
            {{ t.label | t }}
            @if (counts(); as c) { <span class="chip">{{ c[t.value] }}</span> }
          </button>
        }
      </div>

      @if (message()) { <p class="mb-3 rounded-champ bg-sillage/10 p-3 text-sm text-sillage" role="status">{{ message() | t }}</p> }

      @if (loading()) {
        <p class="text-muted">{{ 'Chargement…' | t }}</p>
      } @else {
        <div class="space-y-4">
          @for (r of reviews(); track r.id) {
            <article class="card p-5">
              <div class="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <a [routerLink]="['/entreprises', r.companyId]" [queryParams]="{ onglet: 'avis' }" class="font-semibold hover:text-sillage">{{ r.entreprise }}</a>
                  <p class="text-sm text-muted">{{ r.auteur }} · {{ r.contexte | t }} · {{ r.creeLe | frDate }}</p>
                  @if (r.verifie) { <span class="chip mt-1 bg-valide/15 text-valide-profond">{{ 'Stage vérifié' | t }}</span> }
                </div>
                <div class="text-right">
                  <app-stars [value]="r.noteGlobale" />
                  <p class="text-sm font-semibold">{{ r.noteGlobale }}/5</p>
                </div>
              </div>
              <p class="mt-3 text-sm">« {{ r.commentaire }} »</p>
              <dl class="mt-3 grid grid-cols-2 gap-2 text-xs text-muted sm:grid-cols-5">
                @for (k of noteKeys(r); track k) {
                  <div><dt>{{ label(k) | t }}</dt><dd class="font-semibold text-encre">{{ r.notes[k] }}/5</dd></div>
                }
              </dl>
              @if (r.signale) {
                <p class="mt-3 rounded-champ border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                  <strong>{{ 'Signalé' | t }}</strong>@if (r.signaleLe) { {{ 'le' | t }} {{ r.signaleLe | frDate }} } : {{ r.motifSignalement }}
                </p>
              }
              @if (r.moderePar) {
                <p class="mt-2 text-xs text-muted">{{ (r.statut === 'publie' ? 'Publié' : r.statut === 'rejete' ? 'Rejeté' : 'Traité') | t }} {{ 'par' | t }} {{ r.moderePar }}@if (r.modereLe) { {{ 'le' | t }} {{ r.modereLe | frDate }} }</p>
              }
              <div class="mt-3 flex flex-wrap gap-2 border-t border-bordure pt-3">
                @if (r.statut !== 'publie' || r.signale) {
                  <button type="button" class="btn-primary" (click)="decide(r, 'publie')" [disabled]="busyId() === r.id">
                    {{ (r.signale && r.statut === 'publie' ? 'Garder en ligne' : 'Publier') | t }}
                  </button>
                }
                @if (r.statut !== 'rejete') {
                  <button type="button" class="btn-secondary border-rose-600 text-rose-700" (click)="decide(r, 'rejete')" [disabled]="busyId() === r.id">
                    {{ (r.statut === 'publie' ? 'Retirer' : 'Rejeter') | t }}
                  </button>
                }
              </div>
            </article>
          } @empty {
            <p class="card p-6 text-center text-muted">{{ 'Aucun avis dans cette liste.' | t }}</p>
          }
        </div>
      }
    </app-space-layout>
  `,
})
export class ReviewModerationComponent {
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthService);

  readonly tabs: { value: ReviewFilter; label: string }[] = [
    { value: 'en_attente', label: 'En attente' },
    { value: 'signale', label: 'Signalés' },
    { value: 'publie', label: 'Publiés' },
    { value: 'rejete', label: 'Rejetés' },
  ];
  readonly tab = signal<ReviewFilter>('en_attente');
  readonly reviews = signal<ModeratedReview[]>([]);
  readonly counts = signal<ReviewCounts | null>(null);
  readonly loading = signal(true);
  readonly message = signal('');
  readonly busyId = signal<number | null>(null);

  constructor() {
    const initial = inject(ActivatedRoute).snapshot.queryParamMap.get('onglet') as ReviewFilter | null;
    this.load(this.tabs.some((t) => t.value === initial) ? initial! : 'en_attente');
  }

  load(tab: ReviewFilter): void {
    this.tab.set(tab);
    this.loading.set(true);
    this.refreshCounts();
    this.api.reviews(tab).subscribe({
      next: (list) => {
        this.reviews.set(list);
        this.loading.set(false);
      },
      error: () => {
        this.message.set('Impossible de charger les avis.');
        this.loading.set(false);
      },
    });
  }

  decide(review: ModeratedReview, statut: 'publie' | 'rejete'): void {
    this.busyId.set(review.id);
    this.api.moderateReview(review.id, statut).subscribe({
      next: () => {
        this.reviews.update((list) => list.filter((r) => r.id !== review.id));
        this.busyId.set(null);
        this.refreshCounts();
        this.message.set(statut === 'publie' ? 'Avis publié. L’auteur est prévenu.' : 'Avis rejeté. L’auteur est prévenu.');
      },
      error: (err) => {
        this.busyId.set(null);
        this.message.set(err.error?.message ?? 'Action impossible.');
      },
    });
  }

  noteKeys(r: ModeratedReview): string[] {
    return Object.keys(r.notes ?? {});
  }

  label(key: string): string {
    return CRITERES[key] ?? key;
  }

  private refreshCounts(): void {
    this.api.reviewCounts().subscribe({ next: (c) => this.counts.set(c), error: () => undefined });
  }
}
