import { Routes } from '@angular/router';
import { adminGuard, companyGuard, platformGuard, studentGuard } from './core/auth.guard';

export const routes: Routes = [
  // ------------------------------------------------------------ pages publiques
  {
    path: '',
    title: 'Sillage · Stages et PFE',
    loadComponent: () => import('./pages/home/home.component').then((m) => m.HomeComponent),
  },
  {
    path: 'offres',
    title: 'Offres · Sillage',
    loadComponent: () => import('./pages/offers/offers.component').then((m) => m.OffersComponent),
  },
  {
    path: 'offres/:id',
    title: 'Fiche offre · Sillage',
    loadComponent: () =>
      import('./pages/offer-detail/offer-detail.component').then((m) => m.OfferDetailComponent),
  },
  {
    path: 'entreprises',
    title: 'Entreprises · Sillage',
    loadComponent: () =>
      import('./pages/companies/companies.component').then((m) => m.CompaniesComponent),
  },
  {
    path: 'entreprises/:id',
    title: 'Entreprise · Sillage',
    loadComponent: () => import('./pages/company/company.component').then((m) => m.CompanyComponent),
  },
  {
    path: 'carte',
    title: 'Carte des entreprises · Sillage',
    loadComponent: () => import('./pages/map/companies-map.component').then((m) => m.CompaniesMapComponent),
  },
  {
    path: 'connexion',
    title: 'Connexion · Sillage',
    loadComponent: () => import('./pages/login/login.component').then((m) => m.LoginComponent),
  },

  // ------------------------------------------------------------ infos
  {
    path: 'comment-ca-marche',
    title: 'Comment ça marche · Sillage',
    loadComponent: () => import('./pages/info/how-it-works.component').then((m) => m.HowItWorksComponent),
  },
  {
    path: 'a-propos',
    title: 'À propos · Sillage',
    loadComponent: () => import('./pages/info/about.component').then((m) => m.AboutComponent),
  },
  {
    path: 'contact',
    title: 'Contact et FAQ · Sillage',
    loadComponent: () => import('./pages/info/contact.component').then((m) => m.ContactComponent),
  },
  {
    path: 'mentions-legales',
    title: 'Mentions légales · Sillage',
    loadComponent: () => import('./pages/info/legal.component').then((m) => m.LegalComponent),
  },

  // ------------------------------------------------------------ espace étudiant
  {
    path: 'etudiant',
    title: 'Mon espace · Sillage',
    canActivate: [studentGuard],
    loadComponent: () =>
      import('./pages/student/student-dashboard.component').then((m) => m.StudentDashboardComponent),
  },
  {
    path: 'suivi',
    title: 'Suivi des candidatures · Sillage',
    canActivate: [studentGuard],
    loadComponent: () => import('./pages/tracking/tracking.component').then((m) => m.TrackingComponent),
  },
  {
    path: 'favoris',
    title: 'Favoris et alertes · Sillage',
    canActivate: [studentGuard],
    loadComponent: () => import('./pages/favorites/favorites.component').then((m) => m.FavoritesComponent),
  },
  {
    path: 'profil',
    title: 'Profil et CV · Sillage',
    canActivate: [studentGuard],
    loadComponent: () => import('./pages/profile/profile.component').then((m) => m.ProfileComponent),
  },

  // ------------------------------------------------------------ espace entreprise
  {
    path: 'espace-entreprise',
    canActivate: [companyGuard],
    children: [
      {
        path: '',
        title: 'Espace entreprise · Sillage',
        loadComponent: () =>
          import('./pages/company-dashboard/company-dashboard.component').then((m) => m.CompanyDashboardComponent),
      },
      {
        path: 'offres',
        title: 'Mes offres · Sillage',
        loadComponent: () =>
          import('./pages/company-dashboard/my-offers.component').then((m) => m.MyOffersComponent),
      },
      {
        path: 'nouvelle-offre',
        title: 'Nouvelle offre · Sillage',
        loadComponent: () =>
          import('./pages/company-dashboard/offer-create.component').then((m) => m.OfferCreateComponent),
      },
      {
        path: 'offres/:id/modifier',
        title: 'Modifier l’offre · Sillage',
        loadComponent: () =>
          import('./pages/company-dashboard/offer-create.component').then((m) => m.OfferCreateComponent),
      },
      {
        path: 'candidatures',
        title: 'Candidatures reçues · Sillage',
        loadComponent: () =>
          import('./pages/company-dashboard/applicants.component').then((m) => m.ApplicantsComponent),
      },
      {
        path: 'fiche',
        title: 'Fiche entreprise · Sillage',
        loadComponent: () =>
          import('./pages/company-dashboard/company-profile.component').then((m) => m.CompanyProfileComponent),
      },
    ],
  },

  {
    path: 'ecoles',
    title: 'Écoles partenaires · Sillage',
    loadComponent: () => import('./pages/schools/schools.component').then((m) => m.SchoolsComponent),
  },

  // ------------------------------------------------------------ espace école / admin
  {
    path: 'ecole',
    canActivate: [adminGuard],
    children: [
      {
        path: '',
        title: 'Statistiques · Sillage',
        loadComponent: () => import('./pages/admin/admin-stats.component').then((m) => m.AdminStatsComponent),
      },
      {
        path: 'offres',
        title: 'Gestion des offres · Sillage',
        canActivate: [platformGuard],
        loadComponent: () =>
          import('./pages/admin/offer-moderation.component').then((m) => m.OfferModerationComponent),
      },
      {
        path: 'avis',
        title: 'Modération des avis · Sillage',
        loadComponent: () =>
          import('./pages/admin/review-moderation.component').then((m) => m.ReviewModerationComponent),
      },
      {
        path: 'utilisateurs',
        title: 'Utilisateurs · Sillage',
        loadComponent: () => import('./pages/admin/users.component').then((m) => m.UsersComponent),
      },
    ],
  },

  // Anciennes adresses
  { path: 'moderation', redirectTo: 'ecole/avis' },

  { path: '**', redirectTo: '' },
];
