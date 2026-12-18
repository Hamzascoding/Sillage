import { Component, Input, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../core/auth.service';

import { TPipe } from './t.pipe';
interface SpaceLink {
  label: string;
  path: string;
  exact?: boolean;
}

const SPACES: Record<string, { titre: string; liens: SpaceLink[] }> = {
  etudiant: {
    titre: 'Espace étudiant',
    liens: [
      { label: 'Tableau de bord', path: '/etudiant', exact: true },
      { label: 'Mes candidatures', path: '/suivi' },
      { label: 'Favoris et alertes', path: '/favoris' },
      { label: 'Profil et CV', path: '/profil' },
    ],
  },
  entreprise: {
    titre: 'Espace entreprise',
    liens: [
      { label: 'Tableau de bord', path: '/espace-entreprise', exact: true },
      { label: 'Mes offres', path: '/espace-entreprise/offres' },
      { label: 'Candidatures reçues', path: '/espace-entreprise/candidatures' },
      { label: 'Fiche entreprise', path: '/espace-entreprise/fiche' },
    ],
  },
  ecole: {
    titre: 'Espace école',
    liens: [
      { label: 'Tableau de bord', path: '/ecole', exact: true },
      { label: 'Avis de mes étudiants', path: '/ecole/avis' },
      { label: 'Mes étudiants', path: '/ecole/utilisateurs' },
    ],
  },
  plateforme: {
    titre: 'Administration Sillage',
    liens: [
      { label: 'Statistiques', path: '/ecole', exact: true },
      { label: 'Offres', path: '/ecole/offres' },
      { label: 'Avis', path: '/ecole/avis' },
      { label: 'Comptes et entreprises', path: '/ecole/utilisateurs' },
    ],
  },
};

/** Gabarit commun des espaces connectés : menu latéral (ordinateur) ou onglets (mobile). */
@Component({
  selector: 'app-space-layout',
  standalone: true,
  imports: [TPipe, RouterLink, RouterLinkActive],
  template: `
    <div class="grid gap-6 lg:grid-cols-[220px_1fr]">
      <nav [attr.aria-label]="(space().titre) | t" class="lg:sticky lg:top-4 lg:self-start">
        <p class="mb-2 hidden text-xs font-semibold uppercase tracking-wide text-muted lg:block">
          {{ space().titre | t }}
        </p>
        <ul class="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0">
          @for (lien of space().liens; track lien.path) {
            <li class="shrink-0">
              <a
                [routerLink]="lien.path"
                routerLinkActive="bg-sillage text-white hover:bg-sillage"
                [routerLinkActiveOptions]="{ exact: !!lien.exact }"
                class="block whitespace-nowrap rounded-champ px-3 py-2 text-sm font-semibold text-encre hover:bg-white"
              >
                {{ lien.label | t }}
              </a>
            </li>
          }
        </ul>
      </nav>

      <section class="min-w-0">
        <header class="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 class="text-2xl font-bold sm:text-3xl">{{ titre | t }}</h1>
            @if (sousTitre) {
              <p class="mt-1 text-muted">{{ sousTitre | t }}</p>
            }
          </div>
          <ng-content select="[actions]" />
        </header>
        <ng-content />
      </section>
    </div>
  `,
})
export class SpaceLayoutComponent {
  private readonly auth = inject(AuthService);

  @Input({ required: true }) titre = '';
  @Input() sousTitre = '';

  readonly space = computed(() => SPACES[this.auth.space() ?? 'etudiant']);
}
