import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subject, catchError, debounceTime, of, switchMap, tap } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { AlertCriteria, Mode, Niveau, Offer, PageResult } from '../../core/models';
import { OfferCardComponent } from '../../shared/offer-card.component';

import { TPipe } from '../../shared/t.pipe';
const DEFAULT_FILTERS = {
  q: '',
  niveau: '',
  mode: '',
  remunere: false,
  noteMin: 0,
  tri: 'recent',
};

@Component({
  selector: 'app-offers',
  standalone: true,
  imports: [TPipe, ReactiveFormsModule, RouterLink, OfferCardComponent],
  templateUrl: './offers.component.html',
})
export class OffersComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly niveaux = ['1re année', '2e année', 'PFE'];
  readonly modes = ['Sur site', 'Hybride', 'À distance'];

  readonly notes = [
    { value: 0, label: 'Toutes' },
    { value: 3, label: '3 et plus' },
    { value: 4, label: '4 et plus' },
    { value: 4.5, label: '4,5 et plus' },
  ];

  readonly tris = [
    { value: 'recent', label: 'Plus récentes' },
    { value: 'note', label: 'Mieux notées' },
    { value: 'echeance', label: 'Date limite proche' },
  ];

  readonly form = this.fb.nonNullable.group({ ...DEFAULT_FILTERS });
  readonly page = signal(1);
  readonly result = signal<PageResult<Offer> | null>(null);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly alertMessage = signal('');
  readonly alertBusy = signal(false);
  readonly isStudent = computed(() => this.auth.role() === 'etudiant');
  readonly isVisitor = computed(() => !this.auth.isLoggedIn());

  readonly pageNumbers = computed(() => Array.from({ length: this.result()?.pages ?? 0 }, (_, i) => i + 1));

  private readonly load$ = new Subject<void>();
  private syncingUrl = false;

  ngOnInit(): void {
    this.load$
      .pipe(
        tap(() => {
          this.loading.set(true);
          this.error.set('');
        }),
        switchMap(() =>
          this.api.offers({ ...this.form.getRawValue(), page: this.page(), limit: 6 }).pipe(
            catchError(() => {
              this.error.set('Impossible de charger les offres. Vérifiez que l’API est démarrée.');
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((apiResult) => {
        this.loading.set(false);
        if (apiResult) this.result.set(apiResult);
      });

    this.form.valueChanges.pipe(debounceTime(250), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.page.set(1);
      this.alertMessage.set('');
      this.syncUrl();
      this.load$.next();
    });

    // Les filtres viennent aussi de l'URL (lien partagé, alerte, page d'accueil).
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      if (this.syncingUrl) return;
      const incoming = {
        q: params.get('q') ?? '',
        niveau: params.get('niveau') ?? '',
        mode: params.get('mode') ?? '',
        remunere: params.get('remunere') === 'true',
        noteMin: Number(params.get('noteMin') ?? 0) || 0,
      };
      const current = this.form.getRawValue();
      const changed = (Object.keys(incoming) as (keyof typeof incoming)[]).some((k) => incoming[k] !== current[k]);
      if (changed) this.form.patchValue(incoming);
    });

    this.load$.next();
  }

  goTo(page: number): void {
    this.page.set(page);
    this.load$.next();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  reset(): void {
    this.form.reset({ ...DEFAULT_FILTERS });
  }

  /** Enregistre la recherche actuelle comme alerte (espace étudiant). */
  createAlert(): void {
    const f = this.form.getRawValue();
    const criteres: AlertCriteria = {};
    if (f.q.trim()) criteres.q = f.q.trim();
    if (f.niveau) criteres.niveau = f.niveau as Niveau;
    if (f.mode) criteres.mode = f.mode as Mode;
    if (f.remunere) criteres.remunere = true;
    if (f.noteMin) criteres.noteMin = f.noteMin;
    if (!Object.keys(criteres).length) {
      this.alertMessage.set('Choisissez au moins un filtre avant de créer une alerte.');
      return;
    }
    const nom = [criteres.q, criteres.niveau, criteres.mode, criteres.remunere ? 'gratifié' : ''].filter(Boolean).join(' · ') || 'Ma recherche';
    this.alertBusy.set(true);
    this.api.createAlert(nom.slice(0, 80), criteres).subscribe({
      next: () => {
        this.alertBusy.set(false);
        this.alertMessage.set('Alerte créée. Vous serez prévenu des nouvelles offres correspondantes.');
      },
      error: (err) => {
        this.alertBusy.set(false);
        this.alertMessage.set(err.error?.message ?? 'Impossible de créer l’alerte.');
      },
    });
  }

  private syncUrl(): void {
    const { q, niveau, mode, remunere, noteMin } = this.form.getRawValue();
    this.syncingUrl = true;
    this.router
      .navigate([], {
        relativeTo: this.route,
        queryParams: { q: q || null, niveau: niveau || null, mode: mode || null, remunere: remunere || null, noteMin: noteMin || null },
        queryParamsHandling: 'merge',
        replaceUrl: true,
      })
      .finally(() => (this.syncingUrl = false));
  }
}
