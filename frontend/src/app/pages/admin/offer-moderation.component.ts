import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { ManagedOffer, OfferStatut } from '../../core/models';
import { FrDatePipe } from '../../shared/fr-date.pipe';
import { SpaceLayoutComponent } from '../../shared/space-layout.component';

import { TPipe } from '../../shared/t.pipe';
import { I18nService } from '../../core/i18n.service';
type Tab = Extract<OfferStatut, 'publiee' | 'rejetee'>;

/** Plateforme : les offres sont publiées directement ; l'administration retire le spam. */
@Component({
  selector: 'app-offer-moderation',
  standalone: true,
  imports: [TPipe, FormsModule, RouterLink, SpaceLayoutComponent, FrDatePipe],
  template: `
    <app-space-layout titre="Offres" sousTitre="Les entreprises publient directement. Retirez une offre fausse, en double ou hors sujet.">
      <div class="mb-4 flex gap-2 border-b border-bordure" role="tablist">
        @for (t of tabs; track t.value) {
          <button type="button" role="tab" class="px-3 py-2 text-sm font-semibold" [attr.aria-selected]="tab() === t.value"
                  [class.border-b-2]="tab() === t.value" [class.border-sillage]="tab() === t.value" [class.text-sillage]="tab() === t.value"
                  (click)="load(t.value)">{{ t.label | t }}</button>
        }
      </div>

      @if (message()) { <p class="mb-3 rounded-champ bg-sillage/10 p-3 text-sm text-sillage" role="status">{{ message() | t }}</p> }

      @if (loading()) {
        <p class="text-muted">{{ 'Chargement…' | t }}</p>
      } @else {
        <div class="space-y-4">
          @for (o of offers(); track o.id) {
            <article class="card p-5">
              <div class="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <a [routerLink]="['/offres', o.id]" class="text-lg font-semibold hover:text-sillage">{{ o.titre }}</a>
                  <p class="text-sm text-muted">{{ o.entreprise.nom }} · {{ o.type | t }} · {{ o.niveau | t }} · {{ o.ville }} · {{ o.mode | t }} · {{ o.dureeSemaines }} {{ 'sem.' | t }}@if (o.remunere) { · {{ 'Gratifié' | t }} }</p>
                  <p class="text-xs text-muted">{{ 'Date limite :' | t }} {{ o.dateLimite | frDate }}@if (o.publieLe) { {{ '· publiée le' | t }} {{ o.publieLe | frDate }} }</p>
                </div>
                @if (tab() === 'rejetee') {
                  <button type="button" class="btn-primary" (click)="decide(o, 'publiee')" [disabled]="busyId() === o.id">{{ 'Remettre en ligne' | t }}</button>
                }
              </div>
              <p class="mt-3 text-sm">{{ o.description }}</p>
              @if (o.missions.length) {
                <ul class="mt-2 list-disc pl-5 text-sm text-muted">@for (m of o.missions; track m) { <li>{{ m | t }}</li> }</ul>
              }
              @if (tab() !== 'rejetee') {
                <div class="mt-3 flex flex-col gap-2 border-t border-bordure pt-3 sm:flex-row">
                  <label class="flex-1">
                    <span class="sr-only">{{ 'Motif du refus' | t }}</span>
                    <input class="field" [(ngModel)]="motifs[o.id]" [placeholder]="'Motif du retrait (envoyé à l’entreprise)' | t" />
                  </label>
                  <button type="button" class="btn-secondary border-rose-600 text-rose-700" (click)="decide(o, 'rejetee')" [disabled]="busyId() === o.id">
                    {{ 'Retirer du site' | t }}
                  </button>
                </div>
              }
            </article>
          } @empty {
            <p class="card p-6 text-center text-muted">{{ 'Aucune offre.' | t }}</p>
          }
        </div>
      }
    </app-space-layout>
  `,
})
export class OfferModerationComponent {
  private readonly i18n = inject(I18nService);
  private readonly api = inject(ApiService);

  readonly tabs: { value: Tab; label: string }[] = [
    { value: 'publiee', label: 'En ligne' },
    { value: 'rejetee', label: 'Retirées' },
  ];
  readonly tab = signal<Tab>('publiee');
  readonly offers = signal<ManagedOffer[]>([]);
  readonly loading = signal(true);
  readonly message = signal('');
  readonly busyId = signal<number | null>(null);
  motifs: Record<number, string> = {};

  constructor() {
    this.load('publiee');
  }

  load(tab: Tab): void {
    this.tab.set(tab);
    this.loading.set(true);
    this.api.offersToModerate(tab).subscribe({
      next: (offers) => {
        this.offers.set(offers);
        this.loading.set(false);
      },
      error: () => {
        this.message.set('Impossible de charger les offres.');
        this.loading.set(false);
      },
    });
  }

  decide(offer: ManagedOffer, statut: 'publiee' | 'rejetee'): void {
    this.busyId.set(offer.id);
    this.api.moderateOffer(offer.id, statut, this.motifs[offer.id] ?? '').subscribe({
      next: () => {
        this.offers.update((list) => list.filter((o) => o.id !== offer.id));
        this.busyId.set(null);
        this.message.set(
          this.i18n.t(
            statut === 'publiee'
              ? '« {titre} » est de nouveau en ligne. L’entreprise est prévenue.'
              : '« {titre} » est retirée du site. L’entreprise est prévenue.',
            { titre: offer.titre },
          ),
        );
      },
      error: (err) => {
        this.busyId.set(null);
        this.message.set(err.error?.message ?? 'Action impossible.');
      },
    });
  }
}
