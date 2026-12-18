import { Component, Input } from '@angular/core';
import { OFFER_STATUT_LABELS, OfferStatut, STATUT_LABELS, Statut } from '../core/models';

import { TPipe } from './t.pipe';
const APPLICATION_CLASSES: Record<Statut, string> = {
  a_postuler: 'bg-surface text-muted',
  envoyee: 'bg-sillage/10 text-sillage',
  entretien: 'bg-ambre/20 text-amber-800',
  acceptee: 'bg-valide/15 text-valide-profond',
  refusee: 'bg-rose-100 text-rose-700',
};

const OFFER_CLASSES: Record<OfferStatut, string> = {
  brouillon: 'bg-surface text-muted',
  en_attente: 'bg-ambre/20 text-amber-800',
  publiee: 'bg-valide/15 text-valide-profond',
  rejetee: 'bg-rose-100 text-rose-700',
  archivee: 'bg-surface text-muted',
};

/** Pastille de statut (candidature ou offre). « Nouvelle » côté entreprise pour une candidature envoyée. */
@Component({
  selector: 'app-status-badge',
  standalone: true,
  imports: [TPipe],
  template: `<span class="chip" [class]="classes">{{ label | t }}</span>`,
})
export class StatusBadgeComponent {
  @Input({ required: true }) statut!: Statut | OfferStatut;
  @Input() kind: 'candidature' | 'offre' = 'candidature';
  @Input() vueEntreprise = false;

  get label(): string {
    if (this.kind === 'offre') return OFFER_STATUT_LABELS[this.statut as OfferStatut];
    if (this.vueEntreprise && this.statut === 'envoyee') return 'Nouvelle';
    return STATUT_LABELS[this.statut as Statut];
  }

  get classes(): string {
    return this.kind === 'offre'
      ? OFFER_CLASSES[this.statut as OfferStatut]
      : APPLICATION_CLASSES[this.statut as Statut];
  }
}
