import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { Applicant, ManagedOffer, MyCompany } from '../../core/models';
import { FrDatePipe } from '../../shared/fr-date.pipe';
import { SpaceLayoutComponent } from '../../shared/space-layout.component';
import { StatusBadgeComponent } from '../../shared/status-badge.component';

import { TPipe } from '../../shared/t.pipe';
/** Tableau de bord entreprise : chiffres clés, dernières candidatures, offres. */
@Component({
  selector: 'app-company-dashboard',
  standalone: true,
  imports: [TPipe, RouterLink, SpaceLayoutComponent, StatusBadgeComponent, FrDatePipe],
  template: `
    <app-space-layout [titre]="company()?.nom ?? 'Espace entreprise'" sousTitre="Publiez vos sujets, puis triez et comparez les candidatures.">
      <a actions routerLink="/espace-entreprise/nouvelle-offre" class="btn-primary">{{ '+ Nouvelle offre' | t }}</a>

      @if (loading()) {
        <p class="text-muted">{{ 'Chargement…' | t }}</p>
      } @else if (error()) {
        <p class="card p-4 text-rose-700">{{ error() | t }}</p>
      } @else {
        @if (company() && !company()!.valide) {
          <div class="card mb-4 border-l-4 border-ambre p-4 text-sm">
            <p class="font-semibold">{{ 'Entreprise suspendue par l’administration du site' | t }}</p>
            <p class="text-muted">{{ 'Votre fiche n’apparaît plus dans l’annuaire. Écrivez-nous depuis la page' | t }} <a routerLink="/contact" class="font-semibold text-sillage">{{ 'Contact' | t }}</a> {{ 'pour en savoir plus.' | t }}</p>
          </div>
        }

        <div class="grid grid-cols-2 gap-3 md:grid-cols-4">
          @for (k of kpis(); track k.label) {
            <a [routerLink]="k.lien" [queryParams]="k.params" class="card p-4 transition hover:shadow-md">
              <p class="text-3xl font-bold" [class]="k.color">{{ k.value | t }}</p>
              <p class="text-sm text-muted">{{ k.label | t }}</p>
            </a>
          }
        </div>

        <div class="mt-6 grid gap-6 lg:grid-cols-2">
          <section class="card p-4">
            <div class="mb-3 flex items-center justify-between">
              <h2 class="text-lg font-semibold">{{ 'Dernières candidatures' | t }}</h2>
              <a routerLink="/espace-entreprise/candidatures" class="text-sm font-semibold text-sillage hover:underline">{{ 'Tout voir' | t }}</a>
            </div>
            <ul class="divide-y divide-bordure">
              @for (a of applicants().slice(0, 6); track a.id) {
                <li class="flex items-center justify-between gap-3 py-2">
                  <div class="min-w-0">
                    <p class="truncate font-medium">{{ a.etudiant.nom }}</p>
                    <p class="truncate text-xs text-muted">{{ a.offre.titre }} · {{ a.creeLe | frDate }}</p>
                  </div>
                  <app-status-badge [statut]="a.statut" [vueEntreprise]="true" />
                </li>
              } @empty {
                <li class="py-3 text-sm text-muted">{{ 'Aucune candidature pour le moment.' | t }}</li>
              }
            </ul>
          </section>

          <section class="card p-4">
            <div class="mb-3 flex items-center justify-between">
              <h2 class="text-lg font-semibold">{{ 'Mes offres' | t }}</h2>
              <a routerLink="/espace-entreprise/offres" class="text-sm font-semibold text-sillage hover:underline">{{ 'Gérer' | t }}</a>
            </div>
            <ul class="divide-y divide-bordure">
              @for (o of offers().slice(0, 6); track o.id) {
                <li class="flex items-center justify-between gap-3 py-2">
                  <div class="min-w-0">
                    <a [routerLink]="['/offres', o.id]" class="block truncate font-medium hover:text-sillage">{{ o.titre }}</a>
                    <p class="text-xs text-muted">{{ o.nbCandidatures ?? 0 }} {{ 'candidature(s)' | t }}@if (o.nbNouvelles) { · <span class="font-semibold text-sillage">{{ o.nbNouvelles }} {{ 'nouvelle(s)' | t }}</span> }</p>
                  </div>
                  <app-status-badge [statut]="o.statut" kind="offre" />
                </li>
              } @empty {
                <li class="py-3 text-sm text-muted">{{ 'Aucune offre.' | t }} <a routerLink="/espace-entreprise/nouvelle-offre" class="font-semibold text-sillage">{{ 'Publier un premier sujet' | t }}</a></li>
              }
            </ul>
          </section>
        </div>
      }
    </app-space-layout>
  `,
})
export class CompanyDashboardComponent {
  private readonly api = inject(ApiService);

  readonly loading = signal(true);
  readonly error = signal('');
  readonly company = signal<MyCompany | null>(null);
  readonly offers = signal<ManagedOffer[]>([]);
  readonly applicants = signal<Applicant[]>([]);

  readonly kpis = computed(() => {
    const offers = this.offers();
    const apps = this.applicants();
    return [
      { label: 'Offres publiées', value: offers.filter((o) => o.statut === 'publiee').length, lien: '/espace-entreprise/offres', params: {}, color: 'text-valide-profond' },
      { label: 'Brouillons', value: offers.filter((o) => o.statut === 'brouillon').length, lien: '/espace-entreprise/offres', params: {}, color: 'text-amber-600' },
      { label: 'Nouvelles candidatures', value: apps.filter((a) => a.statut === 'envoyee').length, lien: '/espace-entreprise/candidatures', params: { statut: 'envoyee' }, color: 'text-sillage' },
      { label: 'Entretiens', value: apps.filter((a) => a.statut === 'entretien').length, lien: '/espace-entreprise/candidatures', params: { statut: 'entretien' }, color: 'text-elan-profond' },
    ];
  });

  constructor() {
    forkJoin({ company: this.api.myCompany(), offers: this.api.myOffers(), applicants: this.api.applicants() }).subscribe({
      next: ({ company, offers, applicants }) => {
        this.company.set(company);
        this.offers.set(offers);
        this.applicants.set(applicants);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Impossible de charger votre espace. Vérifiez que l’API est démarrée.');
        this.loading.set(false);
      },
    });
  }
}
