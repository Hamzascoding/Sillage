import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AdminStats, OFFER_STATUT_LABELS, OfferStatut, STATUT_LABELS, Statut } from '../../core/models';
import { SpaceLayoutComponent } from '../../shared/space-layout.component';

import { TPipe } from '../../shared/t.pipe';
import { I18nService } from '../../core/i18n.service';
interface Bar {
  label: string;
  value: number;
  color: string;
}

/** Tableau de bord de l'école : placements, offres, candidatures, avis. */
@Component({
  selector: 'app-admin-stats',
  standalone: true,
  imports: [TPipe, RouterLink, SpaceLayoutComponent],
  template: `
    <app-space-layout [titre]="titre()" [sousTitre]="sousTitre()">
      @if (loading()) {
        <p class="text-muted">{{ 'Chargement…' | t }}</p>
      }
      @if (stats(); as s) {
        <div class="grid grid-cols-2 gap-3 md:grid-cols-4">
          <div class="card p-4">
            <p class="text-3xl font-bold text-valide-profond">{{ s.placement.taux }} %</p>
            <p class="text-sm text-muted">{{ 'Taux de placement' | t }}</p>
            <p class="text-xs text-muted">{{ s.placement.places }} / {{ s.placement.etudiants }} {{ 'étudiants' | t }}</p>
          </div>
          <a routerLink="/ecole/avis" class="card p-4 hover:shadow-md">
            <p class="text-3xl font-bold text-elan-profond">{{ s.avis.en_attente ?? 0 }}</p>
            <p class="text-sm text-muted">{{ 'Avis à modérer' | t }}</p>
          </a>
          @if (s.perimetre === 'ecole') {
            <a routerLink="/ecole/utilisateurs" class="card p-4 hover:shadow-md">
              <p class="text-3xl font-bold text-sillage">{{ s.utilisateurs.etudiant ?? 0 }}</p>
              <p class="text-sm text-muted">{{ 'Étudiants inscrits' | t }}</p>
            </a>
            <div class="card p-4">
              <p class="text-3xl font-bold text-amber-600">{{ sentApplications() }}</p>
              <p class="text-sm text-muted">{{ 'Candidatures envoyées' | t }}</p>
            </div>
          } @else {
            <a routerLink="/ecole/offres" class="card p-4 hover:shadow-md">
              <p class="text-3xl font-bold text-sillage">{{ s.offres.publiee ?? 0 }}</p>
              <p class="text-sm text-muted">{{ 'Offres en ligne' | t }}</p>
            </a>
            <a routerLink="/ecole/utilisateurs" [queryParams]="{ onglet: 'entreprises' }" class="card p-4 hover:shadow-md">
              <p class="text-3xl font-bold text-amber-600">{{ s.entreprises.en_attente }}</p>
              <p class="text-sm text-muted">{{ 'Entreprises suspendues' | t }}</p>
            </a>
          }
        </div>

        <div class="mt-6 grid gap-6 lg:grid-cols-2">
          @for (chart of charts(); track chart.titre) {
            <section class="card p-4">
              <h2 class="mb-3 text-lg font-semibold">{{ chart.titre | t }}</h2>
              <ul class="space-y-2" [attr.aria-label]="(chart.titre) | t">
                @for (b of chart.bars; track b.label) {
                  <li class="grid grid-cols-[8rem_1fr_2.5rem] items-center gap-2 text-sm">
                    <span class="truncate text-muted">{{ b.label | t }}</span>
                    <span class="h-3 rounded-full bg-surface" aria-hidden="true">
                      <span class="block h-3 rounded-full" [class]="b.color" [style.width.%]="percent(b.value, chart.max)"></span>
                    </span>
                    <span class="text-right font-semibold">{{ b.value | t }}</span>
                  </li>
                }
              </ul>
            </section>
          }

          <section class="card p-4">
            <h2 class="mb-3 text-lg font-semibold">{{ (s.perimetre === 'ecole' ? 'Entreprises qui accueillent vos étudiants' : 'Entreprises les plus actives') | t }}</h2>
            <table class="w-full text-left text-sm">
              <thead class="text-xs uppercase text-muted">
                <tr><th class="py-1">{{ 'Entreprise' | t }}</th><th class="py-1 text-right">{{ 'Candidatures' | t }}</th><th class="py-1 text-right">{{ 'Acceptées' | t }}</th></tr>
              </thead>
              <tbody class="divide-y divide-bordure">
                @for (c of s.topEntreprises; track c.id) {
                  <tr>
                    <td class="py-2"><a [routerLink]="['/entreprises', c.id]" class="hover:text-sillage">{{ c.nom }}</a></td>
                    <td class="py-2 text-right">{{ c.candidatures }}</td>
                    <td class="py-2 text-right font-semibold text-valide-profond">{{ c.acceptees }}</td>
                  </tr>
                } @empty {
                  <tr><td colspan="3" class="py-3 text-center text-muted">{{ 'Aucune candidature pour l’instant.' | t }}</td></tr>
                }
              </tbody>
            </table>
          </section>
        </div>
      }
      @if (error()) {
        <p class="card p-4 text-rose-700">{{ error() | t }}</p>
      }
    </app-space-layout>
  `,
})
export class AdminStatsComponent {
  private readonly i18n = inject(I18nService);
  private readonly api = inject(ApiService);

  readonly stats = signal<AdminStats | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');

  readonly titre = computed(() => this.stats()?.ecole
      ? this.i18n.t('Tableau de bord · {ecole}', { ecole: this.stats()!.ecole!.nom })
      : 'Statistiques');
  readonly sousTitre = computed(() =>
    this.stats()?.perimetre === 'ecole'
      ? 'Vos étudiants inscrits sur Sillage : candidatures, stages et avis.'
      : 'Vue d’ensemble de toute la plateforme.',
  );
  readonly sentApplications = computed(() => {
    const c = this.stats()?.candidatures ?? {};
    return (c.envoyee ?? 0) + (c.entretien ?? 0) + (c.acceptee ?? 0) + (c.refusee ?? 0);
  });

  readonly charts = computed(() => {
    const s = this.stats();
    if (!s) return [];
    const appColors: Record<Statut, string> = {
      a_postuler: 'bg-muted', envoyee: 'bg-sillage', entretien: 'bg-ambre', acceptee: 'bg-valide', refusee: 'bg-rose-500',
    };
    const offerColors: Record<OfferStatut, string> = {
      brouillon: 'bg-muted', en_attente: 'bg-ambre', publiee: 'bg-valide', rejetee: 'bg-rose-500', archivee: 'bg-bordure',
    };
    const make = (titre: string, bars: Bar[]) => ({ titre, bars, max: Math.max(1, ...bars.map((b) => b.value)) });
    if (s.perimetre === 'ecole') {
      return [
        make('Candidatures de vos étudiants', (Object.keys(STATUT_LABELS) as Statut[]).map((k) => ({ label: STATUT_LABELS[k], value: s.candidatures[k] ?? 0, color: appColors[k] }))),
        make('Avis de vos étudiants', [
          { label: 'En attente', value: s.avis.en_attente ?? 0, color: 'bg-ambre' },
          { label: 'Publiés', value: s.avis.publie ?? 0, color: 'bg-valide' },
          { label: 'Rejetés', value: s.avis.rejete ?? 0, color: 'bg-rose-500' },
        ]),
      ];
    }
    return [
      make('Candidatures par statut', (Object.keys(STATUT_LABELS) as Statut[]).map((k) => ({ label: STATUT_LABELS[k], value: s.candidatures[k] ?? 0, color: appColors[k] }))),
      make('Offres par statut', (Object.keys(OFFER_STATUT_LABELS) as OfferStatut[]).map((k) => ({ label: OFFER_STATUT_LABELS[k], value: s.offres[k] ?? 0, color: offerColors[k] }))),
      make('Comptes', [
        { label: 'Étudiants', value: s.utilisateurs.etudiant ?? 0, color: 'bg-sillage' },
        { label: 'Entreprises', value: s.utilisateurs.entreprise ?? 0, color: 'bg-elan' },
        { label: 'Administration', value: s.utilisateurs.admin ?? 0, color: 'bg-muted' },
      ]),
    ];
  });

  constructor() {
    this.api.stats().subscribe({
      next: (s) => {
        this.stats.set(s);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Impossible de charger les statistiques.');
        this.loading.set(false);
      },
    });
  }

  percent(value: number, max: number): number {
    return Math.round((value / max) * 100);
  }
}
