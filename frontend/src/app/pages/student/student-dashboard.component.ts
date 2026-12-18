import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { FavoritesService } from '../../core/favorites.service';
import { NotificationsService } from '../../core/notifications.service';
import { ApplicationView, Offer, Recommendation, ReviewableCompany, StudentProfile } from '../../core/models';
import { CalendarEvent, DeadlineCalendarComponent } from '../../shared/deadline-calendar.component';
import { SpaceLayoutComponent } from '../../shared/space-layout.component';
import { StarsComponent } from '../../shared/stars.component';
import { StatusBadgeComponent } from '../../shared/status-badge.component';

import { TPipe } from '../../shared/t.pipe';
/** Tableau de bord étudiant : chiffres clés, échéances, recommandations, avis à déposer. */
@Component({
  selector: 'app-student-dashboard',
  standalone: true,
  imports: [TPipe, RouterLink, SpaceLayoutComponent, DeadlineCalendarComponent, StatusBadgeComponent, StarsComponent],
  template: `
    <app-space-layout [titre]="'Bonjour {nom}' | t: { nom: firstName() }" sousTitre="Votre recherche de stage en un coup d’œil.">
      <a actions routerLink="/offres" class="btn-primary">{{ 'Chercher une offre' | t }}</a>

      @if (loading()) {
        <p class="text-muted">{{ 'Chargement…' | t }}</p>
      } @else if (error()) {
        <p class="card p-4 text-rose-700">{{ error() | t }}</p>
      } @else {
        <!-- Chiffres clés -->
        <div class="grid grid-cols-2 gap-3 md:grid-cols-4">
          @for (k of kpis(); track k.label) {
            <a [routerLink]="k.lien" class="card p-4 transition hover:shadow-md">
              <p class="text-3xl font-bold" [class]="k.color">{{ k.value | t }}</p>
              <p class="text-sm text-muted">{{ k.label | t }}</p>
            </a>
          }
        </div>

        <!-- Profil incomplet -->
        @if (profileCompletion() < 100) {
          <div class="card mt-4 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div class="flex-1">
              <p class="font-semibold">{{ 'Profil complété à' | t }} {{ profileCompletion() }} %</p>
              <div class="mt-2 h-2 rounded-full bg-surface"><div class="h-2 rounded-full bg-sillage" [style.width.%]="profileCompletion()"></div></div>
              <p class="mt-2 text-sm text-muted">{{ 'Un profil complet avec CV se joint automatiquement à vos candidatures et améliore vos recommandations.' | t }}</p>
            </div>
            <a routerLink="/profil" class="btn-secondary">{{ 'Compléter mon profil' | t }}</a>
          </div>
        }

        <!-- Avis à déposer -->
        @if (reviewable().length) {
          <div class="card mt-4 border-l-4 border-valide p-4">
            <p class="font-semibold">{{ 'Votre expérience compte : déposez un avis vérifié' | t }}</p>
            <p class="text-sm text-muted">{{ 'Votre stage a été accepté. Votre avis éclaire la promotion suivante.' | t }}</p>
            <div class="mt-3 flex flex-wrap gap-2">
              @for (c of reviewable(); track c.id) {
                <a [routerLink]="['/entreprises', c.id]" [queryParams]="{ onglet: 'avis' }" class="btn-secondary">{{ 'Évaluer' | t }} {{ c.nom }}</a>
              }
            </div>
          </div>
        }

        <div class="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
          <div class="space-y-6">
            <!-- Recommandations -->
            <section class="card p-4">
              <div class="mb-3 flex items-center justify-between">
                <h2 class="text-lg font-semibold">{{ 'Recommandé pour vous' | t }}</h2>
                <a routerLink="/offres" class="text-sm font-semibold text-sillage hover:underline">{{ 'Toutes les offres' | t }}</a>
              </div>
              @if (!profileComplete()) {
                <p class="mb-3 rounded-lg bg-surface p-3 text-sm text-muted">
                  {{ 'Ajoutez vos compétences et votre niveau dans' | t }} <a routerLink="/profil" class="font-semibold text-sillage">{{ 'votre profil' | t }}</a> {{ 'pour des recommandations plus précises.' | t }}
                </p>
              }
              <ul class="divide-y divide-bordure">
                @for (o of recommendations(); track o.id) {
                  <li class="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <a [routerLink]="['/offres', o.id]" class="font-semibold hover:text-sillage">{{ o.titre }}</a>
                      <p class="text-sm text-muted">{{ o.entreprise.nom }} · {{ o.ville }} · {{ o.niveau | t }}
                        @if (o.entreprise.note !== null) { · <app-stars [value]="o.entreprise.note" /> }
                      </p>
                      <p class="mt-1 flex flex-wrap gap-1">
                        @for (r of o.raisons; track r) { <span class="chip bg-valide/15 text-valide-profond">{{ r | t }}</span> }
                      </p>
                    </div>
                    <a [routerLink]="['/offres', o.id]" class="btn-secondary shrink-0">{{ 'Voir' | t }}</a>
                  </li>
                } @empty {
                  <li class="py-3 text-sm text-muted">{{ 'Aucune recommandation pour le moment.' | t }}</li>
                }
              </ul>
            </section>

            <!-- Dernières candidatures -->
            <section class="card p-4">
              <div class="mb-3 flex items-center justify-between">
                <h2 class="text-lg font-semibold">{{ 'Mes candidatures récentes' | t }}</h2>
                <a routerLink="/suivi" class="text-sm font-semibold text-sillage hover:underline">{{ 'Voir mes candidatures' | t }}</a>
              </div>
              <ul class="divide-y divide-bordure">
                @for (a of recentApplications(); track a.id) {
                  <li class="flex items-center justify-between gap-3 py-2">
                    <div class="min-w-0">
                      <a [routerLink]="['/offres', a.offreId]" class="block truncate font-medium hover:text-sillage">{{ a.titre }}</a>
                      <p class="text-xs text-muted">{{ a.entreprise }}</p>
                    </div>
                    <app-status-badge [statut]="a.statut" />
                  </li>
                } @empty {
                  <li class="py-3 text-sm text-muted">{{ 'Vous n’avez pas encore postulé.' | t }} <a routerLink="/offres" class="font-semibold text-sillage">{{ 'Trouver une offre' | t }}</a></li>
                }
              </ul>
            </section>
          </div>

          <div class="space-y-6">
            <app-deadline-calendar [events]="calendarEvents()" />

            <section class="card p-4">
              <h2 class="mb-2 text-lg font-semibold">{{ 'Dernières notifications' | t }}</h2>
              <ul class="space-y-2 text-sm">
                @for (n of notifs.items().slice(0, 4); track n.id) {
                  <li [class.font-semibold]="!n.lu">
                    @if (n.lien) { <a [routerLink]="n.lien" class="hover:text-sillage" (click)="notifs.markRead(n)">{{ n.message | t }}</a> } @else { {{ n.message | t }} }
                  </li>
                } @empty {
                  <li class="text-muted">{{ 'Rien de nouveau.' | t }}</li>
                }
              </ul>
            </section>
          </div>
        </div>
      }
    </app-space-layout>
  `,
})
export class StudentDashboardComponent {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly favorites = inject(FavoritesService);
  readonly notifs = inject(NotificationsService);

  readonly loading = signal(true);
  readonly error = signal('');
  readonly applications = signal<ApplicationView[]>([]);
  readonly recommendations = signal<Recommendation[]>([]);
  readonly profileComplete = signal(true);
  readonly reviewable = signal<ReviewableCompany[]>([]);
  readonly profile = signal<StudentProfile | null>(null);
  readonly favoriteOffers = signal<Offer[]>([]);

  readonly firstName = computed(() => (this.auth.user()?.nom ?? '').split(' ')[0]);

  readonly kpis = computed(() => {
    const apps = this.applications();
    const count = (s: string) => apps.filter((a) => a.statut === s).length;
    return [
      { label: 'Candidatures envoyées', value: apps.filter((a) => a.statut !== 'a_postuler').length, lien: '/suivi', color: 'text-sillage' },
      { label: 'Entretiens', value: count('entretien'), lien: '/suivi', color: 'text-amber-600' },
      { label: 'Acceptées', value: count('acceptee'), lien: '/suivi', color: 'text-valide-profond' },
      { label: 'Favoris', value: this.favorites.ids().length, lien: '/favoris', color: 'text-elan-profond' },
    ];
  });

  readonly recentApplications = computed(() =>
    [...this.applications()]
      .filter((a) => a.statut !== 'a_postuler')
      .sort((a, b) => b.creeLe.localeCompare(a.creeLe))
      .slice(0, 5),
  );

  readonly profileCompletion = computed(() => {
    const p = this.profile();
    if (!p) return 100;
    const checks = [p.telephone, p.ecole, p.formation, p.specialite, p.niveau, p.ville, p.description, p.competences.length, p.langues.length, p.cv, p.photoDataUrl];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  });

  /** Échéances : candidatures en cours + offres favorites. */
  readonly calendarEvents = computed<CalendarEvent[]>(() => {
    const events: CalendarEvent[] = this.applications()
      .filter((a) => a.echeance && ['a_postuler', 'envoyee', 'entretien'].includes(a.statut))
      .map((a) => ({ date: a.echeance, titre: a.titre, sousTitre: a.entreprise, lien: `/offres/${a.offreId}`, kind: 'candidature' }));
    const tracked = new Set(this.applications().map((a) => a.offreId));
    for (const o of this.favoriteOffers()) {
      if (!tracked.has(o.id) && o.dateLimite) {
        events.push({ date: o.dateLimite, titre: o.titre, sousTitre: o.entreprise.nom, lien: `/offres/${o.id}`, kind: 'favori' });
      }
    }
    return events;
  });

  constructor() {
    forkJoin({
      applications: this.api.applications(),
      recos: this.api.recommendations().pipe(catchError(() => of({ profilComplet: false, items: [] as Recommendation[] }))),
      reviewable: this.api.reviewableCompanies().pipe(catchError(() => of([] as ReviewableCompany[]))),
      profile: this.api.profile().pipe(catchError(() => of(null as StudentProfile | null))),
      favoris: this.api.favorites().pipe(catchError(() => of([] as number[]))),
      offers: this.api.offers({ limit: 50 }).pipe(catchError(() => of({ items: [] as Offer[], total: 0, page: 1, pages: 1, limit: 50 }))),
    }).subscribe({
      next: ({ applications, recos, reviewable, profile, favoris, offers }) => {
        this.applications.set(applications);
        this.recommendations.set(recos.items);
        this.profileComplete.set(recos.profilComplet);
        this.reviewable.set(reviewable);
        this.profile.set(profile);
        this.favoriteOffers.set(offers.items.filter((o) => favoris.includes(o.id)));
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Impossible de charger votre espace. Vérifiez que l’API est démarrée.');
        this.loading.set(false);
      },
    });
  }
}
