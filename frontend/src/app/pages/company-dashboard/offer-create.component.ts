import { Component, inject, signal } from '@angular/core';
import { FormArray, FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { ManagedOffer, Mode, Niveau, OfferPayload } from '../../core/models';
import { SpaceLayoutComponent } from '../../shared/space-layout.component';
import { StatusBadgeComponent } from '../../shared/status-badge.component';

import { TPipe } from '../../shared/t.pipe';
const TYPES = ['Formation humaine', 'Stage d’ingénieur', 'PFE', 'Stage d’été'];

/** Création et modification d'une offre (brouillon ou publication immédiate). */
@Component({
  selector: 'app-offer-create',
  standalone: true,
  imports: [TPipe, ReactiveFormsModule, RouterLink, SpaceLayoutComponent, StatusBadgeComponent],
  template: `
    <app-space-layout [titre]="editId ? 'Modifier l’offre' : 'Nouvelle offre'" sousTitre="Les champs marqués * sont obligatoires. L’offre est publiée dès que vous l’enregistrez.">
      <a actions routerLink="/espace-entreprise/offres" class="btn-secondary">{{ 'Retour à mes offres' | t }}</a>

      @if (loading()) {
        <p class="text-muted">{{ 'Chargement…' | t }}</p>
      } @else {
        @if (existing(); as o) {
          <p class="mb-4 text-sm">{{ 'Statut actuel :' | t }} <app-status-badge [statut]="o.statut" kind="offre" />
            @if (o.statut === 'rejetee') { <span class="text-muted"> {{ '· retirée par l’administration du site.' | t }}</span> }
          </p>
        }

        <form [formGroup]="form" (ngSubmit)="save(false)" class="space-y-6" novalidate>
          <section class="card grid gap-4 p-5 sm:grid-cols-2">
            <h2 class="text-lg font-semibold sm:col-span-2">{{ 'L’essentiel' | t }}</h2>
            <label class="sm:col-span-2">
              <span class="label">{{ 'Titre du sujet *' | t }}</span>
              <input class="field" formControlName="titre" [placeholder]="'Ex. Détection d’anomalies réseau par machine learning' | t" [class.field-error]="invalid('titre')" />
              @if (invalid('titre')) { <span class="text-xs text-elan-profond">{{ 'Indiquez un titre (5 caractères minimum).' | t }}</span> }
            </label>
            <label>
              <span class="label">{{ 'Type de stage *' | t }}</span>
              <select class="field" formControlName="type">
                @for (t of types; track t) { <option [value]="t">{{ t | t }}</option> }
              </select>
            </label>
            <label>
              <span class="label">{{ 'Niveau visé *' | t }}</span>
              <select class="field" formControlName="niveau">
                @for (n of niveaux; track n) { <option [value]="n">{{ n | t }}</option> }
              </select>
            </label>
            <label>
              <span class="label">{{ 'Mode de travail *' | t }}</span>
              <select class="field" formControlName="mode">
                @for (m of modes; track m) { <option [value]="m">{{ m | t }}</option> }
              </select>
            </label>
            <label>
              <span class="label">{{ 'Ville *' | t }}</span>
              <input class="field" formControlName="ville" list="villes" [class.field-error]="invalid('ville')" />
              <datalist id="villes">
                @for (v of villes; track v) { <option [value]="v"></option> }
              </datalist>
            </label>
            <label>
              <span class="label">{{ 'Durée (semaines) *' | t }}</span>
              <input type="number" min="1" max="52" class="field" formControlName="dureeSemaines" [class.field-error]="invalid('dureeSemaines')" />
            </label>
            <label>
              <span class="label">{{ 'Date limite de candidature *' | t }}</span>
              <input type="date" class="field" formControlName="dateLimite" [min]="today" [class.field-error]="invalid('dateLimite')" />
            </label>
            <label class="flex items-center gap-2 text-sm font-semibold sm:col-span-2">
              <input type="checkbox" formControlName="remunere" /> {{ 'Stage gratifié (rémunéré)' | t }}
            </label>
          </section>

          <section class="card space-y-4 p-5">
            <h2 class="text-lg font-semibold">{{ 'Description' | t }}</h2>
            <label class="block">
              <span class="label">{{ 'Contexte et objectif *' | t }}</span>
              <textarea rows="4" class="field" formControlName="description" [class.field-error]="invalid('description')"></textarea>
              @if (invalid('description')) { <span class="text-xs text-elan-profond">{{ '20 caractères minimum.' | t }}</span> }
            </label>

            @for (list of lists; track list.key) {
              <fieldset>
                <legend class="label">{{ list.label | t }}</legend>
                <div class="space-y-2">
                  @for (ctrl of arr(list.key).controls; track $index; let i = $index) {
                    <div class="flex gap-2">
                      <input class="field" [formControl]="ctrl" [attr.aria-label]="(list.label | t) + ' ' + (i + 1)" [placeholder]="(list.placeholder) | t" />
                      <button type="button" class="rounded-champ px-3 text-muted hover:bg-surface" (click)="removeLine(list.key, i)" [attr.aria-label]="'Supprimer la ligne {n}' | t: { n: i + 1 }" [disabled]="arr(list.key).length === 1">✕</button>
                    </div>
                  }
                </div>
                <button type="button" class="mt-2 text-sm font-semibold text-sillage hover:underline" (click)="addLine(list.key)">{{ '+ Ajouter une ligne' | t }}</button>
              </fieldset>
            }
          </section>

          @if (error()) { <p class="rounded-champ bg-rose-50 p-3 text-sm font-semibold text-rose-700" role="alert">{{ error() | t }}</p> }

          <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" class="btn-secondary" [disabled]="saving()" (click)="save(true)">{{ 'Enregistrer en brouillon' | t }}</button>
            <button type="submit" class="btn-primary" [disabled]="saving()">{{ (saving() ? 'Envoi…' : 'Publier l’offre') | t }}</button>
          </div>
        </form>
      }
    </app-space-layout>
  `,
})
export class OfferCreateComponent {
  private readonly api = inject(ApiService);
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly types = TYPES;
  readonly niveaux: Niveau[] = ['1re année', '2e année', 'PFE'];
  readonly modes: Mode[] = ['Sur site', 'Hybride', 'À distance'];
  readonly villes = ['Tunis', 'Ariana', 'Ben Arous', 'La Marsa', 'Sousse', 'Sfax', 'Monastir', 'Nabeul', 'Bizerte', 'Gabès'];
  readonly today = new Date().toISOString().slice(0, 10);
  readonly lists = [
    { key: 'missions' as const, label: 'Missions', placeholder: 'Ex. Collecter et nettoyer les données' },
    { key: 'profil' as const, label: 'Profil recherché', placeholder: 'Ex. Python, notions de réseaux' },
  ];

  readonly editId = Number(this.route.snapshot.paramMap.get('id')) || null;
  readonly loading = signal(!!this.editId);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly existing = signal<ManagedOffer | null>(null);

  readonly form = this.fb.nonNullable.group({
    titre: ['', [Validators.required, Validators.minLength(5)]],
    type: [TYPES[2]],
    niveau: ['PFE' as Niveau],
    mode: ['Hybride' as Mode],
    ville: ['Tunis', Validators.required],
    dureeSemaines: [24, [Validators.required, Validators.min(1), Validators.max(52)]],
    dateLimite: ['', Validators.required],
    remunere: [true],
    description: ['', [Validators.required, Validators.minLength(20)]],
    missions: this.fb.array([this.fb.nonNullable.control('')]),
    profil: this.fb.array([this.fb.nonNullable.control('')]),
  });

  constructor() {
    if (this.editId) {
      this.api.offer(this.editId).subscribe({
        next: (offer) => {
          this.existing.set(offer);
          this.form.patchValue({ ...offer });
          for (const key of ['missions', 'profil'] as const) {
            const values = offer[key].length ? offer[key] : [''];
            this.form.setControl(key, this.fb.array(values.map((v) => this.fb.nonNullable.control(v))));
          }
          this.loading.set(false);
        },
        error: () => {
          this.error.set('Offre introuvable.');
          this.loading.set(false);
        },
      });
    }
  }

  arr(key: 'missions' | 'profil'): FormArray<FormControl<string>> {
    return this.form.controls[key];
  }

  addLine(key: 'missions' | 'profil'): void {
    this.arr(key).push(this.fb.nonNullable.control(''));
  }

  removeLine(key: 'missions' | 'profil', index: number): void {
    if (this.arr(key).length > 1) this.arr(key).removeAt(index);
  }

  invalid(name: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[name];
    return c.invalid && c.touched;
  }

  save(brouillon: boolean): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error.set('Vérifiez les champs signalés.');
      return;
    }
    const v = this.form.getRawValue();
    const payload: OfferPayload = {
      ...v,
      dureeSemaines: Number(v.dureeSemaines),
      missions: v.missions.map((m) => m.trim()).filter(Boolean),
      profil: v.profil.map((p) => p.trim()).filter(Boolean),
      brouillon,
    };

    this.saving.set(true);
    this.error.set('');
    const request = this.editId ? this.api.updateOffer(this.editId, payload) : this.api.createOffer(payload);
    request.subscribe({
      next: () => this.router.navigate(['/espace-entreprise/offres']),
      error: (err) => {
        this.error.set(err.error?.message ?? 'Enregistrement impossible.');
        this.saving.set(false);
      },
    });
  }
}
