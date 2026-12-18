import { Component, Input, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { FavoritesService } from '../core/favorites.service';
import { Offer } from '../core/models';
import { daysUntil } from './files';
import { StarsComponent } from './stars.component';

import { TPipe } from './t.pipe';
/** Carte d'offre réutilisée sur l'accueil, la liste d'offres, les favoris et la page entreprise. */
@Component({
  selector: 'app-offer-card',
  standalone: true,
  imports: [TPipe, RouterLink, StarsComponent],
  template: `
    <article class="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div class="flex items-start gap-3">
        <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sillage/10 font-display text-sm font-bold text-sillage" aria-hidden="true">
          {{ initials }}
        </div>
        <div>
          <h3 class="text-base font-semibold">
            <a [routerLink]="['/offres', offer.id]" class="hover:text-sillage">{{ offer.titre }}</a>
          </h3>
          <p class="text-sm text-muted">
            <a [routerLink]="['/entreprises', offer.entreprise.id]" class="hover:text-sillage">{{ offer.entreprise.nom }}</a>
            · {{ offer.ville }} · {{ offer.mode | t }}
          </p>
          <p class="mt-1 flex items-center gap-1 text-sm">
            @if (offer.entreprise.note !== null) {
              <app-stars [value]="offer.entreprise.note" />
              <span class="font-semibold">{{ offer.entreprise.note }}</span>
              <span class="text-muted">· {{ (offer.entreprise.nbAvis > 1 ? '{n} avis vérifiés' : '{n} avis vérifié') | t: { n: offer.entreprise.nbAvis } }}</span>
            } @else {
              <span class="text-muted">{{ 'Pas encore d’avis' | t }}</span>
            }
          </p>
          <div class="mt-2 flex flex-wrap gap-2">
            <span class="chip bg-sillage/10 text-sillage">{{ offer.type | t }}</span>
            <span class="chip bg-surface text-muted">{{ offer.niveau | t }}</span>
            <span class="chip bg-surface text-muted">{{ offer.dureeSemaines }} {{ 'sem.' | t }}</span>
            @if (offer.remunere) {
              <span class="chip bg-valide/20 text-valide-profond">{{ 'Gratifié' | t }}</span>
            }
            @if (daysLeft !== null && daysLeft >= 0 && daysLeft <= 7) {
              <span class="chip bg-elan/15 text-elan-profond">{{ 'Clôture J-{n}' | t: { n: daysLeft } }}</span>
            }
          </div>
        </div>
      </div>
      <div class="flex items-center justify-between gap-2 sm:flex-col sm:items-end">
        @if (canFavorite) {
          <button
            type="button"
            class="rounded-full p-2 transition hover:bg-surface"
            [class.text-elan]="isFavorite"
            [class.text-muted]="!isFavorite"
            (click)="toggleFavorite()"
            [disabled]="busy()"
            [attr.aria-pressed]="isFavorite"
            [attr.aria-label]="(isFavorite ? 'Retirer des favoris : {titre}' : 'Ajouter aux favoris : {titre}') | t: { titre: offer.titre }"
          >
            <svg class="h-6 w-6" viewBox="0 0 24 24" [attr.fill]="isFavorite ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.1 0 3.6 1.2 4.3 2.4h2c.7-1.2 2.2-2.4 4.3-2.4 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21Z"/>
            </svg>
          </button>
        }
        <a [routerLink]="['/offres', offer.id]" class="btn-primary">{{ 'Voir l’offre' | t }}</a>
      </div>
    </article>
  `,
})
export class OfferCardComponent {
  private readonly auth = inject(AuthService);
  private readonly favorites = inject(FavoritesService);
  private readonly router = inject(Router);

  @Input({ required: true }) offer!: Offer;
  readonly busy = signal(false);

  /** Le cœur est visible pour les visiteurs (redirection) et les étudiants. */
  get canFavorite(): boolean {
    const role = this.auth.user()?.role;
    return !role || role === 'etudiant';
  }

  get isFavorite(): boolean {
    return this.favorites.has(this.offer.id);
  }

  get daysLeft(): number | null {
    return this.offer.dateLimite ? daysUntil(this.offer.dateLimite) : null;
  }

  get initials(): string {
    return this.offer.entreprise.nom
      .split(' ')
      .map((w) => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
  }

  toggleFavorite(): void {
    if (!this.auth.isLoggedIn()) {
      this.router.navigate(['/connexion'], { queryParams: { redirect: this.router.url } });
      return;
    }
    this.busy.set(true);
    this.favorites.toggle(this.offer.id).subscribe({
      next: () => this.busy.set(false),
      error: () => this.busy.set(false),
    });
  }
}
