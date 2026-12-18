import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import { TPipe } from '../../shared/t.pipe';
interface Etape {
  titre: string;
  texte: string;
}

/** Explique le parcours de chaque rôle en étapes simples. */
@Component({
  selector: 'app-how-it-works',
  standalone: true,
  imports: [TPipe, RouterLink],
  template: `
    <section class="mx-auto max-w-5xl">
      <h1 class="text-3xl font-bold">{{ 'Comment ça marche' | t }}</h1>
      <p class="mt-2 max-w-2xl text-muted">{{ 'Sillage réunit les offres de stage et de PFE, le suivi des candidatures et les avis vérifiés d’anciens stagiaires. Chaque rôle a son espace.' | t }}</p>

      <div class="mt-8 grid gap-6 md:grid-cols-3">
        @for (r of roles; track r.titre) {
          <article class="card p-5">
            <h2 class="text-lg font-semibold" [class]="r.couleur">{{ r.titre | t }}</h2>
            <ol class="mt-4 space-y-4">
              @for (e of r.etapes; track e.titre; let i = $index) {
                <li class="flex gap-3">
                  <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface text-sm font-bold" aria-hidden="true">{{ i + 1 }}</span>
                  <div>
                    <p class="font-semibold">{{ e.titre | t }}</p>
                    <p class="text-sm text-muted">{{ e.texte | t }}</p>
                  </div>
                </li>
              }
            </ol>
            <a [routerLink]="r.lien" [queryParams]="r.params" class="btn-secondary mt-5 block text-center">{{ r.action | t }}</a>
          </article>
        }
      </div>

      <section class="card mt-8 p-5">
        <h2 class="text-lg font-semibold">{{ 'Le cycle d’une candidature' | t }}</h2>
        <ol class="mt-4 flex flex-wrap items-center gap-2 text-sm" [attr.aria-label]="'Statuts d\\'une candidature' | t">
          @for (s of statuts; track s; let last = $last) {
            <li class="chip">{{ s | t }}</li>
            @if (!last) { <li aria-hidden="true" class="text-muted">→</li> }
          }
        </ol>
        <p class="mt-3 text-sm text-muted">{{ 'L’entreprise fait évoluer le statut : entretien, puis décision finale (« Acceptée » ou « Refusée »). Après un stage accepté, l’étudiant peut déposer un avis vérifié.' | t }}</p>
      </section>
    </section>
  `,
})
export class HowItWorksComponent {
  readonly statuts = ['À postuler', 'Envoyée', 'Entretien', 'Acceptée ou refusée'];

  readonly roles: { titre: string; couleur: string; action: string; lien: string; params?: Record<string, string>; etapes: Etape[] }[] = [
    {
      titre: 'Étudiant',
      couleur: 'text-sillage',
      action: 'Créer un compte étudiant',
      lien: '/connexion',
      params: { mode: 'inscription' },
      etapes: [
        { titre: 'Créez votre profil', texte: 'Ajoutez vos compétences, votre niveau et votre CV en PDF.' },
        { titre: 'Trouvez une offre', texte: 'Filtrez par niveau, mode, gratification et note de l’entreprise. Créez une alerte.' },
        { titre: 'Postulez en un clic', texte: 'Votre CV est joint automatiquement. Suivez tout dans « Mes candidatures ».' },
        { titre: 'Donnez votre avis', texte: 'Après le stage, notez l’entreprise pour aider la promotion suivante.' },
      ],
    },
    {
      titre: 'Entreprise',
      couleur: 'text-elan-profond',
      action: 'Publier une offre',
      lien: '/connexion',
      params: { mode: 'inscription' },
      etapes: [
        { titre: 'Créez votre fiche', texte: 'Votre entreprise apparaît tout de suite dans l’annuaire.' },
        { titre: 'Publiez une offre', texte: 'Elle est en ligne immédiatement. Vous pouvez aussi garder un brouillon.' },
        { titre: 'Recevez les candidatures', texte: 'Consultez le profil et le CV de chaque candidat.' },
        { titre: 'Répondez', texte: 'Passez un candidat en entretien, acceptez ou refusez. L’étudiant est prévenu.' },
      ],
    },
    {
      titre: 'École',
      couleur: 'text-valide-profond',
      action: 'Voir les écoles partenaires',
      lien: '/ecoles',
      etapes: [
        { titre: 'Accueillez vos étudiants', texte: 'Ils s’inscrivent avec l’adresse e-mail de l’école. Vous êtes prévenu à chaque inscription.' },
        { titre: 'Gérez vos comptes', texte: 'Vous voyez et pouvez désactiver uniquement les comptes de vos étudiants.' },
        { titre: 'Modérez leurs avis', texte: 'Publiez ou rejetez les avis de vos étudiants, y compris ceux qui sont signalés.' },
        { titre: 'Suivez la promotion', texte: 'Taux de placement, candidatures et entreprises qui accueillent vos étudiants.' },
      ],
    },
  ];
}
