import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { StoreService } from '../../core/services/store.service';
import { AuthService } from '../../core/services/auth.service';
import { CartService } from '../../core/services/cart.service';
import { MovieFunction, Seat } from '../../core/models';

@Component({
  selector: 'app-function-list', standalone: true, imports: [FormsModule, RouterLink],
  template: `
    <section class="page">
      <div class="page-head"><div><div class="kicker">Cartelera de hoy</div><h1>Funciones y horarios</h1></div>
        <a routerLink="/cinema-map" class="ghost-btn">🗺 Mapa del cine</a></div>
      <div class="card flat" style="margin-bottom:1rem">
        <div class="row">
          <input [ngModel]="search()" (ngModelChange)="search.set($event)" placeholder="🔎 Buscar película…" style="flex:1; min-width:180px" />
          <button class="ghost-btn" [class.on]="day()==='today'" (click)="day.set('today')">Hoy</button>
          <button class="ghost-btn" [class.on]="day()==='tomorrow'" (click)="day.set('tomorrow')">Mañana</button>
          <button class="ghost-btn" [class.on]="day()==='week'" (click)="day.set('week')">Esta semana</button>
          <button class="ghost-btn" [class.on]="day()==='all'" (click)="day.set('all')">Todas</button>
        </div>
      </div>
      <div class="grid g2">
        @for (f of list(); track f.id) {
          <div class="card">
            <div class="card-title">
              <div><strong>{{ title(f.movie_id) }}</strong><p class="muted small" style="margin:.15rem 0">{{ date(f.start_time) }} · {{ duration(f.movie_id) }} min</p></div>
              <span class="chip">{{ f.format }}</span>
            </div>
            <div class="row" style="justify-content:space-between">
              <span class="small muted">{{ f.room }} · {{ f.language }}</span>
              <span class="rating">&#36;{{ store.priceFor(f) }}</span>
            </div>
            <div class="row" style="justify-content:space-between; margin-top:.8rem">
              <span class="chip {{ available(f) ? 'green' : 'red' }}">{{ available(f) }} / {{ total(f) }} butacas</span>
              @if (available(f) > 0) {
                <a class="gold-btn small" [routerLink]="['/showtimes', f.id, 'seats']">Elegir butacas</a>
              } @else {
                @if (auth.isAuthenticated()) {
                  <button class="btn small" (click)="waitlist(f)">{{ inWaitlist(f) ? 'En lista de espera' : 'Anotarme en lista de espera' }}</button>
                } @else { <a routerLink="/login" class="ghost-btn small">Ingresá para anotarte</a> }
              }
            </div>
            @if (message && selected === f.id) { <div class="alert ok">{{ message }}</div> }
          </div>
        } @empty { <p class="empty">No hay funciones para ese filtro.</p> }
      </div>
    </section>
  `,
})
export class FunctionListComponent {
  readonly store = inject(StoreService); readonly auth = inject(AuthService);
  search = signal(''); day = signal<'today' | 'tomorrow' | 'week' | 'all'>('week');
  message = ''; selected = '';

  readonly list = computed(() => {
    const q = this.search().toLowerCase().trim();
    const now = new Date(); now.setHours(0, 0, 0, 0);
    const limit = new Date(now); limit.setDate(limit.getDate() + (this.day() === 'today' ? 1 : this.day() === 'tomorrow' ? 2 : 7));
    return this.store.functions().filter((f) => {
      if (f.status !== 'scheduled') return false;
      const start = new Date(f.start_time).getTime();
      if (start < Date.now()) return false;
      if (this.day() !== 'all') {
        if (this.day() === 'today' && start >= limit.getTime()) return false;
        if (this.day() === 'tomorrow' && (start < limit.getTime() || start >= limit.getTime() + 86_400_000)) return false;
        if (this.day() === 'week' && start >= limit.getTime()) return false;
      }
      const m = this.store.movie(f.movie_id);
      return !q || m?.title.toLowerCase().includes(q);
    });
  });
  title(id: string): string { return this.store.movie(id)?.title ?? '—'; }
  duration(id: string): number { return this.store.movie(id)?.duration_min ?? 0; }
  total(f: MovieFunction): number { return this.store.seats(f.id).length; }
  available(f: MovieFunction): number { return this.store.seats(f.id).filter((s) => s.status === 'available').length; }
  date(iso: string): string { return new Date(iso).toLocaleString('es-AR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); }
  inWaitlist(f: MovieFunction): boolean { const u = this.auth.user(); return !!u && this.store.waitlistFor(u.id).some((w) => w.function_id === f.id && w.status !== 'expired'); }
  waitlist(f: MovieFunction): void {
    const u = this.auth.user(); if (!u) return;
    const r = this.store.joinWaitlist(f.id, u);
    this.message = r.message; this.selected = f.id;
  }
}

@Component({
  selector: 'app-seat-map', standalone: true, imports: [RouterLink],
  template: `
    @if (fn(); as f) {
      <section class="page">
        <a [routerLink]="['/showtimes']" class="link-btn">← Volver a funciones</a>
        <div class="page-head" style="margin-top:.8rem">
          <div><div class="kicker">{{ f.room }} · {{ f.format }} · {{ f.language }}</div><h1>{{ title() }}</h1>
            <p class="muted small">{{ date(f.start_time) }} · &#36;{{ store.priceFor(f) }} por entrada</p></div>
          <a routerLink="/cinema-map" class="ghost-btn">Ver sala en el mapa</a>
        </div>
        @if (movie()?.age_rating) { <div class="alert err">Esta película es +{{ movie()?.age_rating }}: DEBE IR UN ADULTO. No se venderá a menores de esa edad.</div> }
        <div class="legend">
          <span><i style="background:var(--panel-2)"></i>Disponible</span>
          <span><i style="background:var(--gold)"></i>Seleccionada</span>
          <span><i style="background:rgba(255,159,28,.5)"></i>VIP (×1,5)</span>
          <span><i style="background:rgba(87,204,153,.5)"></i>Accesible (J/K)</span>
          <span><i style="background:#3b4252"></i>Ocupada</span>
          <span><i style="background:rgba(255,107,107,.5)"></i>En reserva</span>
        </div>
        <div class="split">
          <div class="card">
            <div class="screen">PANTALLA</div>
            <div class="seat-wrap"><div class="seat-grid">
              @for (r of rows(); track r.label) {
                <div class="seat-row"><span class="row-label">{{ r.label }}</span>
                  @for (block of r.blocks; track $index) {
                    @for (s of block; track s.id) {
                      <button class="seat {{ s.type }} {{ seatState(s) }}" [title]="seatLabel(s)" [disabled]="s.status==='occupied' || (s.status==='hold' && s.hold_by !== userId())" (click)="toggle(s)"></button>
                    }
                    @if (!$last) { <span class="block-gap"></span> }
                  }
                </div>
              }
            </div></div>
            <p class="muted small center">Las filas J y K son accesibles. Las filas R, S y T son VIP con precio elevado.</p>
          </div>
          <div>
            <div class="card">
              <h3>Tu selección</h3>
              @for (l of cart.lines(); track l.id) {
                <div class="row" style="justify-content:space-between; border-bottom:1px solid var(--line); padding:.4rem 0">
                  <span>{{ l.label }}</span><span>&#36;{{ l.price }}</span>
                  <button class="link-btn" (click)="remove(l.id)">Quitar</button>
                </div>
              } @empty { <p class="empty">Tocá una butaca para seleccionarla.</p> }
              <div class="row" style="justify-content:space-between; margin-top:.8rem"><strong>Total butacas</strong><b class="rating">&#36;{{ cart.total() }}</b></div>
              @if (msg) { <div class="alert {{ ok ? 'ok' : 'err' }}">{{ msg }}</div> }
              <button class="btn" style="width:100%; margin-top:.7rem" [disabled]="!cart.seats().length" (click)="checkout()">Continuar al candy / pagar</button>
            </div>
            <div class="card flat" style="margin-top:.8rem">
              <p class="small muted">La ocupación se actualiza en tiempo real. Si otra persona reserva tu butaca, se libera automáticamente. Las reservas caducan a los 10 minutos.</p>
              @if (!auth.isAuthenticated()) { <p class="small">Podés comprar como anónimo, pero <a routerLink="/login" class="link-btn">iniciando sesión</a> ganás puntos.</p> }
            </div>
          </div>
        </div>
      </section>
    } @else { <p class="page empty">Función no encontrada.</p> }
  `,
})
export class SeatMapComponent {
  readonly store = inject(StoreService); readonly auth = inject(AuthService);
  readonly cart = inject(CartService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly id = this.route.snapshot.paramMap.get('id') ?? '';
  readonly fn = computed(() => this.store.func(this.id));
  readonly movie = computed(() => { const f = this.fn(); return f ? this.store.movie(f.movie_id) : undefined; });
  readonly seats = computed(() => this.store.seats(this.id));
  readonly rows = computed(() => {
    const map = new Map<string, Seat[][]>();
    for (const s of this.seats()) {
      if (!map.has(s.row)) map.set(s.row, [[], [], []]);
      map.get(s.row)![s.block - 1].push(s);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([label, blocks]) => ({ label, blocks }));
  });
  msg = ''; ok = false;

  title(): string { return this.movie()?.title ?? ''; }
  date(iso: string): string { return new Date(iso).toLocaleString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }); }
  userId(): string | undefined { return this.auth.user()?.id; }
  seatLabel(s: Seat): string { return `${s.row}${s.col} · ${s.type === 'vip' ? 'VIP' : s.type === 'accessible' ? 'Accesible' : 'Estándar'}`; }
  seatState(s: Seat): string {
    if (this.cart.lines().some((l) => l.id === s.id)) return 'selected';
    return s.status === 'hold' ? 'hold' : s.status === 'occupied' ? 'occupied' : '';
  }

  toggle(s: Seat): void {
    this.msg = '';
    const f = this.fn(); if (!f) return;
    const existing = this.cart.lines().some((l) => l.id === s.id);
    if (existing) { this.cart.remove(s.id); this.store.releaseSeats([s.id]); return; }
    try {
      this.store.setSeatHold([s.id], this.userId());
      this.cart.addSeat({
        kind: 'seat', id: s.id, label: `${s.row}${s.col}${s.type === 'vip' ? ' (VIP)' : ''}`,
        price: Math.round(this.store.priceFor(f) * s.price_modifier),
        quantity: 1, functionId: f.id, row: s.row, col: s.col, type: s.type,
      }, f.id);
      this.ok = true;
    } catch (e) { this.ok = false; this.msg = (e as Error).message; }
  }
  remove(id: string): void { this.cart.remove(id); this.store.releaseSeats([id]); }
  checkout(): void { void this.router.navigate(['/candy']); }
}

@Component({
  selector: 'app-cinema-map', standalone: true, imports: [RouterLink],
  template: `
    <section class="page">
      <a routerLink="/showtimes" class="link-btn">← Funciones</a>
      <div class="kicker">Planta del complejo</div><h1>Mapa del cine</h1>
      <p class="muted">Una sola sala de espera, cinco salas de proyección. Ubicá la sala de tu entrada.</p>
      <div class="card" style="margin-top:1rem">
        <div style="display:grid; grid-template-columns:repeat(auto-fit,minmax(180px,1fr)); gap:1rem">
          @for (room of rooms(); track room.name) {
            <div class="card flat" style="border-color:{{ room.next ? 'var(--gold)' : 'var(--line)' }}">
              <div class="card-title"><strong>{{ room.name }}</strong><span class="chip {{ room.next ? 'gold' : '' }}">{{ room.next ? 'En uso' : 'Libre' }}</span></div>
              <p class="small muted" style="min-height:34px">{{ room.next ? title(room.next.movie_id) : 'Sin función próxima' }}</p>
              @if (room.next) { <p class="small rating">{{ date(room.next.start_time) }}</p> }
            </div>
          }
        </div>
        <div style="margin-top:1rem; padding:.8rem; border:1px dashed var(--gold); border-radius:10px; text-align:center; color:var(--gold)">VESTÍBULO · CANDY BAR · INGRESO</div>
      </div>
    </section>
  `,
})
export class CinemaMapComponent {
  readonly store = inject(StoreService);
  readonly rooms = computed(() => ['Sala 1', 'Sala 2', 'Sala 3', 'Sala 4', 'Sala 5'].map((name) => ({
    name,
    next: this.store.functions().find((f) => f.room === name && f.status === 'scheduled' && new Date(f.start_time).getTime() > Date.now()),
  })));
  title(id: string): string { return this.store.movie(id)?.title ?? ''; }
  date(iso: string): string { return new Date(iso).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }); }
}
