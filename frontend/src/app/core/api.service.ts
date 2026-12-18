import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  AdminCompany,
  AdminStats,
  AdminUser,
  AlertCriteria,
  Applicant,
  ApplicationView,
  AppNotification,
  CompanyDecision,
  CompanyDetail,
  CompanySummary,
  ContactMessage,
  ManagedOffer,
  ModeratedReview,
  MyCompany,
  Offer,
  OfferFilters,
  OfferPayload,
  OfferStatut,
  PageResult,
  ProfilePayload,
  Recommendation,
  ReviewableCompany,
  ReviewCounts,
  ReviewFilter,
  ReviewPayload,
  SearchAlert,
  Statut,
  StudentProfile,
  School,
} from './models';

/** Accès à l'API REST Sillage (/api, relayée vers Express par proxy.conf.json). */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly base = '/api';

  // ------------------------------------------------------------ public
  offers(filters: OfferFilters = {}): Observable<PageResult<Offer>> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== null && value !== '' && value !== false && value !== 0) {
        params = params.set(key, String(value));
      }
    }
    return this.http.get<PageResult<Offer>>(`${this.base}/offers`, { params });
  }

  offer(id: number): Observable<ManagedOffer> {
    return this.http.get<ManagedOffer>(`${this.base}/offers/${id}`);
  }

  companies(): Observable<CompanySummary[]> {
    return this.http.get<CompanySummary[]>(`${this.base}/companies`);
  }

  company(id: number): Observable<CompanyDetail> {
    return this.http.get<CompanyDetail>(`${this.base}/companies/${id}`);
  }

  schools(): Observable<School[]> {
    return this.http.get<School[]>(`${this.base}/schools`);
  }

  school(id: number): Observable<School> {
    return this.http.get<School>(`${this.base}/schools/${id}`);
  }

  sendContact(payload: { nom: string; email: string; sujet: string; message: string }): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.base}/contact`, payload);
  }

  reportReview(reviewId: number, motif: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.base}/reviews/${reviewId}/signaler`, { motif });
  }

  // ------------------------------------------------------------ notifications
  notifications(): Observable<{ nonLues: number; items: AppNotification[] }> {
    return this.http.get<{ nonLues: number; items: AppNotification[] }>(`${this.base}/notifications`);
  }

  markNotificationRead(id: number): Observable<void> {
    return this.http.patch<void>(`${this.base}/notifications/${id}/lu`, {});
  }

  markAllNotificationsRead(): Observable<void> {
    return this.http.post<void>(`${this.base}/notifications/tout-lu`, {});
  }

  // ------------------------------------------------------------ étudiant
  addReview(companyId: number, payload: ReviewPayload): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.base}/companies/${companyId}/reviews`, payload);
  }

  applications(): Observable<ApplicationView[]> {
    return this.http.get<ApplicationView[]>(`${this.base}/applications`);
  }

  apply(offerId: number, statut: 'envoyee' | 'a_postuler'): Observable<ApplicationView> {
    return this.http.post<ApplicationView>(`${this.base}/applications`, { offerId, statut });
  }

  moveApplication(id: number, statut: Statut): Observable<ApplicationView> {
    return this.http.patch<ApplicationView>(`${this.base}/applications/${id}`, { statut });
  }

  deleteApplication(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/applications/${id}`);
  }

  profile(): Observable<StudentProfile> {
    return this.http.get<StudentProfile>(`${this.base}/profile`);
  }

  saveProfile(payload: ProfilePayload): Observable<StudentProfile> {
    return this.http.put<StudentProfile>(`${this.base}/profile`, payload);
  }

  favorites(): Observable<number[]> {
    return this.http.get<number[]>(`${this.base}/favorites`);
  }

  addFavorite(offerId: number): Observable<void> {
    return this.http.put<void>(`${this.base}/favorites/${offerId}`, {});
  }

  removeFavorite(offerId: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/favorites/${offerId}`);
  }

  alerts(): Observable<SearchAlert[]> {
    return this.http.get<SearchAlert[]>(`${this.base}/alerts`);
  }

  createAlert(nom: string, criteres: AlertCriteria): Observable<SearchAlert> {
    return this.http.post<SearchAlert>(`${this.base}/alerts`, { nom, criteres });
  }

  toggleAlert(id: number, active: boolean): Observable<SearchAlert> {
    return this.http.patch<SearchAlert>(`${this.base}/alerts/${id}`, { active });
  }

  deleteAlert(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/alerts/${id}`);
  }

  recommendations(): Observable<{ profilComplet: boolean; items: Recommendation[] }> {
    return this.http.get<{ profilComplet: boolean; items: Recommendation[] }>(`${this.base}/me/recommandations`);
  }

  reviewableCompanies(): Observable<ReviewableCompany[]> {
    return this.http.get<ReviewableCompany[]>(`${this.base}/me/avis-a-deposer`);
  }

  /** Document protégé (CV) : téléchargé avec le jeton, puis ouvert en local. */
  document(id: number): Observable<Blob> {
    return this.http.get(`${this.base}/documents/${id}`, { responseType: 'blob' });
  }

  // ------------------------------------------------------------ entreprise
  myCompany(): Observable<MyCompany> {
    return this.http.get<MyCompany>(`${this.base}/company`);
  }

  updateMyCompany(payload: Partial<MyCompany>): Observable<MyCompany> {
    return this.http.put<MyCompany>(`${this.base}/company`, payload);
  }

  myOffers(): Observable<ManagedOffer[]> {
    return this.http.get<ManagedOffer[]>(`${this.base}/company/offers`);
  }

  createOffer(payload: OfferPayload): Observable<ManagedOffer> {
    return this.http.post<ManagedOffer>(`${this.base}/offers`, payload);
  }

  updateOffer(id: number, payload: OfferPayload): Observable<ManagedOffer> {
    return this.http.put<ManagedOffer>(`${this.base}/offers/${id}`, payload);
  }

  archiveOffer(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/offers/${id}`);
  }

  applicants(filters: { offerId?: number; statut?: Statut } = {}): Observable<Applicant[]> {
    let params = new HttpParams();
    if (filters.offerId) params = params.set('offerId', filters.offerId);
    if (filters.statut) params = params.set('statut', filters.statut);
    return this.http.get<Applicant[]>(`${this.base}/company/applications`, { params });
  }

  decide(applicationId: number, statut: CompanyDecision): Observable<Applicant> {
    return this.http.patch<Applicant>(`${this.base}/company/applications/${applicationId}`, { statut });
  }

  // ------------------------------------------------------------ école / admin
  stats(): Observable<AdminStats> {
    return this.http.get<AdminStats>(`${this.base}/admin/stats`);
  }

  offersToModerate(statut: OfferStatut = 'publiee'): Observable<ManagedOffer[]> {
    return this.http.get<ManagedOffer[]>(`${this.base}/admin/offers`, { params: { statut } });
  }

  moderateOffer(id: number, statut: 'publiee' | 'rejetee', motif = ''): Observable<ManagedOffer> {
    return this.http.patch<ManagedOffer>(`${this.base}/admin/offers/${id}`, { statut, motif });
  }

  reviews(statut: ReviewFilter): Observable<ModeratedReview[]> {
    return this.http.get<ModeratedReview[]>(`${this.base}/reviews`, { params: { statut } });
  }

  reviewCounts(): Observable<ReviewCounts> {
    return this.http.get<ReviewCounts>(`${this.base}/reviews/compteurs`);
  }

  moderateReview(id: number, statut: 'publie' | 'rejete'): Observable<ModeratedReview> {
    return this.http.patch<ModeratedReview>(`${this.base}/reviews/${id}`, { statut });
  }

  users(role?: AdminUser['role']): Observable<AdminUser[]> {
    return this.http.get<AdminUser[]>(`${this.base}/admin/users`, { params: role ? { role } : {} });
  }

  setUserActive(id: number, actif: boolean): Observable<AdminUser> {
    return this.http.patch<AdminUser>(`${this.base}/admin/users/${id}`, { actif });
  }

  allCompanies(): Observable<AdminCompany[]> {
    return this.http.get<AdminCompany[]>(`${this.base}/admin/companies`);
  }

  validateCompany(id: number, valide: boolean): Observable<AdminCompany> {
    return this.http.patch<AdminCompany>(`${this.base}/admin/companies/${id}`, { valide });
  }

  messages(): Observable<ContactMessage[]> {
    return this.http.get<ContactMessage[]>(`${this.base}/admin/messages`);
  }

  setMessageHandled(id: number, traite: boolean): Observable<ContactMessage> {
    return this.http.patch<ContactMessage>(`${this.base}/admin/messages/${id}`, { traite });
  }
}
