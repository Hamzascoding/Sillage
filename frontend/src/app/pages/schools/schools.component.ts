import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { School } from '../../core/models';

import { TPipe } from '../../shared/t.pipe';
const TYPE_LABELS: Record<School['type'], string> = {
  ecole: 'École',
  universite: 'Université',
  institut: 'Institut',
};

/**
 * Annuaire des écoles partenaires. Un étudiant s'inscrit avec l'adresse
 * e-mail de son école : la page montre les domaines acceptés.
 */
@Component({
  selector: 'app-schools',
  standalone: true,
  imports: [TPipe, FormsModule, RouterLink],
  template: `
    <h1 class="text-2xl font-bold">{{ 'Écoles partenaires' | t }}</h1>
    <p class="mt-1 max-w-2xl text-muted">
      {{ 'Pour créer un compte étudiant, utilisez l’adresse e-mail fournie par une de ces écoles. Chaque école suit ses étudiants et modère leurs avis.' | t }}
    </p>

    <div class="mt-6 flex flex-col gap-2 sm:flex-row">
      <label class="flex-1"><span class="sr-only">{{ 'Rechercher une école' | t }}</span>
        <input type="search" class="field" [placeholder]="'Nom, ville, filière' | t" [ngModel]="query()" (ngModelChange)="query.set($event)" /></label>
      @if (!auth.isLoggedIn()) {
        <a routerLink="/connexion" [queryParams]="{ mode: 'inscription' }" class="btn-primary text-center">{{ 'Créer un compte étudiant' | t }}</a>
      }
    </div>

    <div class="mt-6" aria-live="polite">
      @if (loading()) {
        <p class="text-muted">{{ 'Chargement…' | t }}</p>
      } @else if (error()) {
        <p class="rounded-champ bg-elan/10 p-3 text-elan-profond">{{ error() | t }}</p>
      } @else {
        <ul class="grid gap-4 md:grid-cols-2">
          @for (s of visible(); track s.id) {
            <li class="card flex flex-col p-5">
              <div class="flex items-start gap-3">
                <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-sillage/10 font-display font-bold text-sillage" aria-hidden="true">
                  {{ initials(s.nom) }}
                </div>
                <div class="min-w-0">
                  <h2 class="text-lg font-semibold">{{ s.nom }}</h2>
                  <p class="text-sm text-muted">{{ typeLabel(s.type) | t }}@if (s.ville) { · {{ s.ville }} }</p>
                </div>
              </div>

              @if (s.description) { <p class="mt-3 text-sm">{{ s.description }}</p> }

              @if (s.filieres.length) {
                <div class="mt-3 flex flex-wrap gap-1">
                  @for (f of s.filieres; track f) { <span class="chip bg-surface text-muted">{{ f | t }}</span> }
                </div>
              }

              <dl class="mt-4 grid grid-cols-3 gap-2 text-center">
                <div class="rounded-champ bg-surface p-2"><dt class="text-xs text-muted">{{ 'Étudiants' | t }}</dt><dd class="text-lg font-bold">{{ s.nbEtudiants }}</dd></div>
                <div class="rounded-champ bg-surface p-2"><dt class="text-xs text-muted">{{ 'Stages acceptés' | t }}</dt><dd class="text-lg font-bold text-valide-profond">{{ s.nbPlaces }}</dd></div>
                <div class="rounded-champ bg-surface p-2"><dt class="text-xs text-muted">{{ 'Avis publiés' | t }}</dt><dd class="text-lg font-bold">{{ s.nbAvis }}</dd></div>
              </dl>

              <div class="mt-4 border-t border-bordure pt-3 text-sm">
                <p class="text-muted">{{ 'Adresses acceptées à l’inscription :' | t }}</p>
                <p class="mt-1 flex flex-wrap gap-1">
                  @for (d of s.domainesEmail; track d) { <code class="rounded bg-surface px-2 py-0.5 text-xs">&#64;{{ d | t }}</code> }
                </p>
                @if (s.siteWeb) {
                  <a [href]="s.siteWeb" target="_blank" rel="noopener" class="mt-2 inline-block font-semibold text-sillage hover:underline">{{ 'Site de l’école' | t }}</a>
                }
              </div>
            </li>
          } @empty {
            <li class="card p-6 text-center text-muted md:col-span-2">{{ 'Aucune école ne correspond.' | t }}</li>
          }
        </ul>
      }
    </div>

    <p class="mt-6 text-sm text-muted">
      {{ 'Votre école n’est pas dans la liste ?' | t }} <a routerLink="/contact" class="font-semibold text-sillage hover:underline">{{ 'Contactez-nous' | t }}</a>.
    </p>
  `,
})
export class SchoolsComponent {
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthService);

  readonly schools = signal<School[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly query = signal('');

  readonly visible = computed(() => {
    const q = this.query().trim().toLowerCase();
    if (!q) return this.schools();
    return this.schools().filter((s) =>
      [s.nom, s.ville ?? '', s.description ?? '', ...s.filieres].some((v) => v.toLowerCase().includes(q)),
    );
  });

  constructor() {
    this.api.schools().subscribe({
      next: (list) => {
        this.schools.set(list);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Impossible de charger les écoles. Vérifiez que l’API est démarrée.');
        this.loading.set(false);
      },
    });
  }

  typeLabel(type: School['type']): string {
    return TYPE_LABELS[type] ?? 'Établissement';
  }

  initials(nom: string): string {
    return nom.replace(/[^A-Za-zÀ-ÿ ]/g, '').slice(0, 2).toUpperCase();
  }
}
