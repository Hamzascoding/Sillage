import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import { TPipe } from '../../shared/t.pipe';
/** Présentation du projet Sillage. */
@Component({
  selector: 'app-about',
  standalone: true,
  imports: [TPipe, RouterLink],
  template: `
    <article class="mx-auto max-w-3xl space-y-6">
      <header>
        <h1 class="text-3xl font-bold">{{ 'À propos de Sillage' | t }}</h1>
        <p class="mt-2 text-muted">{{ 'Projet Web, SUP’COM, année universitaire 2026/2027.' | t }}</p>
      </header>

      <section class="card p-5">
        <h2 class="text-lg font-semibold">{{ 'Le problème' | t }}</h2>
        <p class="mt-2 text-sm">{{ 'Les offres de stage et de PFE sont dispersées entre réseaux sociaux, e-mails et sites d’entreprises. Les étudiants perdent du temps, oublient des dates limites et ne savent pas comment se passe un stage dans une entreprise donnée.' | t }}</p>
      </section>

      <section class="card p-5">
        <h2 class="text-lg font-semibold">{{ 'Notre réponse' | t }}</h2>
        <ul class="mt-2 list-disc space-y-1 pl-5 text-sm">
          <li>{{ 'Un catalogue unique d’offres, publiées directement par les entreprises et surveillées par l’administration du site.' | t }}</li>
          <li>{{ 'Un suivi de chaque candidature, avec recherche, filtres et dates limites.' | t }}</li>
          <li>{{ 'Des avis vérifiés : seul un ancien stagiaire accepté peut noter l’entreprise.' | t }}</li>
          <li>{{ 'Un espace entreprise pour publier et traiter les candidatures.' | t }}</li>
          <li>{{ 'Un espace par école : ses étudiants, la modération de leurs avis et le placement de la promotion.' | t }}</li>
        </ul>
      </section>

      <section class="card p-5">
        <h2 class="text-lg font-semibold">{{ 'Le nom' | t }}</h2>
        <p class="mt-2 text-sm">{{ 'Le sillage est la trace qu’un bateau laisse derrière lui. Chaque stagiaire laisse une trace, son avis, qui guide les suivants.' | t }}</p>
      </section>

      <section class="card p-5">
        <h2 class="text-lg font-semibold">{{ 'Technologies' | t }}</h2>
        <p class="mt-2 text-sm">{{ 'Angular 19, TypeScript et Tailwind CSS pour l’interface. Node.js et Express pour l’API. PostgreSQL pour les données. Carte OpenStreetMap.' | t }}</p>
      </section>

      <p class="text-sm"><a routerLink="/comment-ca-marche" class="font-semibold text-sillage hover:underline">{{ 'Voir comment ça marche' | t }}</a> · <a routerLink="/contact" class="font-semibold text-sillage hover:underline">{{ 'Nous contacter' | t }}</a></p>
    </article>
  `,
})
export class AboutComponent {}
