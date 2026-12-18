import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import { TPipe } from '../../shared/t.pipe';
/** Mentions légales et protection des données (projet académique). */
@Component({
  selector: 'app-legal',
  standalone: true,
  imports: [TPipe, RouterLink],
  template: `
    <article class="mx-auto max-w-3xl space-y-6 text-sm">
      <h1 class="text-3xl font-bold">{{ 'Mentions légales et données personnelles' | t }}</h1>

      <section class="card p-5">
        <h2 class="text-lg font-semibold">{{ 'Éditeur' | t }}</h2>
        <p class="mt-2">{{ 'Sillage est un projet académique réalisé à SUP’COM (École Supérieure des Communications de Tunis), année 2026/2027. Le site n’a pas de but commercial.' | t }}</p>
      </section>

      <section class="card p-5">
        <h2 class="text-lg font-semibold">{{ 'Données collectées' | t }}</h2>
        <ul class="mt-2 list-disc space-y-1 pl-5">
          <li>{{ 'Compte : nom, adresse e-mail, mot de passe chiffré (bcrypt), rôle.' | t }}</li>
          <li>{{ 'Profil étudiant : école, niveau, compétences, langues, photo et CV (facultatifs).' | t }}</li>
          <li>{{ 'Candidatures, favoris, alertes, avis et notifications.' | t }}</li>
        </ul>
        <p class="mt-2">{{ 'Ces données servent uniquement au fonctionnement du site. Elles ne sont ni vendues ni transmises à des tiers.' | t }}</p>
      </section>

      <section class="card p-5">
        <h2 class="text-lg font-semibold">{{ 'Qui voit quoi' | t }}</h2>
        <ul class="mt-2 list-disc space-y-1 pl-5">
          <li>{{ 'Une entreprise voit le profil et le CV d’un étudiant seulement s’il a postulé à une de ses offres.' | t }}</li>
          <li>{{ 'Un avis publié affiche le prénom et l’initiale du nom de l’auteur.' | t }}</li>
          <li>{{ 'Votre école voit votre compte, vos candidatures (en nombre) et vos avis pour la modération. L’administration du site voit tous les comptes.' | t }}</li>
        </ul>
      </section>

      <section class="card p-5">
        <h2 class="text-lg font-semibold">{{ 'Vos droits' | t }}</h2>
        <p class="mt-2">{{ 'Vous pouvez consulter et modifier vos données dans votre profil. Pour supprimer votre compte, écrivez-nous depuis la page' | t }} <a routerLink="/contact" class="font-semibold text-sillage hover:underline">{{ 'Contact' | t }}</a>.</p>
      </section>

      <section class="card p-5">
        <h2 class="text-lg font-semibold">{{ 'Cookies' | t }}</h2>
        <p class="mt-2">{{ 'Le site n’utilise pas de cookies publicitaires. Il garde votre session, votre thème et votre langue dans le stockage local du navigateur.' | t }}</p>
      </section>
    </article>
  `,
})
export class LegalComponent {}
