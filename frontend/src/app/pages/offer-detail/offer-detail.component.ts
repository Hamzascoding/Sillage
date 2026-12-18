import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, forkJoin, map, of, switchMap, tap } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { FavoritesService } from '../../core/favorites.service';
import { ApplicationView, ManagedOffer, StudentProfile } from '../../core/models';
import { daysUntil } from '../../shared/files';
import { FrDatePipe } from '../../shared/fr-date.pipe';
import { StarsComponent } from '../../shared/stars.component';
import { StatusBadgeComponent } from '../../shared/status-badge.component';

import { TPipe } from '../../shared/t.pipe';
import { I18nService } from '../../core/i18n.service';
@Component({
  selector: 'app-offer-detail',
  standalone: true,
  imports: [TPipe, RouterLink, StarsComponent, FrDatePipe, StatusBadgeComponent],
  templateUrl: './offer-detail.component.html',
})
export class OfferDetailComponent {
  private readonly i18n = inject(I18nService);
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly favorites = inject(FavoritesService);
  readonly auth = inject(AuthService);

  readonly offer = signal<ManagedOffer | null>(null);
  readonly application = signal<ApplicationView | null>(null);
  readonly profile = signal<StudentProfile | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly busy = signal(false);
  readonly confirming = signal(false);
  readonly message = signal('');
  readonly messageIsError = signal(false);

  readonly isFavorite = computed(() => {
    const o = this.offer();
    return o ? this.favorites.ids().includes(o.id) : false;
  });

  /** L'offre appartient à l'entreprise connectée (le statut n'est envoyé qu'à elle et à l'admin). */
  readonly isOwnOffer = computed(() => this.auth.user()?.role === 'entreprise' && !!this.offer()?.statut);

  readonly daysLeft = computed(() => {
    const o = this.offer();
    return o?.dateLimite ? daysUntil(o.dateLimite) : null;
  });

  readonly initials = computed(() =>
    (this.offer()?.entreprise.nom ?? '').split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase(),
  );

  readonly closed = computed(() => (this.daysLeft() ?? 0) < 0);

  constructor() {
    this.route.paramMap
      .pipe(
        map((params) => Number(params.get('id'))),
        tap(() => {
          this.loading.set(true);
          this.error.set('');
          this.message.set('');
          this.confirming.set(false);
        }),
        switchMap((id) =>
          forkJoin({
            offer: this.api.offer(id),
            applications: this.auth.user()?.role === 'etudiant' ? this.api.applications() : of([] as ApplicationView[]),
            profile: this.auth.user()?.role === 'etudiant'
              ? this.api.profile().pipe(catchError(() => of(null)))
              : of(null),
          }).pipe(
            catchError((err) => {
              this.error.set(err.status === 404 ? 'Cette offre n’existe pas ou a été retirée.' : 'Impossible de charger l’offre.');
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((result) => {
        this.offer.set(result?.offer ?? null);
        this.application.set(result?.applications.find((a) => a.offreId === result.offer.id) ?? null);
        this.profile.set(result?.profile ?? null);
        this.loading.set(false);
      });
  }

  private requireLogin(): boolean {
    if (this.auth.isLoggedIn()) return true;
    this.router.navigate(['/connexion'], { queryParams: { redirect: this.router.url } });
    return false;
  }

  toggleFavorite(): void {
    const offer = this.offer();
    if (!offer || !this.requireLogin()) return;
    this.favorites.toggle(offer.id).subscribe({
      next: (saved) => this.say(saved ? 'Offre ajoutée à vos favoris.' : 'Offre retirée de vos favoris.'),
      error: () => this.say('Action impossible. Réessayez.', true),
    });
  }

  /** Étape 1 : afficher le récapitulatif (profil et CV joints). */
  startApply(): void {
    if (!this.requireLogin()) return;
    this.message.set('');
    this.confirming.set(true);
  }

  /** Étape 2 : envoyer (ou garder pour plus tard). */
  act(statut: 'envoyee' | 'a_postuler'): void {
    const offer = this.offer();
    if (!offer || !this.requireLogin()) return;

    this.busy.set(true);
    this.api.apply(offer.id, statut).subscribe({
      next: (app) => {
        this.application.set(app);
        this.confirming.set(false);
        this.busy.set(false);
        this.say(
          statut === 'envoyee'
            ? 'Candidature envoyée ! Suivez-la dans « Mes candidatures ».'
            : 'Offre enregistrée dans « Mes candidatures ».',
        );
      },
      error: (err) => {
        this.busy.set(false);
        this.say(err.error?.message ?? 'Une erreur est survenue. Réessayez.', true);
      },
    });
  }

  archive(): void {
    const offer = this.offer();
    if (!offer || !confirm(this.i18n.t('Archiver cette offre ? Elle ne sera plus visible, les candidatures sont conservées.'))) return;
    this.api.archiveOffer(offer.id).subscribe({
      next: () => this.router.navigate(['/espace-entreprise/offres']),
      error: (err) => this.say(err.error?.message ?? 'Archivage impossible.', true),
    });
  }

  private say(text: string, isError = false): void {
    this.messageIsError.set(isError);
    this.message.set(text);
  }
}
