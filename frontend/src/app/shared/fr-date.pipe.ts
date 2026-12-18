import { Pipe, PipeTransform, inject } from '@angular/core';
import { I18nService } from '../core/i18n.service';

/** Date longue dans la langue de l'interface (« 3 mars 2026 » / « 3 March 2026 »). */
@Pipe({ name: 'frDate', standalone: true, pure: false })
export class FrDatePipe implements PipeTransform {
  private readonly i18n = inject(I18nService);

  transform(value: string | null | undefined): string {
    if (!value) return '';
    const date = new Date(value.length === 10 ? `${value}T12:00:00` : value);
    return Number.isNaN(date.getTime())
      ? ''
      : date.toLocaleDateString(this.i18n.locale(), { day: 'numeric', month: 'long', year: 'numeric' });
  }
}
