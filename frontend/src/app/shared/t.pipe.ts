import { Pipe, PipeTransform, inject } from '@angular/core';
import { I18nService } from '../core/i18n.service';

/**
 * Traduction dans les templates : {{ 'Mes candidatures' | t }}.
 * Pipe impur pour suivre le changement de langue ; une valeur non textuelle est rendue telle quelle.
 */
@Pipe({ name: 't', standalone: true, pure: false })
export class TPipe implements PipeTransform {
  private readonly i18n = inject(I18nService);

  transform<T>(value: T, params?: Record<string, string | number>): T | string {
    return typeof value === 'string' ? this.i18n.t(value, params) : value;
  }
}
