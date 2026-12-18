import { Component, ElementRef, HostListener, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService, homeForRole } from '../core/auth.service';
import { AppNotification } from '../core/models';
import { NotificationsService } from '../core/notifications.service';
import { ThemeService } from '../core/theme.service';
import { I18nService } from '../core/i18n.service';

import { TPipe } from './t.pipe';
interface NavLink {
  label: string;
  path: string;
  exact?: boolean;
}

const ACCOUNT_LINKS: Record<string, NavLink[]> = {
  etudiant: [
    { label: 'Tableau de bord', path: '/etudiant' },
    { label: 'Mes candidatures', path: '/suivi' },
    { label: 'Favoris et alertes', path: '/favoris' },
    { label: 'Profil et CV', path: '/profil' },
  ],
  entreprise: [
    { label: 'Tableau de bord', path: '/espace-entreprise' },
    { label: 'Mes offres', path: '/espace-entreprise/offres' },
    { label: 'Candidatures reçues', path: '/espace-entreprise/candidatures' },
    { label: 'Fiche entreprise', path: '/espace-entreprise/fiche' },
  ],
  ecole: [
    { label: 'Tableau de bord', path: '/ecole' },
    { label: 'Avis de mes étudiants', path: '/ecole/avis' },
    { label: 'Mes étudiants', path: '/ecole/utilisateurs' },
  ],
  plateforme: [
    { label: 'Statistiques', path: '/ecole' },
    { label: 'Offres', path: '/ecole/offres' },
    { label: 'Avis', path: '/ecole/avis' },
    { label: 'Comptes et entreprises', path: '/ecole/utilisateurs' },
  ],
};

/** Barre d'onglets mobile (< 768 px) : actions principales au pouce. */
const TAB_LINKS: Record<string, NavLink[]> = {
  visiteur: [
    { label: 'Accueil', path: '/', exact: true },
    { label: 'Offres', path: '/offres' },
    { label: 'Entreprises', path: '/entreprises' },
    { label: 'Écoles', path: '/ecoles' },
  ],
  etudiant: [
    { label: 'Accueil', path: '/etudiant' },
    { label: 'Offres', path: '/offres' },
    { label: 'Suivi', path: '/suivi' },
    { label: 'Profil', path: '/profil' },
  ],
  entreprise: [
    { label: 'Accueil', path: '/espace-entreprise', exact: true },
    { label: 'Offres', path: '/espace-entreprise/offres' },
    { label: 'Candidats', path: '/espace-entreprise/candidatures' },
    { label: 'Fiche', path: '/espace-entreprise/fiche' },
  ],
  ecole: [
    { label: 'Accueil', path: '/ecole', exact: true },
    { label: 'Avis', path: '/ecole/avis' },
    { label: 'Étudiants', path: '/ecole/utilisateurs' },
    { label: 'Écoles', path: '/ecoles' },
  ],
  plateforme: [
    { label: 'Stats', path: '/ecole', exact: true },
    { label: 'Offres', path: '/ecole/offres' },
    { label: 'Avis', path: '/ecole/avis' },
    { label: 'Comptes', path: '/ecole/utilisateurs' },
  ],
};

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [TPipe, RouterLink, RouterLinkActive],
  template: `
    <header class="border-b border-bordure bg-white">
      <div class="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <a routerLink="/" class="flex items-center gap-2" [attr.aria-label]="'Sillage, retour à l’accueil' | t">
          <img src="logo.png" alt="" width="36" height="36" class="rounded-lg" />
          <span class="font-display text-xl font-bold">{{ 'Sillage' | t }}</span>
        </a>

        <nav [attr.aria-label]="'Navigation principale' | t" class="hidden items-center gap-6 md:flex">
          <a routerLink="/offres" routerLinkActive="text-sillage" class="font-semibold hover:text-sillage">{{ 'Offres' | t }}</a>
          <a routerLink="/entreprises" routerLinkActive="text-sillage" class="font-semibold hover:text-sillage">{{ 'Entreprises' | t }}</a>
          <a routerLink="/ecoles" routerLinkActive="text-sillage" class="font-semibold hover:text-sillage">{{ 'Écoles' | t }}</a>
          <a routerLink="/carte" routerLinkActive="text-sillage" class="font-semibold hover:text-sillage">{{ 'Carte' | t }}</a>
          @if (auth.isLoggedIn()) {
            <a [routerLink]="home()" routerLinkActive="text-sillage" class="font-semibold hover:text-sillage">{{ spaceLabel() | t }}</a>
          }
        </nav>

        <div class="flex items-center gap-1 sm:gap-2">
          <div class="flex rounded-full border border-bordure p-0.5 text-xs font-semibold" role="group" [attr.aria-label]="'Langue' | t">
            <button type="button" lang="fr" class="rounded-full px-2 py-1"
                    [class]="i18n.lang() === 'fr' ? 'bg-sillage text-white' : 'text-muted hover:text-encre'"
                    [attr.aria-pressed]="i18n.lang() === 'fr'" (click)="i18n.setLang('fr')">{{ 'FR' | t }}</button>
            <button type="button" lang="en" class="rounded-full px-2 py-1"
                    [class]="i18n.lang() === 'en' ? 'bg-sillage text-white' : 'text-muted hover:text-encre'"
                    [attr.aria-pressed]="i18n.lang() === 'en'" (click)="i18n.setLang('en')">{{ 'EN' | t }}</button>
          </div>
          <button
            type="button"
            class="rounded-full p-2 text-muted hover:bg-surface hover:text-encre"
            (click)="theme.toggle()"
            [attr.aria-label]="(theme.dark() ? 'Passer en mode clair' : 'Passer en mode sombre') | t"
            [attr.aria-pressed]="theme.dark()"
          >
            @if (theme.dark()) {
              <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>
            } @else {
              <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/></svg>
            }
          </button>

          @if (auth.isLoggedIn()) {
            <!-- Notifications -->
            <div class="relative">
              <button
                type="button"
                class="relative rounded-full p-2 text-muted hover:bg-surface hover:text-encre"
                (click)="toggle('notifs')"
                [attr.aria-expanded]="openMenu() === 'notifs'"
                [attr.aria-label]="('Notifications' + (notifs.unread() ? ', ' + notifs.unread() + ' non lue(s)' : '')) | t"
              >
                <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/></svg>
                @if (notifs.unread()) {
                  <span class="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-elan px-1 text-[10px] font-bold text-white">{{ notifs.unread() > 9 ? '9+' : notifs.unread() }}</span>
                }
              </button>

              @if (openMenu() === 'notifs') {
                <div class="absolute right-0 top-full z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-bordure bg-white shadow-lg">
                  <div class="flex items-center justify-between border-b border-bordure px-4 py-3">
                    <p class="font-semibold">{{ 'Notifications' | t }}</p>
                    @if (notifs.unread()) {
                      <button type="button" class="text-xs font-semibold text-sillage hover:underline" (click)="notifs.markAllRead()">{{ 'Tout marquer comme lu' | t }}</button>
                    }
                  </div>
                  <ul class="max-h-96 overflow-y-auto">
                    @for (n of notifs.items(); track n.id) {
                      <li>
                        <button type="button" class="flex w-full gap-3 px-4 py-3 text-left text-sm hover:bg-surface" (click)="openNotification(n)">
                          <span class="mt-1.5 h-2 w-2 shrink-0 rounded-full" [class]="n.lu ? 'bg-transparent' : 'bg-elan'" aria-hidden="true"></span>
                          <span>
                            <span [class.font-semibold]="!n.lu">{{ n.message | t }}</span>
                            <span class="mt-0.5 block text-xs text-muted">{{ ago(n.creeLe) }}</span>
                          </span>
                        </button>
                      </li>
                    } @empty {
                      <li class="px-4 py-6 text-center text-sm text-muted">{{ 'Aucune notification.' | t }}</li>
                    }
                  </ul>
                </div>
              }
            </div>

            <!-- Compte -->
            <div class="relative">
              <button
                type="button"
                class="flex items-center gap-2 rounded-champ px-2 py-1.5 transition hover:bg-surface"
                (click)="toggle('compte')"
                [attr.aria-expanded]="openMenu() === 'compte'"
                aria-haspopup="true"
              >
                @if (auth.profilePicture()) {
                  <img [src]="auth.profilePicture()!" alt="" class="h-8 w-8 rounded-full object-cover" />
                } @else {
                  <span class="flex h-8 w-8 items-center justify-center rounded-full bg-sillage/10 text-xs font-bold text-sillage" aria-hidden="true">{{ initials() }}</span>
                }
                <span class="hidden max-w-36 truncate text-sm font-medium text-muted sm:inline">{{ auth.user()?.nom }}</span>
              </button>

              @if (openMenu() === 'compte') {
                <div class="absolute right-0 top-full z-50 mt-2 flex w-60 flex-col rounded-xl border border-bordure bg-white p-2 shadow-lg">
                  <div class="border-b border-bordure px-3 py-2">
                    <p class="text-xs text-muted">{{ spaceLabel() | t }}</p>
                    <p class="truncate text-sm font-semibold">{{ auth.user()?.nom }}</p>
                  </div>
                  @for (link of accountLinks(); track link.path) {
                    <a [routerLink]="link.path" routerLinkActive="bg-surface text-sillage" [routerLinkActiveOptions]="{ exact: true }"
                       class="rounded-lg px-3 py-2 text-sm font-medium hover:bg-surface" (click)="openMenu.set(null)">{{ link.label | t }}</a>
                  }
                  <div class="my-1 border-t border-bordure"></div>
                  <button type="button" class="w-full rounded-lg px-3 py-2 text-left text-sm font-semibold text-red-600 hover:bg-red-50" (click)="logout()">
                    {{ 'Déconnexion' | t }}
                  </button>
                </div>
              }
            </div>
          } @else {
            <a routerLink="/connexion" class="hidden font-semibold hover:text-sillage sm:inline">{{ 'Connexion' | t }}</a>
            <a routerLink="/connexion" [queryParams]="{ mode: 'inscription' }" class="btn-primary">{{ 'S’inscrire' | t }}</a>
          }
        </div>
      </div>
    </header>

    <!-- Barre d'onglets mobile -->
    <nav [attr.aria-label]="'Navigation mobile' | t" class="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-bordure bg-white md:hidden">
      @for (tab of tabs(); track tab.path) {
        <a [routerLink]="tab.path" routerLinkActive="text-sillage" [routerLinkActiveOptions]="{ exact: !!tab.exact }"
           class="flex flex-col items-center gap-0.5 py-2 text-xs font-semibold text-muted">
          {{ tab.label | t }}
        </a>
      }
    </nav>
  `,
})
export class HeaderComponent {
  readonly auth = inject(AuthService);
  readonly notifs = inject(NotificationsService);
  readonly theme = inject(ThemeService);
  readonly i18n = inject(I18nService);
  private readonly router = inject(Router);
  private readonly host = inject(ElementRef<HTMLElement>);

  readonly openMenu = signal<'notifs' | 'compte' | null>(null);

  readonly home = computed(() => homeForRole(this.auth.user()?.role));
  readonly spaceLabel = computed(() =>
    ({ etudiant: 'Mon espace', entreprise: 'Espace entreprise', ecole: 'Espace école', plateforme: 'Administration' })[this.auth.space() ?? 'etudiant'],
  );
  readonly accountLinks = computed(() => ACCOUNT_LINKS[this.auth.space() ?? ''] ?? []);
  readonly tabs = computed(() => TAB_LINKS[this.auth.space() ?? 'visiteur']);

  readonly initials = computed(() =>
    (this.auth.user()?.nom ?? '')
      .split(' ')
      .filter(Boolean)
      .map((w) => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase(),
  );

  /** Ferme les menus au clic à l'extérieur et avec Échap. */
  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.host.nativeElement.contains(event.target as Node)) this.openMenu.set(null);
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.openMenu.set(null);
  }

  toggle(menu: 'notifs' | 'compte'): void {
    this.openMenu.set(this.openMenu() === menu ? null : menu);
    if (menu === 'notifs') this.notifs.refresh();
  }

  openNotification(n: AppNotification): void {
    this.notifs.markRead(n);
    this.openMenu.set(null);
    if (n.lien) this.router.navigateByUrl(n.lien);
  }

  ago(iso: string): string {
    const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
    if (minutes < 1) return this.i18n.t('À l’instant');
    if (minutes < 60) return this.i18n.t('Il y a {n} min', { n: minutes });
    const hours = Math.round(minutes / 60);
    if (hours < 24) return this.i18n.t('Il y a {n} h', { n: hours });
    const days = Math.round(hours / 24);
    return days === 1 ? this.i18n.t('Hier') : this.i18n.t('Il y a {n} jours', { n: days });
  }

  logout(): void {
    this.openMenu.set(null);
    this.auth.logout();
  }
}
