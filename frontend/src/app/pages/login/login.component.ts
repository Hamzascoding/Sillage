import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { Observable } from 'rxjs';
import { AuthService, homeForRole } from '../../core/auth.service';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthResponse, School } from '../../core/models';

import { TPipe } from '../../shared/t.pipe';
interface DemoAccount {
  role: string;
  email: string;
  motDePasse: string;
}

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [TPipe, ReactiveFormsModule, RouterLink],
  templateUrl: './login.component.html',
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);

  readonly mode = signal<'connexion' | 'inscription'>('connexion');

  /** Un compte de démonstration par type (données de db/seed.sql). */
  readonly demoAccounts: DemoAccount[] = [
    { role: 'Étudiant', email: 'yasmine@supcom.tn', motDePasse: 'demo1234' },
    { role: 'Entreprise', email: 'entreprise@demo.tn', motDePasse: 'entreprise1234' },
    { role: 'École (SUP’COM)', email: 'admin@demo.tn', motDePasse: 'admin1234' },
    { role: 'Administration de la plateforme', email: 'plateforme@demo.tn', motDePasse: 'plateforme1234' },
  ];

  readonly busy = signal(false);

  /** Domaines e-mail acceptés pour un compte étudiant (écoles partenaires). */
  private readonly schools = signal<School[]>([]);
  readonly domains = computed(() =>
    this.schools().flatMap((s) => s.domainesEmail.slice(0, 1)).map((d) => '@' + d).join(', '),
  );

  constructor() {
    // Les liens « Connexion » / « S’inscrire » de l'en-tête changent seulement ?mode= :
    // le composant reste affiché, il faut donc suivre les paramètres.
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      this.setMode(params.get('mode') === 'inscription' ? 'inscription' : 'connexion');
    });
    inject(ApiService).schools().subscribe({ next: (list) => this.schools.set(list), error: () => undefined });
  }
  readonly error = signal('');

  readonly loginForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    motDePasse: ['', Validators.required],
  });

  readonly registerForm = this.fb.nonNullable.group({
    nom: ['', [Validators.required, Validators.minLength(2)]],
    email: ['', [Validators.required, Validators.email]],
    motDePasse: ['', [Validators.required, Validators.minLength(8)]],
    role: ['etudiant' as 'etudiant' | 'entreprise', Validators.required],
  });

  /** Onglets du formulaire : l'adresse suit l'onglet, pour que les liens de l'en-tête restent cohérents. */
  switchMode(mode: 'connexion' | 'inscription'): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { mode: mode === 'inscription' ? 'inscription' : null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  setMode(mode: 'connexion' | 'inscription'): void {
    this.mode.set(mode);
    this.error.set('');
  }

  /** Remplit le formulaire de connexion avec un compte de démonstration. */
  useDemo(account: DemoAccount): void {
    this.loginForm.setValue({ email: account.email, motDePasse: account.motDePasse });
    this.error.set('');
  }

  setRole(role: 'etudiant' | 'entreprise'): void {
    this.registerForm.controls.role.setValue(role);
    this.error.set('');
  }

  submitLogin(): void {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    const { email, motDePasse } = this.loginForm.getRawValue();
    this.run(this.auth.login(email, motDePasse));
  }

  submitRegister(): void {
    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      return;
    }

    const { nom, email, motDePasse, role } = this.registerForm.getRawValue();

    this.run(this.auth.register(nom, email, motDePasse, role));
  }

  private run(request: Observable<AuthResponse>): void {
    this.busy.set(true);
    this.error.set('');

    request.subscribe({
      next: () => {
        this.busy.set(false);
        this.router.navigateByUrl(this.targetUrl());
      },
      error: (err) => {
        this.busy.set(false);
        this.error.set(
          err.error?.message ?? 'Connexion impossible. Vérifiez que l’API est démarrée.',
        );
      },
    });
  }

  /** Redirection selon le rôle de l'utilisateur. */
  private targetUrl(): string {
    const redirect = this.route.snapshot.queryParamMap.get('redirect');

    if (redirect && redirect.startsWith('/') && !redirect.startsWith('//')) {
      return redirect;
    }

    return homeForRole(this.auth.user()?.role);
  }
}
