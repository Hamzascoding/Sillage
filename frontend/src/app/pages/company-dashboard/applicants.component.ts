import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { Applicant, CompanyDecision, ManagedOffer, Statut } from '../../core/models';
import { openBlob } from '../../shared/files';
import { FrDatePipe } from '../../shared/fr-date.pipe';
import { SpaceLayoutComponent } from '../../shared/space-layout.component';
import { StatusBadgeComponent } from '../../shared/status-badge.component';

import { TPipe } from '../../shared/t.pipe';
import { I18nService } from '../../core/i18n.service';
const DECISIONS: { value: CompanyDecision; label: string }[] = [
  { value: 'entretien', label: 'Proposer un entretien' },
  { value: 'acceptee', label: 'Accepter' },
  { value: 'refusee', label: 'Refuser' },
];

/** Candidatures reçues : sélecteur d'offre, tableau des candidats, accès au CV, décision. */
@Component({
  selector: 'app-applicants',
  standalone: true,
  imports: [TPipe, FormsModule, RouterLink, SpaceLayoutComponent, StatusBadgeComponent, FrDatePipe],
  template: `
    <app-space-layout titre="Candidatures reçues" sousTitre="Le statut que vous choisissez apparaît dans le suivi de l’étudiant.">
      <a actions routerLink="/espace-entreprise/nouvelle-offre" class="btn-primary">{{ '+ Nouvelle offre' | t }}</a>

      <div class="card mb-4 grid gap-3 p-4 sm:grid-cols-3">
        <label>
          <span class="label">{{ 'Offre' | t }}</span>
          <select class="field" [ngModel]="offerId()" (ngModelChange)="offerId.set(+$event)">
            <option [ngValue]="0">{{ 'Toutes les offres' | t }}</option>
            @for (o of offers(); track o.id) { <option [ngValue]="o.id">{{ o.titre }}</option> }
          </select>
        </label>
        <label>
          <span class="label">{{ 'Statut' | t }}</span>
          <select class="field" [ngModel]="statut()" (ngModelChange)="statut.set($event)">
            <option value="">{{ 'Tous' | t }}</option>
            <option value="envoyee">{{ 'Nouvelles' | t }}</option>
            <option value="entretien">{{ 'Entretien' | t }}</option>
            <option value="acceptee">{{ 'Acceptées' | t }}</option>
            <option value="refusee">{{ 'Refusées' | t }}</option>
          </select>
        </label>
        <label>
          <span class="label">{{ 'Rechercher' | t }}</span>
          <input type="search" class="field" [placeholder]="'Nom, école, compétence…' | t" [ngModel]="q()" (ngModelChange)="q.set($event)" />
        </label>
      </div>

      @if (message()) { <p class="mb-3 rounded-champ bg-sillage/10 p-3 text-sm text-sillage" role="status">{{ message() | t }}</p> }

      @if (loading()) {
        <p class="text-muted">{{ 'Chargement…' | t }}</p>
      } @else {
        <p class="mb-2 text-sm text-muted">{{ visible().length }} {{ 'candidature(s)' | t }}</p>
        <div class="card overflow-x-auto">
          <table class="w-full min-w-[760px] text-left text-sm">
            <thead class="border-b border-bordure text-xs uppercase text-muted">
              <tr>
                <th class="p-3">{{ 'Candidat' | t }}</th>
                <th class="p-3">{{ 'Offre' | t }}</th>
                <th class="p-3">{{ 'Reçue le' | t }}</th>
                <th class="p-3">{{ 'Statut' | t }}</th>
                <th class="p-3">{{ 'CV' | t }}</th>
                <th class="p-3">{{ 'Décision' | t }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-bordure">
              @for (a of visible(); track a.id) {
                <tr class="align-top">
                  <td class="p-3">
                    <button type="button" class="text-left font-semibold hover:text-sillage" (click)="expanded.set(expanded() === a.id ? null : a.id)" [attr.aria-expanded]="expanded() === a.id">
                      {{ a.etudiant.nom }}
                    </button>
                    <p class="text-xs text-muted">{{ (a.etudiant.ecole || 'École non renseignée') | t }}@if (a.etudiant.niveau) { · {{ a.etudiant.niveau | t }} }</p>
                    @if (expanded() === a.id) {
                      <div class="mt-2 space-y-1 text-xs">
                        <p><a [href]="'mailto:' + a.etudiant.email" class="text-sillage hover:underline">{{ a.etudiant.email }}</a></p>
                        @if (a.etudiant.formation || a.etudiant.specialite) { <p>{{ a.etudiant.formation }} {{ a.etudiant.specialite }}</p> }
                        @if (a.etudiant.ville) { <p>{{ a.etudiant.ville }}</p> }
                        <p class="flex flex-wrap gap-1">
                          @for (s of a.etudiant.competences; track s) { <span class="chip bg-surface text-muted">{{ s | t }}</span> }
                        </p>
                      </div>
                    }
                  </td>
                  <td class="p-3"><a [routerLink]="['/offres', a.offre.id]" class="hover:text-sillage">{{ a.offre.titre }}</a></td>
                  <td class="p-3 whitespace-nowrap">{{ a.creeLe | frDate }}</td>
                  <td class="p-3"><app-status-badge [statut]="a.statut" [vueEntreprise]="true" /></td>
                  <td class="p-3">
                    @if (a.etudiant.cvDocumentId) {
                      <button type="button" class="font-semibold text-sillage hover:underline" (click)="openCv(a)">{{ 'Voir le CV' | t }}</button>
                    } @else {
                      <span class="text-xs text-muted">{{ 'Aucun CV' | t }}</span>
                    }
                  </td>
                  <td class="p-3">
                    <label>
                      <span class="sr-only">{{ 'Décision pour' | t }} {{ a.etudiant.nom }}</span>
                      <select class="field py-1 text-xs" [ngModel]="''" (ngModelChange)="$event && decide(a, $event)" [disabled]="busyId() === a.id">
                        <option value="">{{ 'Changer…' | t }}</option>
                        @for (d of decisions; track d.value) {
                          @if (d.value !== a.statut) { <option [value]="d.value">{{ d.label | t }}</option> }
                        }
                      </select>
                    </label>
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="6" class="p-6 text-center text-muted">{{ 'Aucune candidature ne correspond.' | t }}</td></tr>
              }
            </tbody>
          </table>
        </div>
      }
    </app-space-layout>
  `,
})
export class ApplicantsComponent {
  private readonly i18n = inject(I18nService);
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);

  readonly decisions = DECISIONS;
  readonly offers = signal<ManagedOffer[]>([]);
  readonly applicants = signal<Applicant[]>([]);
  readonly loading = signal(true);
  readonly message = signal('');
  readonly busyId = signal<number | null>(null);
  readonly expanded = signal<number | null>(null);

  readonly offerId = signal(Number(this.route.snapshot.queryParamMap.get('offre')) || 0);
  readonly statut = signal<Statut | ''>((this.route.snapshot.queryParamMap.get('statut') as Statut) ?? '');
  readonly q = signal('');

  readonly visible = computed(() => {
    const q = normalize(this.q());
    return this.applicants().filter((a) => {
      if (this.offerId() && a.offre.id !== this.offerId()) return false;
      if (this.statut() && a.statut !== this.statut()) return false;
      if (q) {
        const text = normalize(`${a.etudiant.nom} ${a.etudiant.ecole ?? ''} ${a.etudiant.specialite ?? ''} ${a.etudiant.competences.join(' ')}`);
        if (!text.includes(q)) return false;
      }
      return true;
    });
  });

  constructor() {
    forkJoin({ offers: this.api.myOffers(), applicants: this.api.applicants() }).subscribe({
      next: ({ offers, applicants }) => {
        this.offers.set(offers);
        this.applicants.set(applicants);
        this.loading.set(false);
      },
      error: () => {
        this.message.set('Impossible de charger les candidatures.');
        this.loading.set(false);
      },
    });
  }

  decide(a: Applicant, statut: CompanyDecision): void {
    if (statut === 'refusee' && !confirm(this.i18n.t('Refuser la candidature de {nom} ?', { nom: a.etudiant.nom }))) return;
    this.busyId.set(a.id);
    this.api.decide(a.id, statut).subscribe({
      next: (updated) => {
        this.applicants.update((list) => list.map((x) => (x.id === a.id ? updated : x)));
        this.busyId.set(null);
        this.message.set(
          this.i18n.t('{nom} a été prévenu(e) : {decision}.', {
            nom: a.etudiant.nom,
            decision: this.i18n.t(DECISIONS.find((d) => d.value === statut)?.label ?? '').toLowerCase(),
          }),
        );
      },
      error: (err) => {
        this.busyId.set(null);
        this.message.set(err.error?.message ?? 'Action impossible.');
      },
    });
  }

  openCv(a: Applicant): void {
    if (!a.etudiant.cvDocumentId) return;
    this.api.document(a.etudiant.cvDocumentId).subscribe({
      next: (blob) => openBlob(blob),
      error: () => this.message.set('Impossible d’ouvrir ce CV.'),
    });
  }
}

function normalize(value: string): string {
  return value.toLocaleLowerCase('fr').normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
}
