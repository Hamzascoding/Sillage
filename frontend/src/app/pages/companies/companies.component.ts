import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { CompanySummary } from '../../core/models';
import { StarsComponent } from '../../shared/stars.component';

import { TPipe } from '../../shared/t.pipe';
type Tri = 'note' | 'avis' | 'offres' | 'nom';

/** Annuaire des entreprises validées, avec recherche et comparaison par note. */
@Component({
  selector: 'app-companies',
  standalone: true,
  imports: [TPipe, FormsModule, RouterLink, StarsComponent],
  templateUrl: './companies.component.html',
})
export class CompaniesComponent {
  private readonly api = inject(ApiService);

  readonly companies = signal<CompanySummary[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');

  readonly query = signal('');
  readonly secteur = signal('');
  readonly tri = signal<Tri>('note');

  readonly secteurs = computed(() =>
    [...new Set(this.companies().map((c) => c.secteur).filter((s): s is string => !!s))].sort(),
  );

  readonly visible = computed(() => {
    const q = this.query().trim().toLowerCase();
    const secteur = this.secteur();
    const list = this.companies().filter(
      (c) =>
        (!secteur || c.secteur === secteur) &&
        (!q || [c.nom, c.secteur ?? '', c.ville ?? ''].some((v) => v.toLowerCase().includes(q))),
    );
    const tri = this.tri();
    return [...list].sort((a, b) => {
      if (tri === 'nom') return a.nom.localeCompare(b.nom, 'fr');
      if (tri === 'avis') return (b.nbAvis ?? 0) - (a.nbAvis ?? 0);
      if (tri === 'offres') return (b.nbOffres ?? 0) - (a.nbOffres ?? 0);
      return (b.note ?? -1) - (a.note ?? -1);
    });
  });

  constructor() {
    this.api.companies().subscribe({
      next: (list) => {
        this.companies.set(list);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Impossible de charger les entreprises. Vérifiez que l’API est démarrée.');
        this.loading.set(false);
      },
    });
  }
}
