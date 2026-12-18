import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import { TPipe } from './t.pipe';
@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [TPipe, RouterLink],
  template: `
    <footer class="mb-16 border-t border-bordure bg-white md:mb-0">
      <div class="mx-auto grid max-w-6xl gap-6 px-4 py-8 text-sm sm:grid-cols-3">
        <div>
          <p class="flex items-center gap-2 font-display text-lg font-bold">
            <img src="logo.png" alt="" width="28" height="28" class="rounded-md" /> {{ 'Sillage' | t }}
          </p>
          <p class="mt-2 text-muted">{{ 'Trouver le bon stage, grâce à ceux qui y sont passés.' | t }}</p>
        </div>
        <nav [attr.aria-label]="'Informations' | t">
          <p class="mb-2 font-semibold">{{ 'Infos' | t }}</p>
          <ul class="space-y-1 text-muted">
            <li><a routerLink="/comment-ca-marche" class="hover:text-sillage">{{ 'Comment ça marche' | t }}</a></li>
            <li><a routerLink="/a-propos" class="hover:text-sillage">{{ 'À propos' | t }}</a></li>
            <li><a routerLink="/contact" class="hover:text-sillage">{{ 'Contact et FAQ' | t }}</a></li>
            <li><a routerLink="/mentions-legales" class="hover:text-sillage">{{ 'Mentions légales' | t }}</a></li>
          </ul>
        </nav>
        <nav [attr.aria-label]="'Explorer' | t">
          <p class="mb-2 font-semibold">{{ 'Explorer' | t }}</p>
          <ul class="space-y-1 text-muted">
            <li><a routerLink="/offres" class="hover:text-sillage">{{ 'Offres de stage et PFE' | t }}</a></li>
            <li><a routerLink="/entreprises" class="hover:text-sillage">{{ 'Entreprises et avis' | t }}</a></li>
            <li><a routerLink="/ecoles" class="hover:text-sillage">{{ 'Écoles partenaires' | t }}</a></li>
            <li><a routerLink="/carte" class="hover:text-sillage">{{ 'Carte des entreprises' | t }}</a></li>
          </ul>
        </nav>
      </div>
      <p class="border-t border-bordure py-4 text-center text-xs text-muted">
        {{ 'Sillage · Projet Web SUP’COM 2026/2027' | t }}
      </p>
    </footer>
  `,
})
export class FooterComponent {}
