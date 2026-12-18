import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { AdminCompany, AdminUser, ContactMessage } from '../../core/models';
import { FrDatePipe } from '../../shared/fr-date.pipe';
import { SpaceLayoutComponent } from '../../shared/space-layout.component';

import { TPipe } from '../../shared/t.pipe';
import { I18nService } from '../../core/i18n.service';
type Tab = 'utilisateurs' | 'entreprises' | 'messages';

const ROLE_LABELS: Record<AdminUser['role'], string> = {
  etudiant: 'Étudiant',
  entreprise: 'Entreprise',
  admin: 'Administration',
};

/** École : ses étudiants. Plateforme : tous les comptes, les entreprises et les messages. */
@Component({
  selector: 'app-users',
  standalone: true,
  imports: [TPipe, FormsModule, RouterLink, SpaceLayoutComponent, FrDatePipe],
  template: `
    <app-space-layout [titre]="platform() ? 'Comptes et entreprises' : 'Mes étudiants'"
                      [sousTitre]="platform() ? 'Tous les comptes, les entreprises et les messages reçus.' : 'Étudiants inscrits avec l’adresse e-mail de votre école.'">
      @if (platform()) {
      <div class="mb-4 flex gap-2 overflow-x-auto border-b border-bordure" role="tablist">
        @for (t of tabs; track t.value) {
          <button type="button" role="tab" class="flex shrink-0 items-center gap-2 px-3 py-2 text-sm font-semibold" [attr.aria-selected]="tab() === t.value"
                  [class.border-b-2]="tab() === t.value" [class.border-sillage]="tab() === t.value" [class.text-sillage]="tab() === t.value"
                  (click)="select(t.value)">
            {{ t.label | t }}
            @if (t.value === 'entreprises' && pendingCompanies() > 0) { <span class="chip bg-ambre/20">{{ pendingCompanies() }}</span> }
            @if (t.value === 'messages' && openMessages() > 0) { <span class="chip bg-ambre/20">{{ openMessages() }}</span> }
          </button>
        }
      </div>
      }

      @if (message()) { <p class="mb-3 rounded-champ bg-sillage/10 p-3 text-sm text-sillage" role="status">{{ message() | t }}</p> }

      @switch (tab()) {
        @case ('utilisateurs') {
          <div class="mb-3 flex flex-col gap-2 sm:flex-row">
            <label class="flex-1"><span class="sr-only">{{ 'Rechercher' | t }}</span>
              <input class="field" [(ngModel)]="query" [placeholder]="'Rechercher un nom ou un e-mail' | t" /></label>
            @if (platform()) {
            <label><span class="sr-only">{{ 'Rôle' | t }}</span>
              <select class="field" [(ngModel)]="roleFilter">
                <option value="">{{ 'Tous les rôles' | t }}</option>
                <option value="etudiant">{{ 'Étudiants' | t }}</option>
                <option value="entreprise">{{ 'Entreprises' | t }}</option>
                <option value="admin">{{ 'Administration' | t }}</option>
              </select></label>
            }
          </div>
          <div class="card overflow-x-auto">
            <table class="w-full min-w-[640px] text-left text-sm">
              <thead class="bg-surface text-xs uppercase text-muted">
                <tr><th class="p-3">{{ 'Nom' | t }}</th><th class="p-3">{{ 'Rôle' | t }}</th><th class="p-3">{{ 'Rattachement' | t }}</th><th class="p-3">{{ 'Inscrit le' | t }}</th><th class="p-3">{{ 'État' | t }}</th><th class="p-3"></th></tr>
              </thead>
              <tbody class="divide-y divide-bordure">
                @for (u of filteredUsers(); track u.id) {
                  <tr [class.opacity-60]="!u.actif">
                    <td class="p-3"><p class="font-semibold">{{ u.nom }}</p><p class="text-xs text-muted">{{ u.email }}</p></td>
                    <td class="p-3">{{ roleLabel(u.role) | t }}</td>
                    <td class="p-3 text-muted">{{ u.entreprise ?? u.ecole ?? '—' }}</td>
                    <td class="p-3 text-muted">{{ u.creeLe | frDate }}</td>
                    <td class="p-3"><span class="chip {{ u.actif ? 'bg-valide/15 text-valide-profond' : '' }}">{{ (u.actif ? 'Actif' : 'Désactivé') | t }}</span></td>
                    <td class="p-3 text-right">
                      @if (u.id !== currentUserId()) {
                        <button type="button" class="btn-secondary px-3 py-1 text-xs" (click)="toggleUser(u)">{{ (u.actif ? 'Désactiver' : 'Réactiver') | t }}</button>
                      }
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="6" class="p-6 text-center text-muted">{{ 'Aucun compte.' | t }}</td></tr>
                }
              </tbody>
            </table>
          </div>
        }
        @case ('entreprises') {
          <div class="space-y-3">
            @for (c of companies(); track c.id) {
              <article class="card flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <a [routerLink]="['/entreprises', c.id]" class="font-semibold hover:text-sillage">{{ c.nom }}</a>
                  <p class="text-sm text-muted">{{ (c.secteur ?? 'Secteur non renseigné') | t }} · {{ (c.ville ?? 'Ville non renseignée') | t }} · {{ c.nbOffres }} {{ 'offre(s) · inscrite le' | t }} {{ c.creeLe | frDate }}</p>
                </div>
                <div class="flex items-center gap-2">
                  <span class="chip {{ c.valide ? 'bg-valide/15 text-valide-profond' : 'bg-ambre/20' }}">{{ (c.valide ? 'Visible' : 'Suspendue') | t }}</span>
                  <button type="button" [class]="c.valide ? 'btn-secondary px-3 py-1 text-xs' : 'btn-primary px-3 py-1 text-xs'" (click)="toggleCompany(c)">
                    {{ (c.valide ? 'Suspendre' : 'Réactiver') | t }}
                  </button>
                </div>
              </article>
            } @empty {
              <p class="card p-6 text-center text-muted">{{ 'Aucune entreprise.' | t }}</p>
            }
          </div>
        }
        @case ('messages') {
          <div class="space-y-3">
            @for (m of messages(); track m.id) {
              <article class="card p-4" [class.opacity-60]="m.traite">
                <div class="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p class="font-semibold">{{ m.sujet }}</p>
                    <p class="text-sm text-muted">{{ m.nom }} · <a class="hover:text-sillage" [href]="'mailto:' + m.email">{{ m.email }}</a> · {{ m.creeLe | frDate }}</p>
                  </div>
                  <button type="button" class="btn-secondary px-3 py-1 text-xs" (click)="toggleMessage(m)">{{ (m.traite ? 'Rouvrir' : 'Marquer traité') | t }}</button>
                </div>
                <p class="mt-2 whitespace-pre-line text-sm">{{ m.message }}</p>
              </article>
            } @empty {
              <p class="card p-6 text-center text-muted">{{ 'Aucun message.' | t }}</p>
            }
          </div>
        }
      }
    </app-space-layout>
  `,
})
export class UsersComponent {
  private readonly i18n = inject(I18nService);
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);

  readonly tabs: { value: Tab; label: string }[] = [
    { value: 'utilisateurs', label: 'Comptes' },
    { value: 'entreprises', label: 'Entreprises' },
    { value: 'messages', label: 'Messages' },
  ];
  readonly tab = signal<Tab>('utilisateurs');
  readonly users = signal<AdminUser[]>([]);
  readonly companies = signal<AdminCompany[]>([]);
  readonly messages = signal<ContactMessage[]>([]);
  readonly message = signal('');
  readonly currentUserId = computed(() => this.auth.user()?.id ?? null);
  readonly platform = this.auth.isPlatformAdmin;
  readonly pendingCompanies = computed(() => this.companies().filter((c) => !c.valide).length);
  readonly openMessages = computed(() => this.messages().filter((m) => !m.traite).length);

  private readonly querySig = signal('');
  private readonly roleSig = signal<'' | AdminUser['role']>('');
  get query(): string { return this.querySig(); }
  set query(v: string) { this.querySig.set(v); }
  get roleFilter(): '' | AdminUser['role'] { return this.roleSig(); }
  set roleFilter(v: '' | AdminUser['role']) { this.roleSig.set(v); }

  readonly filteredUsers = computed(() => {
    const q = this.querySig().trim().toLowerCase();
    const role = this.roleSig();
    return this.users().filter(
      (u) => (!role || u.role === role) && (!q || u.nom.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)),
    );
  });

  constructor() {
    const initial = inject(ActivatedRoute).snapshot.queryParamMap.get('onglet') as Tab | null;
    if (initial && this.platform() && this.tabs.some((t) => t.value === initial)) this.tab.set(initial);
    this.api.users().subscribe({ next: (u) => this.users.set(u), error: () => this.message.set('Impossible de charger les comptes.') });
    if (this.platform()) {
      this.api.allCompanies().subscribe({ next: (c) => this.companies.set(c), error: () => undefined });
      this.api.messages().subscribe({ next: (m) => this.messages.set(m), error: () => undefined });
    }
  }

  select(tab: Tab): void {
    this.tab.set(tab);
    this.message.set('');
  }

  roleLabel(role: AdminUser['role']): string {
    return ROLE_LABELS[role];
  }

  toggleUser(u: AdminUser): void {
    this.api.setUserActive(u.id, !u.actif).subscribe({
      next: (updated) => {
        this.users.update((list) => list.map((x) => (x.id === u.id ? { ...x, actif: updated.actif } : x)));
        this.message.set(
          this.i18n.t(updated.actif ? '{nom} : compte réactivé.' : '{nom} : compte désactivé.', { nom: u.nom }),
        );
      },
      error: (err) => this.message.set(err.error?.message ?? 'Action impossible.'),
    });
  }

  toggleCompany(c: AdminCompany): void {
    this.api.validateCompany(c.id, !c.valide).subscribe({
      next: (updated) => {
        this.companies.update((list) => list.map((x) => (x.id === c.id ? { ...x, valide: updated.valide } : x)));
        this.message.set(
          this.i18n.t(
            updated.valide
              ? '{nom} : réactivée, visible dans l’annuaire.'
              : '{nom} : suspendue, retirée de l’annuaire.',
            { nom: c.nom },
          ),
        );
      },
      error: (err) => this.message.set(err.error?.message ?? 'Action impossible.'),
    });
  }

  toggleMessage(m: ContactMessage): void {
    this.api.setMessageHandled(m.id, !m.traite).subscribe({
      next: (updated) => this.messages.update((list) => list.map((x) => (x.id === m.id ? { ...x, traite: updated.traite } : x))),
      error: (err) => this.message.set(err.error?.message ?? 'Action impossible.'),
    });
  }
}
