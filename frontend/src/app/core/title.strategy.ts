import { Injectable, effect, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { I18nService } from './i18n.service';

/** Titre de l'onglet du navigateur, traduit et mis à jour au changement de langue. */
@Injectable({ providedIn: 'root' })
export class TranslatedTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);
  private readonly i18n = inject(I18nService);
  private current = 'Sillage · Stages et PFE';

  constructor() {
    super();
    effect(() => {
      this.i18n.lang();
      this.title.setTitle(this.i18n.t(this.current));
    });
  }

  override updateTitle(snapshot: RouterStateSnapshot): void {
    this.current = this.buildTitle(snapshot) ?? 'Sillage · Stages et PFE';
    this.title.setTitle(this.i18n.t(this.current));
  }
}
