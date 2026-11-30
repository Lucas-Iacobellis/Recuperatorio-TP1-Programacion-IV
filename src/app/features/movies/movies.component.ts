import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { StoreService } from '../../core/services/store.service';
import { AuthService } from '../../core/services/auth.service';
import { Movie } from '../../core/models';

@Component({
  selector: 'app-movie-list', standalone: true, imports: [FormsModule, RouterLink],
  template: `
    <section class="page">
      <div class="page-head"><div><div class="kicker">Cartelera</div><h1>Elegí tu próxima película</h1></div>
        <a routerLink="/showtimes" class="ghost-btn">Ver funciones →</a></div>
      <div class="card flat" style="margin-bottom:1.2rem">
        <div class="row">
          <input [ngModel]="search()" (ngModelChange)="search.set($event)" placeholder="🔎 Buscar por nombre o sinopsis…" style="flex:2; min-width:220px" />
          <select [ngModel]="genre()" (ngModelChange)="genre.set($event)" style="width:200px"><option value="">Todos los géneros</option>
            @for (g of genres(); track g) { <option [value]="g">{{ g }}</option> }</select>
          <select [ngModel]="format()" (ngModelChange)="format.set($event)" style="width:180px"><option value="">Todos los formatos</option>
            <option>2D</option><option>3D</option><option>4D</option><option>5D</option></select>
          <select [ngModel]="language()" (ngModelChange)="language.set($event)" style="width:170px"><option value="">Todos los idiomas</option>
            <option>castellano</option><option>subtitulada</option></select>
          <select [ngModel]="room()" (ngModelChange)="room.set($event)" style="width:170px"><option value="">Todas las salas</option>
            @for (r of rooms(); track r) { <option [value]="r">{{ r }}</option> }</select>
          <button class="ghost-btn" (click)="clear()">Limpiar</button>
        </div>
      </div>
      <p class="muted small">{{ list().length }} película(s) encontradas</p>
      <div class="grid g3">
        @for (m of list(); track m.id) {
          <a class="movie-card" [routerLink]="['/movies', m.id]">
            <img class="poster" [src]="m.image_url" [alt]="m.title" />
            <div class="info"><h3>{{ m.title }}</h3>
              <div class="row" style="justify-content:space-between">
                <span class="rating">★ {{ rating(m.id) }}</span>
                @if (m.age_rating) { <span class="chip red">+{{ m.age_rating }}</span> } @else { <span class="chip green">ATP</span> }
              </div>
              <p class="muted small" style="margin:.35rem 0 0">{{ m.genres.join(' · ') }}</p>
            </div>
          </a>
        } @empty { <p class="empty">No hay películas con esos filtros.</p> }
      </div>
    </section>
  `,
})
export class MovieListComponent {
  readonly store = inject(StoreService);
  search = signal(''); genre = signal(''); format = signal(''); language = signal(''); room = signal('');
  readonly genres = computed(() => [...new Set(this.store.movies().flatMap((m) => m.genres))].sort());
  readonly rooms = computed(() => [...new Set(this.store.functions().map((f) => f.room))].sort());

  readonly list = computed(() => {
    const q = this.search().toLowerCase().trim();
    // Películas que tienen al menos una función con el formato seleccionado
    const fmtMovieIds = this.format() ? new Set(this.store.functions()
      .filter((f) => f.format === this.format()).map((f) => f.movie_id)) : null;
    // Películas que tienen al menos una función con el idioma seleccionado
    const langMovieIds = this.language() ? new Set(this.store.functions()
      .filter((f) => f.language === this.language()).map((f) => f.movie_id)) : null;
    // Películas que tienen al menos una función en la sala seleccionada
    const roomMovieIds = this.room() ? new Set(this.store.functions()
      .filter((f) => f.room === this.room()).map((f) => f.movie_id)) : null;
    return this.store.movies().filter((m) =>
      (!q || m.title.toLowerCase().includes(q) || m.synopsis.toLowerCase().includes(q)) &&
      (!this.genre() || m.genres.includes(this.genre())) &&
      (!fmtMovieIds || fmtMovieIds.has(m.id)) &&
      (!langMovieIds || langMovieIds.has(m.id)) &&
      (!roomMovieIds || roomMovieIds.has(m.id)) &&
      !m.is_upcoming
    );
  });
  rating(id: string): string { const r = this.store.avgRating(id); return r ? r.toFixed(1) : '—'; }
  clear(): void { this.search.set(''); this.genre.set(''); this.format.set(''); this.language.set(''); this.room.set(''); }
}

@Component({
  selector: 'app-movie-detail', standalone: true, imports: [RouterLink, FormsModule],
  template: `
    @if (movie(); as m) {
      <section class="page">
        <a routerLink="/movies" class="link-btn">← Volver a cartelera</a>
        <div class="split" style="margin-top:1rem">
          <div>
            <div class="kicker">{{ m.genres.join(' · ') }}</div>
            <h1>{{ m.title }}</h1>
            <p class="muted">{{ m.synopsis }}</p>
            <div class="row">
              <span class="chip">⏱ {{ m.duration_min }} min</span>
              @if (m.age_rating) { <span class="chip red">+{{ m.age_rating }} · debe ir un adulto</span> } @else { <span class="chip green">Sin restricción</span> }
              <span class="chip gold">★ {{ rating() || 'Sin reseñas' }}</span>
            </div>
            <div class="card" style="margin-top:1.2rem">
              <div class="card-title"><h3>Reseñas (antes de comprar)</h3><span class="rating">Promedio {{ rating() }}</span></div>
              @for (r of reviews(); track r.id) {
                <div style="border-bottom:1px solid var(--line); padding:.45rem 0">
                  <div><span class="rating">{{ stars(r.rating) }}</span> <b class="small">{{ r.user_name }}</b></div>
                  <p class="small muted" style="margin:.2rem 0">{{ r.comment }}</p>
                </div>
              } @empty { <p class="empty">Todavía no hay reseñas. ¡Sé el primero!</p> }
              @if (auth.isAuthenticated()) {
                <div class="row" style="margin-top:.8rem">
                  <select [(ngModel)]="myRating" style="width:110px"><option [ngValue]="1">1 ★</option><option [ngValue]="2">2 ★</option><option [ngValue]="3">3 ★</option><option [ngValue]="4">4 ★</option><option [ngValue]="5">5 ★</option></select>
                  <input [(ngModel)]="comment" placeholder="Comentario corto…" style="flex:1" />
                  <button class="btn small" (click)="review()">Publicar</button>
                </div>
              } @else { <p class="small"><a routerLink="/login" class="link-btn">Ingresá</a> para dejar tu reseña.</p> }
              @if (msg) { <div class="alert ok">{{ msg }}</div> }
            </div>
            <div class="card" style="margin-top:1rem">
              <h3>Funciones disponibles</h3>
              @for (f of funcs(); track f.id) {
                <a class="row" style="justify-content:space-between; padding:.5rem 0; border-bottom:1px solid var(--line)" [routerLink]="['/showtimes', f.id, 'seats']">
                  <span>{{ date(f.start_time) }} · {{ f.room }} · {{ f.format }} · {{ f.language }}</span>
                  <b class="rating">&#36;{{ store.priceFor(f) }}</b>
                </a>
              } @empty { <p class="empty">No hay funciones programadas.</p> }
            </div>
          </div>
          <div><img class="poster" [src]="m.image_url" [alt]="m.title" />
            @if (auth.isAuthenticated()) {
              <button class="ghost-btn" style="width:100%; margin-top:.7rem" (click)="alert()">
                {{ hasAlert() ? '🔔 Alerta activada (click para quitar)' : '🔕 Avisarme cuando esté disponible' }}
              </button>
            }
          </div>
        </div>
      </section>
    } @else { <p class="page empty">Película no encontrada.</p> }
  `,
})
export class MovieDetailComponent {
  readonly store = inject(StoreService);
  readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  readonly id = this.route.snapshot.paramMap.get('id') ?? '';
  readonly movie = computed(() => this.store.movie(this.id));
  readonly funcs = computed(() => this.store.functions().filter((f) => f.movie_id === this.id && f.status === 'scheduled' && new Date(f.start_time).getTime() > Date.now()));
  readonly reviews = computed(() => this.store.reviews(this.id));
  readonly rating = computed(() => { const r = this.store.avgRating(this.id); return r ? r.toFixed(1) : ''; });
  myRating = 5; comment = ''; msg = '';
  review(): void {
    const u = this.auth.user(); if (!u) return;
    this.store.addReview(this.id, u, this.myRating, this.comment.trim() || 'Sin comentario');
    this.comment = ''; this.msg = '¡Gracias por tu reseña!';
  }
  alert(): void {
    const u = this.auth.user(); if (!u) return;
    const added = this.store.toggleUpcomingAlert(this.id, u.id);
    this.msg = added ? 'Te avisaremos cuando las entradas estén a la venta.' : 'Alerta desactivada.';
  }
  hasAlert(): boolean { const u = this.auth.user(); return !!u && this.store.hasAlert(this.id, u.id); }
  stars(n: number): string { return '★'.repeat(n) + '☆'.repeat(5 - n); }
  date(iso: string): string { return new Date(iso).toLocaleString('es-AR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); }
}

@Component({
  selector: 'app-upcoming', standalone: true, imports: [],
  template: `
    <section class="page">
      <div class="kicker">Muy pronto</div><h1>Próximamente</h1>
      <p class="muted">Activate una alerta y te avisamos cuando las entradas estén disponibles.</p>
      <div class="grid g3" style="margin-top:1rem">
        @for (m of list(); track m.id) {
          <div class="movie-card">
            <img class="poster" [src]="m.image_url" [alt]="m.title" />
            <div class="info"><h3>{{ m.title }}</h3>
              <p class="small muted">{{ m.synopsis }}</p>
              @if (m.release_date) { <span class="chip gold">Estreno {{ date(m.release_date) }}</span> }
              @if (auth.isAuthenticated()) {
                <button class="ghost-btn" style="width:100%; margin-top:.6rem" (click)="toggle(m)">
                  {{ alerted(m) ? '🔔 Alertada' : 'Avisarme' }}
                </button>
              }
            </div>
          </div>
        } @empty { <p class="empty">No hay estrenos próximos.</p> }
      </div>
      @if (msg) { <div class="alert ok">{{ msg }}</div> }
    </section>
  `,
})
export class UpcomingComponent {
  readonly store = inject(StoreService); readonly auth = inject(AuthService);
  readonly list = computed(() => this.store.movies().filter((m) => m.is_upcoming));
  msg = '';
  toggle(m: Movie): void {
    const u = this.auth.user(); if (!u) return;
    const added = this.store.toggleUpcomingAlert(m.id, u.id);
    this.msg = added ? `Alerta activada para "${m.title}".` : 'Alerta desactivada.';
  }
  alerted(m: Movie): boolean { const u = this.auth.user(); return !!u && this.store.hasAlert(m.id, u.id); }
  date(d: string): string { return new Date(d).toLocaleDateString('es-AR', { day: 'numeric', month: 'long' }); }
}

@Component({
  selector: 'app-propose', standalone: true, imports: [FormsModule, RouterLink],
  template: `
    <section class="page narrow">
      <a routerLink="/home" class="link-btn">← Inicio</a>
      <div class="kicker">Escuchamos tus ideas</div><h1>Proponer una película</h1>
      <p class="muted">Podés enviar una propuesta a la vez. Si la aceptamos, te avisamos y la sumamos a la cartelera.</p>
      <div class="card" style="margin-top:1rem">
        <label class="field"><span>Título</span><input [(ngModel)]="title" /></label>
        <label class="field"><span>Descripción</span><textarea [(ngModel)]="description" rows="3"></textarea></label>
        <label class="field"><span>¿Por qué querés verla en el cine?</span><textarea [(ngModel)]="reason" rows="3"></textarea></label>
        @if (msg) { <div class="alert {{ ok ? 'ok' : 'err' }}">{{ msg }}</div> }
        <button class="btn" (click)="send()" [disabled]="!title.trim()">Enviar propuesta</button>
      </div>
    </section>
  `,
})
export class ProposeComponent {
  readonly store = inject(StoreService); readonly auth = inject(AuthService);
  title = ''; description = ''; reason = ''; msg = ''; ok = false;
  send(): void {
    const u = this.auth.user(); if (!u) return;
    const r = this.store.addProposal(u, this.title.trim(), this.description.trim(), this.reason.trim());
    this.ok = r.ok; this.msg = r.message;
    if (r.ok) { this.title = ''; this.description = ''; this.reason = ''; }
  }
}

@Component({
  selector: 'app-my-movies', standalone: true, imports: [],
  template: `
    <section class="page">
      <div class="kicker">Tu historia</div><h1>Mis películas</h1>
      <p class="muted">Las películas que ya viste, con su póster, fecha y tu calificación.</p>
      <div class="grid g4" style="margin-top:1rem">
        @for (v of seen(); track v.id) {
          <div class="movie-card">
            <img class="poster" [src]="v.image" [alt]="v.title" />
            <div class="info"><h3>{{ v.title }}</h3>
              <p class="small muted">{{ v.date }}</p>
              <span class="rating">{{ stars(v.rating) }}</span>
            </div>
          </div>
        } @empty { <p class="empty">Todavía no viste ninguna película con entrada validada.</p> }
      </div>
    </section>
  `,
})
export class MyMoviesComponent {
  readonly store = inject(StoreService); readonly auth = inject(AuthService);
  readonly seen = computed(() => {
    const uid = this.auth.user()?.id;
    return this.store.state().purchases
      .filter((p) => p.user_id === uid && p.status === 'completed' && p.entry_validated)
      .map((p) => {
        const fn = this.store.func(p.function_id);
        const m = fn ? this.store.movie(fn.movie_id) : undefined;
        const review = this.store.reviews(fn?.movie_id ?? '').find((r) => r.user_id === uid);
        return {
          id: p.id, title: m?.title ?? 'Película', image: m?.image_url ?? '',
          date: fn ? new Date(fn.start_time).toLocaleDateString('es-AR') : '', rating: review?.rating ?? 0,
        };
      });
  });
  stars(n: number): string { return n ? '★'.repeat(n) + '☆'.repeat(5 - n) : 'Sin calificar'; }
}
