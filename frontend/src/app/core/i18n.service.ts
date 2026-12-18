import { Injectable, effect, signal } from '@angular/core';
import { EN, EN_PATTERNS } from './i18n/en';

export type Lang = 'fr' | 'en';

const KEY = 'sillage_lang';

/**
 * Langue de l'interface (français par défaut, anglais en option).
 * Le texte français sert de clé : sans traduction, le texte français reste affiché.
 */
@Injectable({ providedIn: 'root' })
export class I18nService {
  readonly lang = signal<Lang>(this.initial());

  constructor() {
    effect(() => {
      document.documentElement.lang = this.lang();
    });
  }

  setLang(lang: Lang): void {
    this.lang.set(lang);
    localStorage.setItem(KEY, lang);
  }

  toggle(): void {
    this.setLang(this.lang() === 'fr' ? 'en' : 'fr');
  }

  /** Locale à utiliser pour les dates et les nombres. */
  locale(): string {
    return this.lang() === 'en' ? 'en-GB' : 'fr-FR';
  }

  /**
   * Traduit un texte français. Les paramètres {nom} sont remplacés après traduction.
   * Les espaces multiples sont réduits pour retrouver la clé.
   */
  t(text: string, params?: Record<string, string | number>): string {
    let out = text;
    if (this.lang() === 'en') {
      const key = text.replace(/\s+/g, ' ').trim();
      const found = EN[key];
      if (found !== undefined) {
        const lead = text.match(/^\s*/)?.[0] ?? '';
        const trail = text.match(/\s*$/)?.[0] ?? '';
        out = lead + found + trail;
      } else {
        const pattern = EN_PATTERNS.find(([re]) => re.test(key));
        if (pattern) out = key.replace(pattern[0], pattern[1]);
      }
    }
    if (params) {
      for (const [name, value] of Object.entries(params)) {
        out = out.split(`{${name}}`).join(String(value));
      }
    }
    return out;
  }

  private initial(): Lang {
    try {
      return localStorage.getItem(KEY) === 'en' ? 'en' : 'fr';
    } catch {
      return 'fr';
    }
  }
}
