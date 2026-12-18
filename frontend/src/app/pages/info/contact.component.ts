import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { CONTACT_SUBJECTS } from '../../core/models';

import { TPipe } from '../../shared/t.pipe';
/** Formulaire de contact (enregistré en base, traité par l'école) et FAQ. */
@Component({
  selector: 'app-contact',
  standalone: true,
  imports: [TPipe, ReactiveFormsModule],
  template: `
    <div class="mx-auto grid max-w-5xl gap-8 lg:grid-cols-[1fr_22rem]">
      <section>
        <h1 class="text-3xl font-bold">{{ 'Contact' | t }}</h1>
        <p class="mt-2 text-muted">{{ 'Une question, un problème, un partenariat ? L’équipe de l’école lit chaque message.' | t }}</p>

        @if (sent()) {
          <div class="card mt-6 p-6" role="status">
            <p class="font-semibold text-valide-profond">{{ 'Message envoyé.' | t }}</p>
            <p class="mt-1 text-sm text-muted">{{ 'Nous répondons à l’adresse indiquée, en général sous 48 heures.' | t }}</p>
            <button type="button" class="btn-secondary mt-4" (click)="sent.set(false)">{{ 'Envoyer un autre message' | t }}</button>
          </div>
        } @else {
          <form [formGroup]="form" (ngSubmit)="submit()" class="card mt-6 space-y-4 p-5" novalidate>
            <div class="grid gap-4 sm:grid-cols-2">
              <label><span class="label">{{ 'Nom' | t }}</span>
                <input class="field" formControlName="nom" autocomplete="name" [class.field-error]="invalid('nom')" />
                @if (invalid('nom')) { <span class="mt-1 block text-sm text-elan-profond">{{ 'Indiquez votre nom.' | t }}</span> }</label>
              <label><span class="label">{{ 'Adresse e-mail' | t }}</span>
                <input class="field" type="email" formControlName="email" autocomplete="email" [class.field-error]="invalid('email')" />
                @if (invalid('email')) { <span class="mt-1 block text-sm text-elan-profond">{{ 'Adresse e-mail invalide.' | t }}</span> }</label>
            </div>
            <label class="block"><span class="label">{{ 'Sujet' | t }}</span>
              <select class="field" formControlName="sujet">
                @for (s of subjects; track s) { <option [value]="s">{{ s | t }}</option> }
              </select></label>
            <label class="block"><span class="label">{{ 'Message' | t }}</span>
              <textarea rows="6" class="field" formControlName="message" [class.field-error]="invalid('message')"></textarea>
              <span class="mt-1 flex justify-between text-xs text-muted">
                <span>@if (invalid('message')) { <span class="text-elan-profond">{{ '10 caractères minimum.' | t }}</span> }</span>
                <span>{{ form.controls.message.value.length }}/3000</span>
              </span></label>
            @if (error()) { <p class="text-sm text-elan-profond" role="alert">{{ error() | t }}</p> }
            <button type="submit" class="btn-primary" [disabled]="busy()">{{ (busy() ? 'Envoi…' : 'Envoyer') | t }}</button>
          </form>
        }
      </section>

      <aside>
        <h2 class="text-lg font-semibold">{{ 'Questions fréquentes' | t }}</h2>
        <div class="mt-3 space-y-2">
          @for (q of faq; track q.q) {
            <details class="card p-4">
              <summary class="cursor-pointer font-semibold">{{ q.q | t }}</summary>
              <p class="mt-2 text-sm text-muted">{{ q.r | t }}</p>
            </details>
          }
        </div>
      </aside>
    </div>
  `,
})
export class ContactComponent {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder);

  readonly subjects = CONTACT_SUBJECTS;
  readonly busy = signal(false);
  readonly sent = signal(false);
  readonly error = signal('');

  readonly form = this.fb.nonNullable.group({
    nom: [this.auth.user()?.nom ?? '', [Validators.required, Validators.minLength(2)]],
    email: [this.auth.user()?.email ?? '', [Validators.required, Validators.email]],
    sujet: [CONTACT_SUBJECTS[0] as string, Validators.required],
    message: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(3000)]],
  });

  readonly faq = [
    { q: 'Qui peut déposer un avis ?', r: 'Seul un étudiant dont la candidature a été acceptée par l’entreprise. Son école publie l’avis après modération.' },
    { q: 'Pourquoi mon offre n’est pas visible ?', r: 'Une offre est en ligne dès sa publication. Si elle n’apparaît plus, l’administration du site l’a retirée : vous avez reçu une notification avec le motif.' },
    { q: 'Je ne peux pas créer de compte étudiant.', r: 'Utilisez l’adresse e-mail fournie par votre école. La liste des écoles partenaires et de leurs adresses est sur la page Écoles.' },
    { q: 'Comment joindre mon CV ?', r: 'Ajoutez un PDF dans votre profil. Il est joint automatiquement à chaque candidature envoyée.' },
    { q: 'Comment être prévenu des nouvelles offres ?', r: 'Sur la page Offres, choisissez vos filtres puis « Créer une alerte ».' },
  ];

  invalid(name: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[name];
    return c.invalid && c.touched;
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.busy.set(true);
    this.error.set('');
    this.api.sendContact(this.form.getRawValue()).subscribe({
      next: () => {
        this.busy.set(false);
        this.sent.set(true);
        this.form.controls.message.reset('');
      },
      error: (err) => {
        this.busy.set(false);
        this.error.set(err.error?.message ?? 'Envoi impossible. Réessayez plus tard.');
      },
    });
  }
}
