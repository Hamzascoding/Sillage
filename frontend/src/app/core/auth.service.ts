import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { AuthResponse, SpaceKey, StudentProfile, User } from './models';

export const TOKEN_KEY = 'sillage_token';
const USER_KEY = 'sillage_user';

function readStoredUser(): User | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

/** Espace d'accueil de chaque rôle après connexion. */
export function homeForRole(role: User['role'] | undefined): string {
  if (role === 'entreprise') return '/espace-entreprise';
  if (role === 'admin') return '/ecole';
  return '/etudiant';
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly _user = signal<User | null>(readStoredUser());
  readonly user = this._user.asReadonly();
  readonly isLoggedIn = computed(() => this._user() !== null);
  readonly role = computed(() => this._user()?.role);

  /** École (admin rattaché à une école) ou plateforme (admin sans école). */
  readonly space = computed<SpaceKey | null>(() => {
    const user = this._user();
    if (!user) return null;
    if (user.role === 'admin') return user.ecole ? 'ecole' : 'plateforme';
    return user.role;
  });
  readonly isPlatformAdmin = computed(() => this.space() === 'plateforme');

  /** Photo de profil de l'étudiant (data URL), chargée depuis l'API. */
  private readonly _profilePicture = signal<string | null>(null);
  readonly profilePicture = this._profilePicture.asReadonly();

  constructor() {
    this.loadProfilePicture();
    this.refreshUser();
  }

  /** Relit le compte (rôle, école) : la session reste juste après un changement en base. */
  private refreshUser(): void {
    if (!this._user()) return;
    this.http.get<User>('/api/auth/me').subscribe({
      next: (user) => {
        localStorage.setItem(USER_KEY, JSON.stringify(user));
        this._user.set(user);
      },
      error: () => undefined,
    });
  }

  setProfilePicture(photoDataUrl: string | null): void {
    this._profilePicture.set(photoDataUrl);
  }

  /** Met à jour le nom affiché après modification du profil. */
  setDisplayName(nom: string): void {
    const user = this._user();
    if (!user) return;
    const updated = { ...user, nom };
    localStorage.setItem(USER_KEY, JSON.stringify(updated));
    this._user.set(updated);
  }

  login(email: string, motDePasse: string): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>('/api/auth/login', { email, motDePasse })
      .pipe(tap((r) => this.store(r)));
  }

  register(
    nom: string,
    email: string,
    motDePasse: string,
    role: 'etudiant' | 'entreprise',
  ): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>('/api/auth/register', { nom, email, motDePasse, role })
      .pipe(tap((r) => this.store(r)));
  }

  logout(redirect = true): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    this._user.set(null);
    this._profilePicture.set(null);

    if (redirect) this.router.navigate(['/']);
  }

  private store(response: AuthResponse): void {
    localStorage.setItem(TOKEN_KEY, response.token);
    localStorage.setItem(USER_KEY, JSON.stringify(response.user));
    this._user.set(response.user);
    this.loadProfilePicture();
  }

  private loadProfilePicture(): void {
    this._profilePicture.set(null);
    if (this._user()?.role !== 'etudiant') return;

    this.http.get<StudentProfile>('/api/profile').subscribe({
      next: (profile) => this._profilePicture.set(profile.photoDataUrl || null),
      error: () => this._profilePicture.set(null),
    });
  }
}
