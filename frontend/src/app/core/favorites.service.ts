import { Injectable, effect, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { ApiService } from './api.service';
import { AuthService } from './auth.service';

/** Favoris de l'étudiant, enregistrés dans PostgreSQL (table favorites). */
@Injectable({ providedIn: 'root' })
export class FavoritesService {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);

  private readonly _ids = signal<number[]>([]);
  readonly ids = this._ids.asReadonly();

  constructor() {
    // Recharge à chaque changement d'utilisateur.
    effect(() => {
      if (this.auth.user()?.role === 'etudiant') {
        this.refresh();
      } else {
        this._ids.set([]);
      }
    });
  }

  refresh(): void {
    this.api.favorites().subscribe({
      next: (ids) => this._ids.set(ids),
      error: () => this._ids.set([]),
    });
  }

  has(offerId: number): boolean {
    return this._ids().includes(offerId);
  }

  /** Ajoute ou retire ; renvoie true si l'offre est désormais en favori. */
  toggle(offerId: number): Observable<boolean> {
    const adding = !this.has(offerId);
    const request = adding ? this.api.addFavorite(offerId) : this.api.removeFavorite(offerId);

    // Mise à jour optimiste, annulée en cas d'erreur.
    const previous = this._ids();
    this._ids.set(adding ? [offerId, ...previous] : previous.filter((id) => id !== offerId));

    return new Observable<boolean>((subscriber) => {
      request.subscribe({
        next: () => {
          subscriber.next(adding);
          subscriber.complete();
        },
        error: (err) => {
          this._ids.set(previous);
          subscriber.error(err);
        },
      });
    });
  }
}
