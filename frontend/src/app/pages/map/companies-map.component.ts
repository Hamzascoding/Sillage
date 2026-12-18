import { AfterViewInit, Component, ElementRef, OnDestroy, ViewChild, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import * as L from 'leaflet';
import { ApiService } from '../../core/api.service';
import { CompanySummary } from '../../core/models';
import { StarsComponent } from '../../shared/stars.component';

import { TPipe } from '../../shared/t.pipe';
import { I18nService } from '../../core/i18n.service';
/** Coordonnées des principales villes de Tunisie (centre-ville). */
const CITIES: Record<string, [number, number]> = {
  tunis: [36.8065, 10.1815],
  ariana: [36.8625, 10.1956],
  'ben arous': [36.7531, 10.2189],
  manouba: [36.8101, 10.0956],
  'la marsa': [36.8782, 10.3247],
  'el ghazela': [36.8936, 10.1869],
  sfax: [34.7406, 10.7603],
  sousse: [35.8256, 10.6084],
  monastir: [35.7643, 10.8113],
  nabeul: [36.4561, 10.7376],
  hammamet: [36.4000, 10.6167],
  bizerte: [37.2744, 9.8739],
  gabes: [33.8815, 10.0982],
  gabès: [33.8815, 10.0982],
  kairouan: [35.6781, 10.0963],
  gafsa: [34.425, 8.7842],
  medenine: [33.3549, 10.5055],
  médenine: [33.3549, 10.5055],
  djerba: [33.8076, 10.8451],
  beja: [36.7256, 9.1817],
  béja: [36.7256, 9.1817],
  jendouba: [36.5011, 8.7802],
  mahdia: [35.5047, 11.0622],
  zaghouan: [36.4029, 10.1429],
  tozeur: [33.9197, 8.1335],
};

interface Pin {
  company: CompanySummary;
  lat: number;
  lng: number;
}

/** Carte des entreprises partenaires (OpenStreetMap + Leaflet). */
@Component({
  selector: 'app-companies-map',
  standalone: true,
  imports: [TPipe, RouterLink, StarsComponent],
  template: `
    <h1 class="text-2xl font-bold">{{ 'Carte des entreprises' | t }}</h1>
    <p class="mt-1 text-muted">{{ 'Trouvez un stage près de chez vous. Cliquez sur un point pour voir l’entreprise.' | t }}</p>

    <div class="mt-6 grid gap-6 lg:grid-cols-[1fr_20rem]">
      <div class="card overflow-hidden p-0">
        <div #mapEl class="h-[28rem] w-full lg:h-[34rem]" role="region" [attr.aria-label]="'Carte des entreprises' | t"></div>
      </div>

      <aside class="space-y-3">
        <section class="card p-4">
          <h2 class="mb-2 font-semibold">{{ 'Par ville' | t }}</h2>
          <ul class="space-y-1 text-sm">
            @for (c of cities(); track c.ville) {
              <li>
                <button type="button" class="flex w-full justify-between rounded-champ px-2 py-1 text-left hover:bg-surface" (click)="focusCity(c.ville)">
                  <span>{{ c.ville }}</span>
                  <span class="text-muted">{{ (c.nb > 1 ? '{n} entreprises' : '{n} entreprise') | t: { n: c.nb } }} · {{ (c.offres > 1 ? '{n} offres' : '{n} offre') | t: { n: c.offres } }}</span>
                </button>
              </li>
            }
          </ul>
        </section>

        @if (selected(); as s) {
          <section class="card p-4" aria-live="polite">
            <h2 class="font-semibold"><a [routerLink]="['/entreprises', s.id]" class="hover:text-sillage">{{ s.nom }}</a></h2>
            <p class="text-sm text-muted">{{ s.secteur | t }} · {{ s.ville }}</p>
            <div class="mt-2 flex items-center gap-2 text-sm">
              @if (s.note !== null) {
                <app-stars [value]="s.note" /> <span class="font-semibold">{{ s.note }}</span> <span class="text-muted">({{ s.nbAvis }} {{ 'avis)' | t }}</span>
              } @else { <span class="text-muted">{{ 'Pas encore d’avis' | t }}</span> }
            </div>
            <div class="mt-3 flex gap-2">
              <a [routerLink]="['/entreprises', s.id]" class="btn-primary px-3 py-1 text-sm">{{ 'Fiche' | t }}</a>
              <a routerLink="/offres" [queryParams]="{ q: s.nom }" class="btn-secondary px-3 py-1 text-sm">{{ s.nbOffres ?? 0 }} {{ 'offre(s)' | t }}</a>
            </div>
          </section>
        }

        @if (unplaced().length) {
          <p class="text-xs text-muted">{{ 'Sans ville reconnue :' | t }} {{ unplacedNames() }}.</p>
        }
      </aside>
    </div>
  `,
})
export class CompaniesMapComponent implements AfterViewInit, OnDestroy {
  private readonly i18n = inject(I18nService);
  @ViewChild('mapEl', { static: true }) mapEl!: ElementRef<HTMLDivElement>;

  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  private map: L.Map | null = null;
  private readonly markers = new Map<number, L.CircleMarker>();

  readonly pins = signal<Pin[]>([]);
  readonly unplaced = signal<CompanySummary[]>([]);
  readonly selected = signal<CompanySummary | null>(null);

  readonly cities = computed(() => {
    const groups = new Map<string, { ville: string; nb: number; offres: number }>();
    for (const p of this.pins()) {
      const ville = p.company.ville;
      const g = groups.get(ville) ?? { ville, nb: 0, offres: 0 };
      g.nb += 1;
      g.offres += p.company.nbOffres ?? 0;
      groups.set(ville, g);
    }
    return [...groups.values()].sort((a, b) => b.nb - a.nb);
  });

  readonly unplacedNames = computed(() => this.unplaced().map((c) => c.nom).join(', '));

  ngAfterViewInit(): void {
    this.map = L.map(this.mapEl.nativeElement, { scrollWheelZoom: false }).setView([35.8, 10.0], 7);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '&copy; contributeurs <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(this.map);

    this.api.companies().subscribe((list) => {
      const pins: Pin[] = [];
      const unplaced: CompanySummary[] = [];
      const perCity = new Map<string, number>();
      for (const company of list) {
        const key = (company.ville ?? '').trim().toLowerCase();
        const base = CITIES[key];
        if (!base) {
          unplaced.push(company);
          continue;
        }
        // Plusieurs entreprises dans la même ville : léger décalage en cercle.
        const i = perCity.get(key) ?? 0;
        perCity.set(key, i + 1);
        const angle = i * 2.4;
        const radius = i === 0 ? 0 : 0.012 + 0.004 * i;
        pins.push({ company, lat: base[0] + radius * Math.sin(angle), lng: base[1] + radius * Math.cos(angle) });
      }
      this.pins.set(pins);
      this.unplaced.set(unplaced);
      this.drawMarkers();

      const wanted = Number(this.route.snapshot.queryParamMap.get('entreprise'));
      const target = pins.find((p) => p.company.id === wanted);
      if (target) this.select(target, true);
    });
  }

  ngOnDestroy(): void {
    this.map?.remove();
  }

  focusCity(ville: string): void {
    const coords = CITIES[ville.trim().toLowerCase()];
    if (coords) this.map?.setView(coords, 12);
  }

  private drawMarkers(): void {
    if (!this.map) return;
    for (const pin of this.pins()) {
      const marker = L.circleMarker([pin.lat, pin.lng], {
        radius: 9,
        color: '#1B35B0',
        weight: 2,
        fillColor: '#2443D6',
        fillOpacity: 0.85,
      })
        .addTo(this.map)
        .bindTooltip(this.i18n.t('{nom} ({n} offre(s))', { nom: pin.company.nom, n: pin.company.nbOffres ?? 0 }));
      marker.on('click', () => this.select(pin, false));
      this.markers.set(pin.company.id, marker);
    }
  }

  private select(pin: Pin, zoom: boolean): void {
    this.selected.set(pin.company);
    for (const [id, m] of this.markers) {
      const active = id === pin.company.id;
      m.setStyle(active ? { fillColor: '#FF7A3D', color: '#C2410C' } : { fillColor: '#2443D6', color: '#1B35B0' });
      m.setRadius(active ? 12 : 9);
    }
    if (zoom) this.map?.setView([pin.lat, pin.lng], 12);
    this.router.navigate([], { queryParams: { entreprise: pin.company.id }, replaceUrl: true });
  }
}
