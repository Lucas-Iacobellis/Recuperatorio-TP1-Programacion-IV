import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { StoreService } from '../../core/services/store.service';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="hero">
      <div>
        <div class="kicker">Tu cine, tu experiencia</div>
        <h1>La magia empieza antes de la función.</h1>
        <p>Elegí tu película, tu butaca y tu candy. Nosotros nos encargamos del resto: entrada con QR, puntos y recordatorios.</p>
        <div class="hero-actions">
          <a routerLink="/showtimes" class="gold-btn">Ver funciones</a>
          <a routerLink="/movies" class="ghost-btn">Explorar cartelera</a>
        </div>
        <div class="row" style="margin-top:1.4rem">
          <span class="chip gold">2D · 3D · 4D · 5D</span>
          <span class="chip">Castellano / Subtitulada</span>
        </div>
      </div>
      <div class="hero-art">
        <div class="big">🎬</div>
        <p class="center muted small" style="margin-top:1rem">Entradas digitales con QR · Butacas VIP y accesibles · Lista de espera</p>
      </div>
    </section>

    <section class="page">
      <div class="page-head"><div><div class="kicker">Lo más pedido</div><h2>Top 3 de la cartelera</h2></div>
        <a routerLink="/movies" class="link-btn">Ver todas →</a></div>
      <div class="grid g3">
        @for (m of top(); track m.id) {
          <a class="movie-card" [routerLink]="['/movies', m.id]">
            <img class="poster" [src]="m.image_url" [alt]="m.title" />
            <div class="info"><h3>{{ m.title }}</h3>
              <div class="row" style="justify-content:space-between">
                <span class="rating">★ {{ avg(m.id) || '—' }}</span>
                <span class="chip">{{ m.genres[0] }}</span>
              </div>
            </div>
          </a>
        }
      </div>

      <div class="page-head" style="margin-top:2rem"><div><div class="kicker">Hoy y próximamente</div><h2>Próximas funciones</h2></div>
        <a routerLink="/showtimes" class="link-btn">Ver horarios →</a></div>
      <div class="grid g3">
        @for (f of upcoming(); track f.id) {
          <a class="card" [routerLink]="['/showtimes', f.id, 'seats']">
            <div class="card-title"><strong>{{ title(f.movie_id) }}</strong><span class="chip gold">{{ f.room }}</span></div>
            <p class="muted small" style="margin:0">{{ date(f.start_time) }} · {{ f.format }} · {{ f.language }}</p>
            <p class="rating" style="margin:.5rem 0 0">Desde &#36;{{ store.priceFor(f) }}</p>
          </a>
        } @empty { <p class="empty">No hay funciones programadas.</p> }
      </div>

      @if (combos().length) {
        <div class="card" style="margin-top:2rem; border-color:var(--gold)">
          <div class="card-title"><h2>🔥 Combos destacados</h2><a routerLink="/candy" class="link-btn">Ir al candy →</a></div>
          @for (c of combos(); track c.id) {
            <div class="row"><strong>{{ c.name }}</strong><span class="muted">{{ c.description }}</span><span class="chip gold">&#36;{{ c.price }}</span></div>
          }
        </div>
      }
    </section>
  `,
})
export class HomeComponent {
  readonly store = inject(StoreService);
  readonly top = computed(() => [...this.store.movies()].sort((a, b) => b.total_sales - a.total_sales).slice(0, 3));
  readonly upcoming = computed(() => this.store.functions().filter((f) => f.status === 'scheduled' && new Date(f.start_time).getTime() > Date.now()).slice(0, 6));
  readonly combos = computed(() => this.store.state().combos.filter((c) => c.active));
  avg(id: string): number { return Math.round(this.store.avgRating(id) * 10) / 10; }
  title(id: string): string { return this.store.movie(id)?.title ?? 'Película'; }
  date(iso: string): string { return new Date(iso).toLocaleString('es-AR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); }
}
