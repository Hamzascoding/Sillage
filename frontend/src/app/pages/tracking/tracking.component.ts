import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { ApplicationView, Mode, Statut } from '../../core/models';
import { FrDatePipe } from '../../shared/fr-date.pipe';
import { SpaceLayoutComponent } from '../../shared/space-layout.component';

import { TPipe } from '../../shared/t.pipe';
type ApplicationSort =
  | 'date-desc'
  | 'date-asc'
  | 'name-asc'
  | 'name-desc'
  | 'company-asc'
  | 'company-desc';

@Component({
  selector: 'app-tracking',
  standalone: true,
  imports: [TPipe, RouterLink, FrDatePipe, SpaceLayoutComponent],
  templateUrl: './tracking.component.html',
})
export class TrackingComponent implements OnInit {
  private readonly api = inject(ApiService);

  readonly applications = signal<ApplicationView[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');

  readonly search = signal('');
  readonly statusFilter = signal<Statut | ''>('');
  readonly modeFilter = signal<Mode | ''>('');
  readonly cityFilter = signal('');
  readonly sortBy = signal<ApplicationSort>('date-desc');

  readonly cities = computed(() => {
    return [
      ...new Set(
        this.applications()
          .map((app) => app.ville?.trim())
          .filter((city): city is string => !!city),
      ),
    ].sort((a, b) => a.localeCompare(b, 'fr'));
  });

  readonly filteredApplications = computed(() => {
    const query = this.normalize(this.search());
    const status = this.statusFilter();
    const mode = this.modeFilter();
    const city = this.cityFilter();

    const result = this.applications().filter((app) => {
      if (status && app.statut !== status) return false;
      if (mode && app.mode !== mode) return false;
      if (city && app.ville !== city) return false;

      if (query) {
        const searchableText = this.normalize(
          `${app.titre} ${app.entreprise} ${app.ville} ${app.mode}`,
        );

        if (!searchableText.includes(query)) return false;
      }

      return true;
    });

    const sort = this.sortBy();

    return [...result].sort((a, b) => {
      switch (sort) {
        case 'date-asc':
          return this.dateValue(a.creeLe) - this.dateValue(b.creeLe);

        case 'date-desc':
          return this.dateValue(b.creeLe) - this.dateValue(a.creeLe);

        case 'name-asc':
          return a.titre.localeCompare(b.titre, 'fr');

        case 'name-desc':
          return b.titre.localeCompare(a.titre, 'fr');

        case 'company-asc':
          return a.entreprise.localeCompare(b.entreprise, 'fr');

        case 'company-desc':
          return b.entreprise.localeCompare(a.entreprise, 'fr');
      }
    });
  });

  get total(): number {
    return this.applications().length;
  }

  get sentCount(): number {
    return this.applications().filter((a) => a.statut === 'envoyee').length;
  }

  get interviewCount(): number {
    return this.applications().filter((a) => a.statut === 'entretien').length;
  }

  ngOnInit(): void {
    this.api.applications().subscribe({
      next: (applications) => {
        this.applications.set(applications);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Impossible de charger vos candidatures. Vérifiez que l’API est démarrée.');
        this.loading.set(false);
      },
    });
  }

  private normalize(value: string): string {
    return value
      .toLocaleLowerCase('fr')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  }

  private dateValue(value: string): number {
    const date = new Date(value).getTime();
    return Number.isNaN(date) ? 0 : date;
  }

  resetFilters(): void {
    this.search.set('');
    this.statusFilter.set('');
    this.modeFilter.set('');
    this.cityFilter.set('');
    this.sortBy.set('date-desc');
  }

  statusLabel(status: Statut): string {
    const labels: Record<Statut, string> = {
      a_postuler: 'Enregistrée',
      envoyee: 'Envoyée',
      entretien: 'Entretien',
      acceptee: 'Acceptée',
      refusee: 'Refusée',
    };

    return labels[status] ?? 'En cours';
  }

  statusClass(status: Statut): string {
    const classes: Record<Statut, string> = {
      a_postuler: 'bg-surface text-muted',
      envoyee: 'bg-sillage/10 text-sillage',
      entretien: 'bg-amber-100 text-amber-800',
      acceptee: 'bg-valide/10 text-valide',
      refusee: 'bg-rose-100 text-rose-700',
    };

    return classes[status] ?? 'bg-surface text-muted';
  }

  modeLabel(mode: Mode | ''): string {
    if (mode === 'Sur site') return 'En personne';
    if (mode === 'Hybride') return 'Hybride';
    if (mode === 'À distance') return 'À distance';
    return 'Mode non précisé';
  }
}
