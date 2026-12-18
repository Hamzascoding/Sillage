import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { MyCompany } from '../../core/models';
import { SpaceLayoutComponent } from '../../shared/space-layout.component';

import { TPipe } from '../../shared/t.pipe';
/** Gestion de la fiche entreprise affichée dans l'annuaire. */
@Component({
  selector: 'app-company-profile',
  standalone: true,
  imports: [TPipe, ReactiveFormsModule, RouterLink, SpaceLayoutComponent],
  template: `
    <app-space-layout titre="Fiche entreprise" sousTitre="Ces informations sont visibles sur votre page publique.">
      @if (company(); as c) {
        <a actions [routerLink]="['/entreprises', c.id]" class="btn-secondary">{{ 'Voir la page publique' | t }}</a>
      }

      @if (loading()) {
        <p class="text-muted">{{ 'Chargement…' | t }}</p>
      } @else {
        @if (company() && !company()!.valide) {
          <p class="mb-4 rounded-champ bg-ambre/20 p-3 text-sm text-amber-800">{{ 'Votre entreprise est suspendue par l’administration du site : elle n’apparaît pas dans l’annuaire.' | t }}</p>
        }
        <form [formGroup]="form" (ngSubmit)="save()" class="card grid gap-4 p-5 sm:grid-cols-2">
          <label class="sm:col-span-2">
            <span class="label">{{ 'Nom de l’entreprise *' | t }}</span>
            <input class="field" formControlName="nom" [class.field-error]="form.controls.nom.invalid && form.controls.nom.touched" />
          </label>
          <label><span class="label">{{ 'Secteur' | t }}</span><input class="field" formControlName="secteur" [placeholder]="'Ex. Télécoms & réseaux' | t" /></label>
          <label><span class="label">{{ 'Ville' | t }}</span><input class="field" formControlName="ville" [placeholder]="'Ex. Tunis' | t" /></label>
          <label><span class="label">{{ 'Taille' | t }}</span><input class="field" formControlName="taille" [placeholder]="'Ex. 120 collaborateurs' | t" /></label>
          <label><span class="label">{{ 'E-mail de contact' | t }}</span><input type="email" class="field" formControlName="emailContact" /></label>
          <label><span class="label">{{ 'Site web' | t }}</span><input type="url" class="field" formControlName="siteWeb" [placeholder]="'https://' | t" /></label>
          <label><span class="label">{{ 'Page LinkedIn' | t }}</span><input type="url" class="field" formControlName="linkedinUrl" [placeholder]="'https://www.linkedin.com/company/…' | t" /></label>
          <label class="sm:col-span-2">
            <span class="label">{{ 'Présentation' | t }}</span>
            <textarea rows="6" class="field" formControlName="description" [placeholder]="'Activité, équipes, ce qu’un stagiaire apprend chez vous…' | t"></textarea>
          </label>
          @if (message()) { <p class="text-sm font-semibold sm:col-span-2" [class.text-valide-profond]="!isError()" [class.text-rose-700]="isError()" aria-live="polite">{{ message() | t }}</p> }
          <div class="flex justify-end sm:col-span-2">
            <button type="submit" class="btn-primary" [disabled]="saving()">{{ 'Enregistrer' | t }}</button>
          </div>
        </form>
      }
    </app-space-layout>
  `,
})
export class CompanyProfileComponent {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder);

  readonly company = signal<MyCompany | null>(null);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly message = signal('');
  readonly isError = signal(false);

  readonly form = this.fb.nonNullable.group({
    nom: ['', [Validators.required, Validators.minLength(2)]],
    secteur: [''],
    ville: [''],
    taille: [''],
    emailContact: [''],
    siteWeb: [''],
    linkedinUrl: [''],
    description: [''],
  });

  constructor() {
    this.api.myCompany().subscribe({
      next: (c) => {
        this.company.set(c);
        this.form.patchValue(Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v ?? ''])));
        this.loading.set(false);
      },
      error: () => {
        this.message.set('Impossible de charger la fiche.');
        this.isError.set(true);
        this.loading.set(false);
      },
    });
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.api.updateMyCompany(this.form.getRawValue()).subscribe({
      next: (c) => {
        this.company.set(c);
        this.isError.set(false);
        this.message.set('Fiche enregistrée.');
        this.saving.set(false);
      },
      error: (err) => {
        this.isError.set(true);
        this.message.set(err.error?.message ?? 'Enregistrement impossible.');
        this.saving.set(false);
      },
    });
  }
}
