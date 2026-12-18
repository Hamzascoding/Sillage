import { Component, Input, inject } from '@angular/core';

import { I18nService } from '../core/i18n.service';
@Component({
  selector: 'app-stars',
  standalone: true,
  template: `
    <span class="inline-flex" role="img" [attr.aria-label]="label">
      @for (s of stars; track s) {
        <span
          class="leading-none"
          [class.text-ambre]="s <= rounded"
          [class.text-gray-300]="s > rounded"
          aria-hidden="true"
          >★</span
        >
      }
    </span>
  `,
})
export class StarsComponent {
  private readonly i18n = inject(I18nService);
  @Input() value: number | null = 0;
  readonly stars = [1, 2, 3, 4, 5];

  get rounded(): number {
    return Math.round(this.value ?? 0);
  }

  get label(): string {
    return this.value === null
      ? this.i18n.t('Pas encore de note')
      : this.i18n.t('Note de {n} sur 5', { n: this.value });
  }
}
