
import { Router } from 'express';
import {
  authenticate,
  optionalAuth,
  requireRole,
  requirePlatformAdmin,
} from '../middleware/auth.js';

import { register, login, me } from '../controllers/authController.js';
import { listSchools, getSchool } from '../controllers/schoolsController.js';

import {
  listOffers,
  getOffer,
  createOffer,
  updateOffer,
  archiveOffer,
} from '../controllers/offersController.js';

import {
  listCompanies,
  getCompany,
  addReview,
} from '../controllers/companiesController.js';

import {
  listApplications,
  createApplication,
  updateApplication,
  deleteApplication,
} from '../controllers/applicationsController.js';

import {
  listReviews,
  reviewCounts,
  moderateReview,
  reportReview,
} from '../controllers/reviewsController.js';

import {
  listNotifications,
  markRead,
  markAllRead,
} from '../controllers/notificationsController.js';

import {
  listAlerts,
  createAlert,
  toggleAlert,
  deleteAlert,
} from '../controllers/alertsController.js';

import {
  reviewableCompanies,
  recommendations,
} from '../controllers/studentController.js';

import {
  sendMessage,
  listMessages,
  setMessageHandled,
} from '../controllers/contactController.js';

import {
  getMyCompany,
  updateMyCompany,
  listMyOffers,
  listApplicants,
  updateApplicantStatus,
} from '../controllers/companySpaceController.js';

import {
  getProfile,
  updateProfile,
  downloadDocument,
} from '../controllers/profileController.js';

import {
  listFavorites,
  addFavorite,
  removeFavorite,
} from '../controllers/favoritesController.js';

import {
  getStats,
  listOffersForModeration,
  moderateOffer,
  listAllCompanies,
  validateCompany,
  listUsers,
  setUserActive,
} from '../controllers/adminController.js';

const router = Router();

const etudiant = [authenticate, requireRole('etudiant')];
const entreprise = [authenticate, requireRole('entreprise')];
const admin = [authenticate, requireRole('admin')];
const plateforme = [authenticate, requirePlatformAdmin];

// ==========================================
// AUTHENTIFICATION
// ==========================================

router.post('/auth/register', register);
router.post('/auth/login', login);
router.get('/auth/me', authenticate, me);

// ==========================================
// ÉCOLES (annuaire public)
// ==========================================

router.get('/schools', listSchools);
router.get('/schools/:id', getSchool);

// ==========================================
// OFFRES
// ==========================================

// Consultation publique (offres publiées). optionalAuth : l'entreprise
// propriétaire et l'administration voient aussi les offres non publiées.
router.get('/offers', listOffers);
router.get('/offers/:id', optionalAuth, getOffer);

// Gestion réservée à l'entreprise propriétaire
router.post('/offers', ...entreprise, createOffer);
router.put('/offers/:id', ...entreprise, updateOffer);
router.delete('/offers/:id', ...entreprise, archiveOffer);

// ==========================================
// ENTREPRISES (annuaire public)
// ==========================================

router.get('/companies', listCompanies);
router.get('/companies/:id', optionalAuth, getCompany);

// Seuls les étudiants peuvent publier des avis
router.post('/companies/:id/reviews', ...etudiant, addReview);

// Tout utilisateur connecté peut signaler un avis publié
router.post('/reviews/:id/signaler', authenticate, reportReview);

// ==========================================
// COMMUN : NOTIFICATIONS, CONTACT
// ==========================================

router.get('/notifications', authenticate, listNotifications);
router.post('/notifications/tout-lu', authenticate, markAllRead);
router.patch('/notifications/:id/lu', authenticate, markRead);

router.post('/contact', sendMessage);

// ==========================================
// ESPACE ÉTUDIANT
// ==========================================

router.get('/applications', ...etudiant, listApplications);
router.post('/applications', ...etudiant, createApplication);
router.patch('/applications/:id', ...etudiant, updateApplication);
router.delete('/applications/:id', ...etudiant, deleteApplication);

router.get('/profile', ...etudiant, getProfile);
router.put('/profile', ...etudiant, updateProfile);

router.get('/me/avis-a-deposer', ...etudiant, reviewableCompanies);
router.get('/me/recommandations', ...etudiant, recommendations);

router.get('/alerts', ...etudiant, listAlerts);
router.post('/alerts', ...etudiant, createAlert);
router.patch('/alerts/:id', ...etudiant, toggleAlert);
router.delete('/alerts/:id', ...etudiant, deleteAlert);

router.get('/favorites', ...etudiant, listFavorites);
router.put('/favorites/:offerId', ...etudiant, addFavorite);
router.delete('/favorites/:offerId', ...etudiant, removeFavorite);

// Documents (CV) : propriétaire, entreprise destinataire ou administration
router.get('/documents/:id', authenticate, downloadDocument);

// ==========================================
// ESPACE ENTREPRISE
// ==========================================

router.get('/company', ...entreprise, getMyCompany);
router.put('/company', ...entreprise, updateMyCompany);
router.get('/company/offers', ...entreprise, listMyOffers);
router.get('/company/applications', ...entreprise, listApplicants);
router.patch('/company/applications/:id', ...entreprise, updateApplicantStatus);

// ==========================================
// ESPACE ÉCOLE / ADMINISTRATION
// ==========================================

router.get('/reviews', ...admin, listReviews);
router.get('/reviews/compteurs', ...admin, reviewCounts);
router.patch('/reviews/:id', ...admin, moderateReview);

router.get('/admin/stats', ...admin, getStats);
router.get('/admin/offers', ...plateforme, listOffersForModeration);
router.patch('/admin/offers/:id', ...plateforme, moderateOffer);
router.get('/admin/companies', ...plateforme, listAllCompanies);
router.patch('/admin/companies/:id', ...plateforme, validateCompany);
router.get('/admin/users', ...admin, listUsers);
router.patch('/admin/users/:id', ...admin, setUserActive);
router.get('/admin/messages', ...plateforme, listMessages);
router.patch('/admin/messages/:id', ...plateforme, setMessageHandled);

export default router;
