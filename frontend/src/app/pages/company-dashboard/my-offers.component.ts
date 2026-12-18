import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { ManagedOffer, OFFER_STATUT_LABELS, OfferStatut } from '../../core/models';
import { FrDatePipe } from '../../shared/fr-date.pipe';
import { SpaceLayoutComponent } from '../../shared/space-layout.component';
import { StatusBadgeComponent } from '../../shared/status-badge.component';

import { TPipe } from '../../shared/t.pipe';
import { I18nService } from '../../core/i18n.service';
type Filter = OfferStatut | 'toutes';

/** Liste des offres de l'entreprise, tous statuts (sauf archivées). */
@Component({
  selector: 'app-my-offers',
  standalone: true,
  imports: [TPipe, RouterLink, SpaceLayoutComponent, StatusBadgeComponent, FrDatePipe],
  template: `
    <app-space-layout titre="Mes offres" sousTitre="Une offre publiée est visible tout de suite par les étudiants.">
      <a actions routerLink="/espace-entreprise/nouvelle-offre" class="btn-primary">{{ '+ Nouvelle offre' | t }}</a>

      <div class="mb-4 flex flex-wrap gap-2" role="group" [attr.aria-label]="'Filtrer par statut' | t">
        @for (f of filters; track f) {
          <button type="button" class="chip px-3 py-1.5" [class]="filter() === f ? 'bg-sillage text-white' : 'bg-white text-muted'" (click)="filter.set(f)" [attr.aria-pressed]="filter() === f">
            {{ (f === 'toutes' ? 'Toutes' : labels[f]) | t }} ({{ count(f) }})
          </button>
        }
      </div>

      @if (message()) { <p class="mb-3 rounded-champ bg-sillage/10 p-3 text-sm text-sillage" role="status">{{ message() | t }}</p> }

      @if (loading()) {
        <p class="text-muted">{{ 'Chargement…' | t }}</p>
      } @else {
        <div class="card overflow-x-auto">
          <table class="w-full min-w-[640px] text-left text-sm">
            <thead class="border-b border-bordure text-xs uppercase text-muted">
              <tr>
                <th class="p-3">{{ 'Offre' | t }}</th>
                <th class="p-3">{{ 'Statut' | t }}</th>
                <th class="p-3">{{ 'Date limite' | t }}</th>
                <th class="p-3">{{ 'Candidatures' | t }}</th>
                <th class="p-3 text-right">{{ 'Actions' | t }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-bordure">
              @for (o of visible(); track o.id) {
                <tr>
                  <td class="p-3">
                    <a [routerLink]="['/offres', o.id]" class="font-semibold hover:text-sillage">{{ o.titre }}</a>
                    <p class="text-xs text-muted">{{ o.type | t }} · {{ o.niveau | t }} · {{ o.ville }}</p>
                  </td>
                  <td class="p-3"><app-status-badge [statut]="o.statut" kind="offre" /></td>
                  <td class="p-3">{{ o.dateLimite | frDate }}</td>
                  <td class="p-3">
                    <a routerLink="/espace-entreprise/candidatures" [queryParams]="{ offre: o.id }" class="hover:text-sillage">
                      {{ o.nbCandidatures ?? 0 }}@if (o.nbNouvelles) { <span class="chip ml-1 bg-sillage/10 text-sillage">{{ o.nbNouvelles }} {{ 'nouv.' | t }}</span> }
                    </a>
                  </td>
                  <td class="p-3 text-right">
                    <div class="flex justify-end gap-3 text-xs font-semibold">
                      <a [routerLink]="['/espace-entreprise/offres', o.id, 'modifier']" class="text-sillage hover:underline">{{ 'Modifier' | t }}</a>
                      <button type="button" class="text-rose-700 hover:underline" (click)="archive(o)">{{ 'Archiver' | t }}</button>
                    </div>
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="5" class="p-6 text-center text-muted">{{ 'Aucune offre dans cette catégorie.' | t }}</td></tr>
              }
            </tbody>
          </table>
        </div>
        <p class="mt-3 text-xs text-muted">{{ 'Une offre modifiée reste en ligne. Archiver la retire du site ; les candidatures sont conservées. L’administration du site peut retirer une offre non conforme.' | t }}</p>
      }
    </app-space-layout>
  `,
})
export class MyOffersComponent {
  private readonly i18n = inject(I18nService);
  private readonly api = inject(ApiService);

  readonly labels = OFFER_STATUT_LABELS;
  readonly filters: Filter[] = ['toutes', 'publiee', 'brouillon', 'rejetee'];
  readonly offers = signal<ManagedOffer[]>([]);
  readonly loading = signal(true);
  readonly message = signal('');
  readonly filter = signal<Filter>('toutes');

  readonly visible = computed(() =>
    this.filter() === 'toutes' ? this.offers() : this.offers().filter((o) => o.statut === this.filter()),
  );

  constructor() {
    this.api.myOffers().subscribe({
      next: (offers) => {
        this.offers.set(offers);
        this.loading.set(false);
      },
      error: () => {
        this.message.set('Impossible de charger vos offres.');
        this.loading.set(false);
      },
    });
  }

  count(f: Filter): number {
    return f === 'toutes' ? this.offers().length : this.offers().filter((o) => o.statut === f).length;
  }

  archive(offer: ManagedOffer): void {
    if (!confirm(this.i18n.t('Archiver « {titre} » ?', { titre: offer.titre }))) return;
    this.api.archiveOffer(offer.id).subscribe({
      next: () => {
        this.offers.update((list) => list.filter((o) => o.id !== offer.id));
        this.message.set(this.i18n.t('« {titre} » est archivée.', { titre: offer.titre }));
      },
      error: (err) => this.message.set(err.error?.message ?? 'Archivage impossible.'),
    });
  }
}
