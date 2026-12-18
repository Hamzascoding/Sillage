import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { Niveau, ProfilePayload, StudentProfile } from '../../core/models';
import { openBlob, readAsDataUrl } from '../../shared/files';
import { SpaceLayoutComponent } from '../../shared/space-layout.component';

import { TPipe } from '../../shared/t.pipe';
/** Champs du formulaire (compétences et langues saisies en texte libre). */
interface ProfileForm {
  nom: string;
  email: string;
  telephone: string;
  ecole: string;
  formation: string;
  specialite: string;
  niveau: Niveau | '';
  anneeUniversitaire: string;
  ville: string;
  description: string;
  competences: string;
  langues: string;
}

const MAX_PHOTO = 2 * 1024 * 1024;
const MAX_CV = 5 * 1024 * 1024;

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [TPipe, FormsModule, SpaceLayoutComponent],
  templateUrl: './profile.component.html',
})
export class ProfileComponent {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);

  readonly niveaux: Niveau[] = ['1re année', '2e année', 'PFE'];
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly message = signal('');
  readonly error = signal('');
  readonly photo = signal('');
  readonly cv = signal<StudentProfile['cv']>(null);

  profile: ProfileForm = this.toForm(null);

  constructor() {
    this.api.profile().subscribe({
      next: (p) => this.apply(p),
      error: () => {
        this.error.set('Impossible de charger votre profil.');
        this.loading.set(false);
      },
    });
  }

  saveProfile(extra: Partial<ProfilePayload> = {}): void {
    if (this.profile.nom.trim().length < 2) {
      this.error.set('Indiquez votre nom (2 caractères minimum).');
      return;
    }
    const payload: ProfilePayload = {
      ...this.profile,
      competences: splitList(this.profile.competences),
      langues: splitList(this.profile.langues),
      ...extra,
    };

    this.saving.set(true);
    this.message.set('');
    this.error.set('');
    this.api.saveProfile(payload).subscribe({
      next: (p) => {
        this.apply(p);
        this.auth.setProfilePicture(p.photoDataUrl || null);
        this.auth.setDisplayName(p.nom);
        this.message.set('Votre profil a été enregistré.');
        this.saving.set(false);
      },
      error: (err) => {
        this.error.set(err.error?.message ?? 'Enregistrement impossible.');
        this.saving.set(false);
      },
    });
  }

  async onPhotoSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > MAX_PHOTO) {
      this.error.set('La photo doit être une image JPG, PNG ou WebP de 2 Mo maximum.');
      return;
    }
    this.saveProfile({ photoDataUrl: await readAsDataUrl(file) });
  }

  removePhoto(): void {
    this.saveProfile({ photoDataUrl: '' });
  }

  async onCvSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.type !== 'application/pdf' || file.size > MAX_CV) {
      this.error.set('Le CV doit être un fichier PDF de 5 Mo maximum.');
      return;
    }
    this.saveProfile({ cvDataUrl: await readAsDataUrl(file), cvName: file.name });
  }

  removeCv(): void {
    this.saveProfile({ cvDataUrl: '' });
  }

  openCv(): void {
    const cv = this.cv();
    if (!cv) return;
    this.api.document(cv.id).subscribe({
      next: (blob) => openBlob(blob),
      error: () => this.error.set('Impossible d’ouvrir le CV.'),
    });
  }

  private apply(p: StudentProfile): void {
    this.profile = this.toForm(p);
    this.photo.set(p.photoDataUrl);
    this.cv.set(p.cv);
    this.loading.set(false);
  }

  private toForm(p: StudentProfile | null): ProfileForm {
    const user = this.auth.user();
    return {
      nom: p?.nom ?? user?.nom ?? '',
      email: p?.email ?? user?.email ?? '',
      telephone: p?.telephone ?? '',
      ecole: p?.ecole ?? '',
      formation: p?.formation ?? '',
      specialite: p?.specialite ?? '',
      niveau: p?.niveau ?? '',
      anneeUniversitaire: p?.anneeUniversitaire ?? '',
      ville: p?.ville ?? '',
      description: p?.description ?? '',
      competences: (p?.competences ?? []).join(', '),
      langues: (p?.langues ?? []).join(', '),
    };
  }
}

function splitList(value: string): string[] {
  return value.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean);
}
