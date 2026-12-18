import { Injectable, effect, signal } from '@angular/core';

// Clé v2 : le mode clair est le défaut ; seul un choix explicite est mémorisé.
const KEY = 'sillage_theme_choice';

/** Mode clair (par défaut) / sombre (classe « dark » sur <html>), mémorisé dans le navigateur. */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly dark = signal<boolean>(this.initial());

  constructor() {
    effect(() => {
      const dark = this.dark();
      document.documentElement.classList.toggle('dark', dark);
      document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
    });
  }

  toggle(): void {
    this.dark.update((d) => !d);
    localStorage.setItem(KEY, this.dark() ? 'dark' : 'light');
  }

  private initial(): boolean {
    localStorage.removeItem('sillage_theme');
    return localStorage.getItem(KEY) === 'dark';
  }
}
