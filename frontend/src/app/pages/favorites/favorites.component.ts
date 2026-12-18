import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { FavoritesService } from '../../core/favorites.service';
import { AlertCriteria, Mode, Niveau, Offer, SearchAlert } from '../../core/models';
import { daysUntil } from '../../shared/files';
import { FrDatePipe } from '../../shared/fr-date.pipe';
import { OfferCardComponent } from '../../shared/offer-card.component';
import { SpaceLayoutComponent } from '../../shared/space-layout.component';

import { TPipe } from '../../shared/t.pipe';
import { I18nService } from '../../core/i18n.service';
/** Favoris (offres enregistrées) et alertes de recherche. */
@Component({
  selector: 'app-favorites',
  standalone: true,
  imports: [TPipe, RouterLink, ReactiveFormsModule, OfferCardComponent, SpaceLayoutComponent, FrDatePipe],
  templateUrl: './favorites.component.html',
})
export class FavoritesComponent implements OnInit {
  private readonly i18n = inject(I18nService);
  private readonly api = inject(ApiService);
  private readonly fb = inject(FormBuilder);
  readonly favorites = inject(FavoritesService);

  readonly niveaux: Niveau[] = ['1re année', '2e année', 'PFE'];
  readonly modes: Mode[] = ['Sur site', 'Hybride', 'À distance'];

  readonly offers = signal<Offer[]>([]);
  readonly alerts = signal<SearchAlert[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly alertError = signal('');
  readonly showAlertForm = signal(false);
  readonly saving = signal(false);

  readonly favoriteOffers = computed(() => {
    const ids = this.favorites.ids();
    return ids.map((id) => this.offers().find((o) => o.id === id)).filter((o): o is Offer => !!o);
  });

  readonly alertForm = this.fb.nonNullable.group({
    nom: ['', [Validators.required, Validators.minLength(2)]],
    q: [''],
    niveau: [''],
    mode: [''],
    remunere: [false],
  });

  ngOnInit(): void {
    this.api.offers({ limit: 50 }).subscribe({
      next: (r) => {
        this.offers.set(r.items);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Impossible de charger vos favoris.');
        this.loading.set(false);
      },
    });
    this.loadAlerts();
  }

  loadAlerts(): void {
    this.api.alerts().subscribe({ next: (a) => this.alerts.set(a), error: () => undefined });
  }

  daysLeft(offer: Offer): number {
    return daysUntil(offer.dateLimite);
  }

  createAlert(): void {
    if (this.alertForm.invalid) {
      this.alertForm.markAllAsTouched();
      return;
    }
    const v = this.alertForm.getRawValue();
    const criteres: AlertCriteria = {};
    if (v.q.trim()) criteres.q = v.q.trim();
    if (v.niveau) criteres.niveau = v.niveau as Niveau;
    if (v.mode) criteres.mode = v.mode as Mode;
    if (v.remunere) criteres.remunere = true;

    this.saving.set(true);
    this.alertError.set('');
    this.api.createAlert(v.nom.trim(), criteres).subscribe({
      next: (alert) => {
        this.alerts.update((list) => [alert, ...list]);
        this.alertForm.reset({ nom: '', q: '', niveau: '', mode: '', remunere: false });
        this.showAlertForm.set(false);
        this.saving.set(false);
      },
      error: (err) => {
        this.alertError.set(err.error?.message ?? 'Création impossible.');
        this.saving.set(false);
      },
    });
  }

  toggle(alert: SearchAlert): void {
    this.api.toggleAlert(alert.id, !alert.active).subscribe({
      next: (updated) => this.alerts.update((list) => list.map((a) => (a.id === alert.id ? updated : a))),
    });
  }

  remove(alert: SearchAlert): void {
    this.api.deleteAlert(alert.id).subscribe({
      next: () => this.alerts.update((list) => list.filter((a) => a.id !== alert.id)),
    });
  }

  /** Paramètres de recherche pour ouvrir la liste d'offres filtrée. */
  queryParams(alert: SearchAlert): Record<string, string | boolean | number> {
    return { ...alert.criteres };
  }

  describe(c: AlertCriteria): string {
    const parts = [
      c.q ? `« ${c.q} »` : '',
      this.i18n.t(c.niveau ?? ''),
      this.i18n.t(c.mode ?? ''),
      c.remunere ? this.i18n.t('Gratifié') : '',
      c.noteMin ? this.i18n.t('Note ≥ {n}', { n: c.noteMin }) : '',
    ].filter(Boolean);
    return parts.join(' · ');
  }
}
