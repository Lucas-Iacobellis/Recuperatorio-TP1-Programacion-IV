import { Injectable, computed, effect, signal } from '@angular/core';
import { SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseClient } from '../../../environments/environment';
import {
  AppState, Movie, MovieFunction, Seat, Purchase, PurchaseItem, Profile, CustomRole,
  Review, MovieProposal, CandyProduct, Combo, Coupon, LoyaltyReward, Redemption,
  WaitlistEntry, AppNotification, ActivityLog, UpcomingAlert, CartLine,
  ALL_PERMISSIONS, Permission, TableName,
} from '../models';

const DEMO_KEY = 'cine_recuperatorio_final_v1';
const ROOMS = ['Sala 1', 'Sala 2', 'Sala 3', 'Sala 4', 'Sala 5'];
/** 20 filas: A–T. Block de izquierda 4, centro 20, derecha 4.
 *  Las filas J y K se adaptaron como fila accesible: 2, 10 y 2 butacas. */
const ACCESSIBLE_ROWS = ['J', 'K'];
const VIP_ROWS = ['R', 'S', 'T'];
const ROWS = 'ABCDEFGHIJKLMNOPQRST'.split('');

function uid(_prefix = 'id'): string {
  return crypto.randomUUID();
}
function iso(minutesFromNow = 0): string {
  return new Date(Date.now() + minutesFromNow * 60_000).toISOString();
}
function age(birth?: string): number {
  if (!birth) return 0;
  const d = new Date(birth);
  const today = new Date();
  let a = today.getFullYear() - d.getFullYear();
  if (today.getMonth() < d.getMonth() || (today.getMonth() === d.getMonth() && today.getDate() < d.getDate())) a--;
  return a;
}

function emptyState(): AppState {
  return {
    movies: [], functions: [], seats: [], purchases: [], profiles: [], roles: [],
    reviews: [], proposals: [], products: [], combos: [], coupons: [], rewards: [],
    redemptions: [], waitlists: [], notifications: [], alerts: [], logs: [],
  };
}

@Injectable({ providedIn: 'root' })
export class StoreService {
  private readonly sb: SupabaseClient | null = getSupabaseClient();
  readonly isDemo = this.sb === null;

  private readonly _state = signal<AppState>(this.isDemo ? this.readLocal() : emptyState());
  readonly state = this._state.asReadonly();

  readonly movies = computed(() => this._state().movies);
  readonly functions = computed(() => this._state().functions);
  readonly notifications = computed(() => this._state().notifications);

  constructor() {
    if (this.isDemo) {
      this.seedDemo();
    } else {
      void this.loadRemote();
      this.subscribeRealtime();
    }

    effect(() => {
      if (this.isDemo) {
        try { localStorage.setItem(DEMO_KEY, JSON.stringify(this._state())); } catch { /* cuota llena */ }
      }
    });

    // Sincronización entre pestañas (modo demo) y vencimientos de lista de espera / holds
    window.addEventListener('storage', (e) => {
      if (e.key === DEMO_KEY && this.isDemo) this._state.set(this.readLocal());
    });
    window.setInterval(() => {
      this.expireHolds();
      this.expireWaitlistOffers();
      this.checkUpcomingAlerts();
    }, 15_000);
  }

  /* ================================================================== */
  /*  Infraestructura                                                    */
  /* ================================================================== */

  private readLocal(): AppState {
    try {
      const raw = localStorage.getItem(DEMO_KEY);
      if (raw) return { ...emptyState(), ...(JSON.parse(raw) as AppState) };
    } catch { /* estado vacío */ }
    return emptyState();
  }

  /** Transacción atómica en memoria; cada mutación se persiste en Supabase si está configurado. */
  private commit(mutate: (draft: AppState) => void, writes?: Partial<Record<TableName, unknown[]>>): void {
    const draft = structuredClone(this._state()) as AppState;
    mutate(draft);
    this._state.set(draft);
    if (this.sb) {
      for (const [table, rows] of Object.entries(writes ?? {}) as [TableName, unknown[]][]) {
        if (!rows?.length) continue;
        void this.sb.from(table).insert(rows as never[]).then(({ error }) => {
          if (error) console.warn(`[Supabase] insert ${table}:`, error.message);
        });
      }
    }
  }

  private async loadRemote(): Promise<void> {
    if (!this.sb) return;
    const publicTables: TableName[] = [
      'movies', 'functions', 'seats', 'products', 'combos', 'coupons', 'rewards', 'reviews',
    ];
    const privateTables: TableName[] = [
      'purchases', 'profiles', 'roles', 'proposals', 'redemptions', 'waitlists',
      'notifications', 'alerts', 'logs',
    ];
    const { data: { session } } = await this.sb.auth.getSession();
    const tables: TableName[] = session ? [...publicTables, ...privateTables] : publicTables;
    const next = emptyState();
    await Promise.all(tables.map(async (t) => {
      const { data, error } = await this.sb!.from(t).select('*');
      if (error) { console.warn(`[Supabase] select ${t}:`, error.message); return; }
      (next[t] as unknown[]) = data ?? [];
    }));
    this._state.set(next);
  }

  async refreshRemote(): Promise<void> {
    await this.loadRemote();
  }

  private subscribeRealtime(): void {
    if (!this.sb) return;
    this.sb.channel('cine-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'seats' }, () => void this.loadRemote())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, () => void this.loadRemote())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'purchases' }, () => void this.loadRemote())
      .subscribe();
  }

  private log(draft: AppState, userId: string | undefined, action: string, entity: string, id?: string, details?: string): void {
    const name = draft.profiles.find((p) => p.id === userId);
    draft.logs.unshift({
      id: uid('log'), user_id: userId, user_name: name ? `${name.name} ${name.surname}` : 'Sistema',
      action, entity_type: entity, entity_id: id, details, created_at: new Date().toISOString(),
    });
  }

  private notify(draft: AppState, userId: string, title: string, body: string, link?: string): void {
    draft.notifications.unshift({ id: uid('not'), user_id: userId, title, body, link, read: false, created_at: new Date().toISOString() });
  }

  /* ================================================================== */
  /*  Películas, funciones y butacas                                    */
  /* ================================================================== */

  movie(id: string): Movie | undefined { return this._state().movies.find((m) => m.id === id); }
  func(id: string): MovieFunction | undefined { return this._state().functions.find((f) => f.id === id); }
  seats(functionId: string): Seat[] {
    return this._state().seats.filter((s) => s.function_id === functionId)
      .sort((a, b) => ROWS.indexOf(a.row) - ROWS.indexOf(b.row) || a.block - b.block || a.col - b.col);
  }
  avgRating(movieId: string): number {
    const rs = this._state().reviews.filter((r) => r.movie_id === movieId);
    return rs.length ? rs.reduce((s, r) => s + r.rating, 0) / rs.length : 0;
  }
  reviews(movieId: string): Review[] {
    return this._state().reviews.filter((r) => r.movie_id === movieId).sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  /** Precio vigente: preventa (7 días antes del estreno) o precio normal. */
  priceFor(fn: MovieFunction): number {
    const m = this.movie(fn.movie_id);
    if (m?.preventa_enabled && m.release_date) {
      const release = new Date(m.release_date).getTime();
      const now = Date.now();
      if (now >= release - 7 * 86_400_000 && now < release) return m.preventa_price;
    }
    return fn.price_base;
  }

  /** Elige automáticamente una sala libre: sin solapes y con 30' después de la función anterior. */
  assignRoom(start: string, end: string): string | null {
    const s = new Date(start).getTime();
    const e = new Date(end).getTime();
    for (const room of ROOMS) {
      const busy = this._state().functions.some((f) => {
        if (f.status === 'cancelled' || f.room !== room) return false;
        const fs = new Date(f.start_time).getTime();
        const fe = new Date(f.end_time).getTime();
        return e > fs - 30 * 60_000 && s < fe + 30 * 60_000;
      });
      if (!busy) return room;
    }
    return null;
  }

  createMovie(input: Omit<Movie, 'id' | 'created_at' | 'total_sales'>, userId?: string): Movie {
    const movie: Movie = { ...input, id: uid('mov'), total_sales: 0, created_at: new Date().toISOString() };
    this.commit((d) => { d.movies.push(movie); this.log(d, userId, 'create', 'movie', movie.id, movie.title); }, { movies: [movie] });
    return movie;
  }

  updateMovie(id: string, patch: Partial<Movie>, userId?: string): void {
    let row: Movie | undefined;
    this.commit((d) => {
      const m = d.movies.find((x) => x.id === id); if (!m) return;
      Object.assign(m, patch); row = m; this.log(d, userId, 'update', 'movie', id, 'Datos de película');
    }, { movies: [] });
    if (row && this.sb) void this.sb.from('movies').update(patch).eq('id', id);
  }

  updateFunction(id: string, patch: Partial<MovieFunction>, userId?: string): void {
    this.commit((d) => {
      const fn = d.functions.find((x) => x.id === id); if (!fn) return;
      Object.assign(fn, patch); this.log(d, userId, 'update', 'function', id, 'Datos de función');
    }, { functions: [] });
    if (this.sb) void this.sb.from('functions').update(patch).eq('id', id);
  }

  deleteMovie(id: string, userId?: string): void {
    this.commit((d) => {
      d.movies = d.movies.filter((x) => x.id !== id);
      d.functions = d.functions.filter((f) => f.movie_id !== id);
      d.seats = d.seats.filter((s) => {
        const fn = d.functions.find((f) => f.id === s.function_id);
        return fn && fn.movie_id !== id;
      });
      this.log(d, userId, 'delete', 'movie', id, 'Película eliminada');
    }, { movies: [], functions: [], seats: [] });
    if (this.sb) void this.sb.from('movies').delete().eq('id', id);
  }

  createFunction(input: {
    movieId: string; startTime: string; format: MovieFunction['format'];
    language: MovieFunction['language']; price: number;
  }, userId?: string): { ok: boolean; message: string; fn?: MovieFunction } {
    const movie = this.movie(input.movieId);
    if (!movie) return { ok: false, message: 'Película no encontrada' };
    const start = new Date(input.startTime);
    const end = new Date(start.getTime() + movie.duration_min * 60_000);
    const room = this.assignRoom(start.toISOString(), end.toISOString());
    if (!room) return { ok: false, message: 'No hay salas disponibles en ese horario (se requieren 30 min entre funciones)' };
    const fn: MovieFunction = {
      id: uid('fn'), movie_id: movie.id, room, start_time: start.toISOString(), end_time: end.toISOString(),
      format: input.format, language: input.language, price_base: input.price, status: 'scheduled',
      created_by: userId, created_at: new Date().toISOString(),
    };
    const seats = this.buildSeats(fn.id);
    this.commit((d) => {
      d.functions.push(fn); d.seats.push(...seats);
      this.log(d, userId, 'create', 'function', fn.id, `${movie.title} · ${room} · ${start.toLocaleString('es-AR')}`);
    }, { functions: [fn], seats });
    return { ok: true, message: `Función asignada automáticamente a ${room}`, fn };
  }

  private buildSeats(functionId: string): Seat[] {
    const out: Seat[] = [];
    const widths = [4, 20, 4];
    for (const row of ROWS) {
      const accessible = ACCESSIBLE_ROWS.includes(row);
      const vip = VIP_ROWS.includes(row);
      let col = 1;
      widths.forEach((width, idx) => {
        const n = accessible ? Math.max(2, Math.round(width / 2)) : width;
        for (let i = 0; i < n; i++) {
          out.push({
            id: uid('seat'), function_id: functionId, row, col: col++, block: (idx + 1) as 1 | 2 | 3,
            type: accessible ? 'accessible' : vip ? 'vip' : 'standard', status: 'available',
            price_modifier: vip ? 1.5 : 1,
          });
        }
      });
    }
    return out;
  }

  /** Cancelación atómica de una función por parte del cine. */
  async cancelFunctionByCinema(functionId: string, userId: string): Promise<boolean> {
    if (this.sb) {
      const { error } = await this.sb.rpc('cancel_function_atomic', { p_function_id: functionId, p_user_id: userId });
      if (error) { console.warn('[Supabase] cancel_function_atomic:', error.message); return false; }
      await this.loadRemote();
      return true;
    }
    this.commit((d) => {
      const fn = d.functions.find((f) => f.id === functionId);
      if (!fn || fn.status === 'cancelled') return;
      fn.status = 'cancelled';
      const movie = d.movies.find((m) => m.id === fn.movie_id);
      for (const p of d.purchases.filter((x) => x.function_id === functionId && x.status === 'completed')) {
        p.status = 'cancelled_by_cinema';
        if (p.user_id) {
          const profile = d.profiles.find((x) => x.id === p.user_id);
          if (profile) profile.credits += p.total; // monto total, incluye candy
          this.notify(d, p.user_id, 'Función cancelada',
            `Se canceló la función de "${movie?.title ?? 'película'}". Acreditamos $${p.total} en tu cuenta. Podés reubicarte en otra función.`,
            '/showtimes');
        }
      }
      for (const s of d.seats.filter((x) => x.function_id === functionId)) {
        s.status = 'available'; s.hold_by = undefined; s.hold_until = undefined;
      }
      this.log(d, userId, 'cancel', 'function', functionId, 'Cancelación atómica con crédito y notificaciones');
    });
    return true;
  }

  setSeatHold(seatIds: string[], userId?: string): boolean {
    let ok = true;
    this.commit((d) => {
      const until = new Date(Date.now() + 10 * 60_000).toISOString();
      for (const id of seatIds) {
        const s = d.seats.find((x) => x.id === id);
        if (!s || s.status === 'occupied' || (s.status === 'hold' && s.hold_by !== userId && (s.hold_until ?? '') > new Date().toISOString())) {
          ok = false; continue;
        }
        s.status = 'hold'; s.hold_by = userId; s.hold_until = until;
      }
      if (!ok) throw new Error('Una butaca fue ocupada por otra compra. Elegí otra.');
    }, { seats: [] });
    if (this.sb && ok) void this.sb.from('seats').update({ status: 'hold', hold_by: userId, hold_until: new Date(Date.now() + 600_000).toISOString() }).in('id', seatIds);
    return ok;
  }

  releaseSeats(seatIds: string[]): void {
    this.commit((d) => {
      for (const id of seatIds) {
        const s = d.seats.find((x) => x.id === id);
        if (s && s.status === 'hold') { s.status = 'available'; s.hold_by = undefined; s.hold_until = undefined; }
      }
    }, { seats: [] });
  }

  private expireHolds(): void {
    const now = new Date().toISOString();
    const expired = this._state().seats.filter((s) => s.status === 'hold' && s.hold_until && s.hold_until < now);
    if (!expired.length) return;
    this.commit((d) => expired.forEach((s) => {
      const seat = d.seats.find((x) => x.id === s.id);
      if (seat) { seat.status = 'available'; seat.hold_by = undefined; seat.hold_until = undefined; }
    }));
  }

  /* ================================================================== */
  /*  Compras, QR, créditos y lista de espera                            */
  /* ================================================================== */

  createPurchase(input: {
    userId: string | null; functionId: string; lines: CartLine[];
    discount: number; creditUsed: number; total: number;
  }): { ok: boolean; message: string; purchase?: Purchase } {
    if (this.sb && !input.userId) {
      return { ok: false, message: 'Iniciá sesión para comprar con Supabase.' };
    }

    const fn = this.func(input.functionId);
    if (!fn || fn.status === 'cancelled') return { ok: false, message: 'La función no está disponible' };
    const profile = input.userId ? this._state().profiles.find((p) => p.id === input.userId) : undefined;
    // El personal de cine (admin/empleado) puede vender entradas sin restricción de edad (pruebas, control de sala, etc.)
    const isStaff = profile ? (profile.role === 'admin' || profile.role === 'employee') : false;
    const movie = this.movie(fn.movie_id);
    if (movie?.age_rating && !profile && !isStaff) {
      return { ok: false, message: 'Para películas con restricción de edad necesitás iniciar sesión y verificar tu edad.' };
    }
    if (profile && !isStaff && movie?.age_rating && age(profile.birth_date) < movie.age_rating) {
      return { ok: false, message: `No podés comprar esta entrada:la película es +${movie.age_rating}` };
    }
    if (profile && input.creditUsed > profile.credits) return { ok: false, message: 'Crédito insuficiente' };
    const seatLines = input.lines.filter((l) => l.kind === 'seat');
    for (const line of seatLines) {
      const s = this._state().seats.find((x) => x.id === line.id);
      if (!s || s.status === 'occupied' || (s.status === 'hold' && s.hold_by !== input.userId)) {
        return { ok: false, message: `La butaca ${line.label} ya no está disponible` };
      }
    }

    const items: PurchaseItem[] = input.lines.map((l) => ({
      id: uid('item'), type: l.kind === 'seat' ? 'entry' : 'candy',
      seat_id: l.kind === 'seat' ? l.id : undefined,
      seat_label: l.kind === 'seat' ? `${l.row}${l.col}` : undefined,
      product_id: l.kind !== 'seat' ? l.id : undefined,
      product_name: l.label, quantity: l.quantity, price: l.price,
    }));
    const purchase: Purchase = {
      id: uid('tkt'), user_id: input.userId, function_id: fn.id, total: input.total,
      discount: input.discount, credit_used: input.creditUsed, status: 'completed',
      qr_code: uid('QR'), entry_validated: false, candy_delivered: false,
      items, created_at: new Date().toISOString(),
    };
    this.commit((d) => {
      d.purchases.unshift(purchase);
      for (const line of seatLines) {
        const s = d.seats.find((x) => x.id === line.id);
        if (s) { s.status = 'occupied'; s.hold_by = undefined; s.hold_until = undefined; }
      }
      const buyer = input.userId ? d.profiles.find((x) => x.id === input.userId) : undefined;
      if (buyer) {
        buyer.points += Math.round(input.total + input.creditUsed); // 1 punto por peso de la compra
        buyer.credits -= input.creditUsed;
      }
      const m = d.movies.find((x) => x.id === fn.movie_id);
      if (m) m.total_sales += seatLines.length;
      d.waitlists = d.waitlists.filter((w) => !(w.function_id === fn.id && w.user_id === input.userId));
      this.log(d, input.userId ?? undefined, 'create', 'purchase', purchase.id, `Compra $${input.total}`);
    }, { purchases: [purchase], seats: [], movies: [], profiles: [], waitlists: [] });
    if (this.sb && input.userId) {
      const buyer = this.profile(input.userId);
      if (buyer) void this.sb.from('profiles').upsert(buyer as never);
    }
    return { ok: true, message: 'Compra confirmada', purchase };
  }

  cancelPurchase(purchaseId: string, userId: string): { ok: boolean; message: string } {
    let result = { ok: false, message: 'No se pudo cancelar' };
    this.commit((d) => {
      const p = d.purchases.find((x) => x.id === purchaseId);
      if (!p || p.status !== 'completed' || p.user_id !== userId) { result = { ok: false, message: 'Entrada no cancelable' }; return; }
      const fn = d.functions.find((x) => x.id === p.function_id);
      if (!fn || new Date(fn.start_time).getTime() - Date.now() < 2 * 3_600_000) {
        result = { ok: false, message: 'Solo se puede cancelar hasta 2 horas antes de la función' }; return;
      }
      p.status = 'cancelled';
      for (const it of p.items.filter((i) => i.seat_id)) {
        const s = d.seats.find((x) => x.id === it.seat_id);
        if (s) { s.status = 'available'; s.hold_by = undefined; s.hold_until = undefined; }
      }
      const profile = d.profiles.find((x) => x.id === userId);
      if (profile) profile.credits += p.total; // sin devolución de dinero: crédito
      this.notify(d, userId, 'Compra cancelada', `Acreditamos $${p.total} en tu cuenta para futuras compras.`, '/profile');
      this.promoteWaitlist(d, p.function_id);
      this.log(d, userId, 'cancel', 'purchase', purchaseId, `Crédito $${p.total}`);
      result = { ok: true, message: 'Compra cancelada. El dinero quedó como crédito en tu perfil.' };
    }, { purchases: [], seats: [], profiles: [], waitlists: [], notifications: [], logs: [] });
    return result;
  }

  /** Valida entrada o retiro de candy. El QR deja de funcionar para ese uso. */
  validateQR(code: string, mode: 'entry' | 'candy', userId?: string): { ok: boolean; message: string; purchase?: Purchase } {
    let out: { ok: boolean; message: string; purchase?: Purchase } = { ok: false, message: 'QR no encontrado' };
    this.commit((d) => {
      const p = d.purchases.find((x) => x.qr_code.toLowerCase() === code.trim().toLowerCase() || x.id.toLowerCase() === code.trim().toLowerCase());
      if (!p || p.status !== 'completed') { out = { ok: false, message: 'QR inválido, usado o entrada cancelada' }; return; }
      if (mode === 'entry' && p.entry_validated) { out = { ok: false, message: 'Esta entrada ya fue validada' }; return; }
      if (mode === 'candy' && p.candy_delivered) { out = { ok: false, message: 'El candy ya fue retirado' }; return; }
      if (mode === 'entry') p.entry_validated = true; else p.candy_delivered = true;
      if (p.user_id) this.notify(d, p.user_id, mode === 'entry' ? 'Entrada validada' : 'Candy entregado', 'Tu QR ya fue utilizado para este uso.');
      this.log(d, userId, 'validate_qr', 'purchase', p.id, mode === 'entry' ? 'Ingreso a sala' : 'Entrega candy');
      out = { ok: true, message: mode === 'entry' ? 'Ingreso permitido' : 'Candy entregado', purchase: p };
    }, { purchases: [], notifications: [], logs: [] });
    if (this.sb && out.ok && out.purchase) {
      const update = mode === 'entry' ? { entry_validated: true } : { candy_delivered: true };
      void this.sb.from('purchases').update(update).eq('id', out.purchase.id).then(({ error }) => {
        if (error) console.warn('[Supabase] validate purchase:', error.message);
      });
    }
    return out;
  }

  joinWaitlist(functionId: string, profile: Profile): { ok: boolean; message: string } {
    let out = { ok: false, message: 'No se pudo anotar' };
    this.commit((d) => {
      if (d.waitlists.some((w) => w.function_id === functionId && w.user_id === profile.id && w.status !== 'expired')) {
        out = { ok: false, message: 'Ya estás anotado en esta lista de espera' }; return;
      }
      const pos = d.waitlists.filter((w) => w.function_id === functionId && w.status === 'waiting').length + 1;
      d.waitlists.push({
        id: uid('wl'), function_id: functionId, user_id: profile.id,
        user_name: `${profile.name} ${profile.surname}`, position: pos, status: 'waiting', created_at: new Date().toISOString(),
      });
      out = { ok: true, message: `Te anotamos en la posición ${pos}` };
    }, { waitlists: [] });
    return out;
  }

  leaveWaitlist(entryId: string): void {
    this.commit((d) => { d.waitlists = d.waitlists.filter((w) => w.id !== entryId); }, {});
  }

  /** Avisa al primero de la lista y le da 15 minutos para comprar. */
  private promoteWaitlist(d: AppState, functionId: string): void {
    const next = d.waitlists
      .filter((w) => w.function_id === functionId && w.status === 'waiting')
      .sort((a, b) => a.position - b.position)[0];
    if (!next) return;
    next.status = 'notified';
    next.expires_at = new Date(Date.now() + 15 * 60_000).toISOString();
    this.notify(d, next.user_id, '¡Hay lugar en tu función!', 'Se liberó una butaca. Tenés 15 minutos para comprar antes de que pase al siguiente.', '/showtimes');
  }

  private expireWaitlistOffers(): void {
    const now = Date.now();
    const expired = this._state().waitlists.filter((w) => w.status === 'notified' && w.expires_at && new Date(w.expires_at).getTime() < now);
    if (!expired.length) return;
    this.commit((d) => {
      for (const w of expired) {
        const entry = d.waitlists.find((x) => x.id === w.id);
        if (entry) entry.status = 'expired';
      }
      for (const fnId of new Set(expired.map((w) => w.function_id))) this.promoteWaitlist(d, fnId);
    }, { waitlists: [], notifications: [] });
  }

  waitlistFor(userId: string): WaitlistEntry[] {
    return this._state().waitlists.filter((w) => w.user_id === userId)
      .sort((a, b) => a.position - b.position);
  }
  waitlistCount(functionId: string): number {
    return this._state().waitlists.filter((w) => w.function_id === functionId && w.status === 'waiting').length;
  }

  /* ================================================================== */
  /*  Usuarios, roles y permisos                                        */
  /* ================================================================== */

  profile(id: string): Profile | undefined { return this._state().profiles.find((p) => p.id === id); }

  upsertProfile(profile: Partial<Profile> & { id: string }): Profile {
    let result!: Profile;
    this.commit((d) => {
      const idx = d.profiles.findIndex((p) => p.id === profile.id);
      if (idx >= 0) { Object.assign(d.profiles[idx], profile); result = d.profiles[idx]; }
      else {
        result = {
          email: '', name: '', surname: '', role: 'client', points: 0, credits: 0,
          created_at: new Date().toISOString(), ...profile,
        } as Profile;
        d.profiles.push(result);
      }
    }, this.sb ? {} : { profiles: [profile] });
    if (this.sb) {
      const editable: Partial<Profile> = {};
      if (profile.name !== undefined) editable.name = profile.name;
      if (profile.surname !== undefined) editable.surname = profile.surname;
      if (profile.birth_date !== undefined) editable.birth_date = profile.birth_date;
      if (profile.blood_type !== undefined) editable.blood_type = profile.blood_type;
      if (profile.eye_color !== undefined) editable.eye_color = profile.eye_color;
      if (profile.vacation_days !== undefined) editable.vacation_days = profile.vacation_days;
      if (Object.keys(editable).length) {
        void this.sb.from('profiles').update(editable).eq('id', profile.id).then(({ error }) => {
          if (error) console.warn('[Supabase] update profile:', error.message);
        });
      }
    }
    return result;
  }

  permissionsFor(role: string): Permission[] {
    if (role === 'admin') return ALL_PERMISSIONS;
    if (role === 'employee') return ['validation'];
    return this._state().roles.find((r) => r.id === role)?.permissions ?? [];
  }

  createRole(name: string, permissions: Permission[]): CustomRole {
    const role: CustomRole = { id: uid('role'), name, permissions, created_at: new Date().toISOString() };
    this.commit((d) => { d.roles.push(role); }, { roles: [role] });
    return role;
  }
  updateRole(id: string, permissions: Permission[]): void {
    this.commit((d) => { const r = d.roles.find((x) => x.id === id); if (r) r.permissions = permissions; }, {});
    if (this.sb) void this.sb.from('roles').update({ permissions }).eq('id', id);
  }
  assignRole(userId: string, role: string): void {
    this.commit((d) => { const p = d.profiles.find((x) => x.id === userId); if (p) p.role = role; }, {});
    if (this.sb) void this.sb.from('profiles').update({ role }).eq('id', userId);
  }

  /* ================================================================== */
  /*  Catálogo, fidelización, reseñas y propuestas                      */
  /* ================================================================== */

  addReview(movieId: string, profile: Profile, rating: number, comment: string): void {
    const review: Review = {
      id: uid('rev'), movie_id: movieId, user_id: profile.id,
      user_name: `${profile.name} ${profile.surname}`, rating, comment, created_at: new Date().toISOString(),
    };
    this.commit((d) => { d.reviews.unshift(review); }, { reviews: [review] });
  }

  addProposal(profile: Profile, title: string, description: string, reason: string): { ok: boolean; message: string } {
    let out = { ok: false, message: '' };
    this.commit((d) => {
      if (d.proposals.some((p) => p.user_id === profile.id && p.status === 'pending')) {
        out = { ok: false, message: 'Ya tenés una propuesta pendiente. Esperá a que la revisemos.' }; return;
      }
      d.proposals.unshift({
        id: uid('prop'), user_id: profile.id, user_email: profile.email, title, description, reason,
        status: 'pending', created_at: new Date().toISOString(),
      });
      out = { ok: true, message: 'Propuesta enviada. Te avisaremos cuando la revisemos.' };
    }, { proposals: [] });
    return out;
  }

  decideProposal(id: string, status: 'accepted' | 'rejected', userId?: string): void {
    this.commit((d) => {
      const p = d.proposals.find((x) => x.id === id); if (!p) return;
      p.status = status;
      this.notify(d, p.user_id, status === 'accepted' ? '¡Propuesta aceptada!' : 'Propuesta rechazada',
        status === 'accepted' ? `Vamos a sumar "${p.title}" a la cartelera.` : `Rechazamos tu propuesta "${p.title}".`);
      this.log(d, userId, status, 'proposal', id, p.title);
    }, { proposals: [], notifications: [], logs: [] });
  }

  applyCoupon(code: string, userAge: number | undefined, isFirstPurchase = false): Coupon | null {
    const c = this._state().coupons.find((x) => x.active && x.code.toLowerCase() === code.trim().toLowerCase());
    if (!c) return null;
    if (c.target === 'over50' && (userAge ?? 0) <= 50) return null;
    if (c.target === 'first' && !isFirstPurchase) return null;
    return c;
  }

  addProduct(p: Omit<CandyProduct, 'id'>): void {
    const row = { ...p, id: uid('prod') };
    this.commit((d) => { d.products.push(row); }, { products: [row] });
  }
  addCombo(c: Omit<Combo, 'id'>): void {
    const row = { ...c, id: uid('combo') };
    this.commit((d) => { d.combos.push(row); }, { combos: [row] });
  }
  addCoupon(c: Omit<Coupon, 'id'>): void {
    const row = { ...c, id: uid('cup') };
    this.commit((d) => { d.coupons.push(row); }, { coupons: [row] });
  }
  addReward(r: Omit<LoyaltyReward, 'id'>): void {
    const row = { ...r, id: uid('rew') };
    this.commit((d) => { d.rewards.push(row); }, { rewards: [row] });
  }
  toggleProduct(id: string): void {
    this.commit((d) => { const p = d.products.find((x) => x.id === id); if (p) p.active = !p.active; }, {});
    const p = this._state().products.find((x) => x.id === id);
    if (p && this.sb) void this.sb.from('products').update({ active: p.active }).eq('id', id);
  }

  updateProduct(id: string, patch: Partial<CandyProduct>, userId?: string): void {
    this.commit((d) => {
      const p = d.products.find((x) => x.id === id); if (!p) return;
      Object.assign(p, patch); this.log(d, userId, 'update', 'product', id, 'Producto actualizado');
    }, { products: [] });
    if (this.sb) void this.sb.from('products').update(patch).eq('id', id);
  }

  deleteProduct(id: string, userId?: string): void {
    this.commit((d) => {
      d.products = d.products.filter((x) => x.id !== id);
      this.log(d, userId, 'delete', 'product', id, 'Producto eliminado');
    }, { products: [] });
    if (this.sb) void this.sb.from('products').delete().eq('id', id);
  }

  redeemReward(userId: string, rewardId: string): { ok: boolean; message: string } {
    let out = { ok: false, message: 'No se pudo canjear' };
    this.commit((d) => {
      const p = d.profiles.find((x) => x.id === userId);
      const r = d.rewards.find((x) => x.id === rewardId);
      if (!p || !r || p.points < r.points_cost) { out = { ok: false, message: 'Puntos insuficientes' }; return; }
      p.points -= r.points_cost;
      d.redemptions.unshift({ id: uid('red'), user_id: userId, reward_id: rewardId, reward_name: r.name, points_cost: r.points_cost, created_at: new Date().toISOString() });
      this.log(d, userId, 'redeem', 'reward', rewardId, r.name);
      out = { ok: true, message: `Canjeaste ${r.name}` };
    }, { profiles: [], redemptions: [], logs: [] });
    return out;
  }

  toggleUpcomingAlert(movieId: string, userId: string): boolean {
    let added = false;
    this.commit((d) => {
      const idx = d.alerts.findIndex((a) => a.movie_id === movieId && a.user_id === userId);
      if (idx >= 0) { d.alerts.splice(idx, 1); added = false; }
      else { d.alerts.push({ id: uid('alert'), movie_id: movieId, user_id: userId, created_at: new Date().toISOString() }); added = true; }
    }, { alerts: [] });
    return added;
  }

  hasAlert(movieId: string, userId: string): boolean {
    return this._state().alerts.some((a) => a.movie_id === movieId && a.user_id === userId);
  }

  private checkUpcomingAlerts(): void {
    const ready = this._state().movies.filter((m) => m.is_upcoming && m.release_date && new Date(m.release_date).getTime() <= Date.now());
    if (!ready.length) return;
    this.commit((d) => {
      for (const m of ready) {
        movieLoop: for (const a of d.alerts.filter((x) => x.movie_id === m.id)) {
          if (d.notifications.some((n) => n.user_id === a.user_id && n.title === '¡Entradas disponibles!' && n.body.includes(m.title))) continue movieLoop;
          this.notify(d, a.user_id, '¡Entradas disponibles!', `Ya podés comprar entradas para "${m.title}".`, `/movies/${m.id}`);
        }
      }
    }, { notifications: [] });
  }

  /** El admin habilita la venta: dispara las alertas de "Próximamente". */
  releaseMovie(id: string): void {
    this.commit((d) => {
      const m = d.movies.find((x) => x.id === id); if (!m) return;
      m.is_upcoming = false;
      m.release_date = new Date().toISOString();
      for (const a of d.alerts.filter((x) => x.movie_id === id)) {
        this.notify(d, a.user_id, '¡Entradas disponibles!', `Ya podés comprar entradas para "${m.title}".`, `/movies/${m.id}`);
      }
    }, { movies: [], notifications: [] });
  }

  markNotificationsRead(userId: string): void {
    this.commit((d) => d.notifications.filter((n) => n.user_id === userId).forEach((n) => { n.read = true; }), { notifications: [] });
  }

  /* ================================================================== */
  /*  Reportes                                                          */
  /* ================================================================== */

  dailyReport(dateISO: string): { revenue: number; tickets: number } {
    const purchases = this._state().purchases.filter((p) => p.status === 'completed' && p.created_at.slice(0, 10) === dateISO.slice(0, 10));
    return {
      revenue: purchases.reduce((s, p) => s + p.total, 0),
      tickets: purchases.reduce((s, p) => s + p.items.filter((i) => i.type === 'entry').length, 0),
    };
  }
  topMovies(): { title: string; tickets: number; week: string; month: string }[] {
    const counts = new Map<string, number>();
    for (const p of this._state().purchases.filter((x) => x.status === 'completed')) {
      for (const it of p.items.filter((i) => i.type === 'entry')) {
        const fn = this.func(p.function_id);
        if (!fn) continue;
        counts.set(fn.movie_id, (counts.get(fn.movie_id) ?? 0) + 1);
      }
    }
    return [...counts.entries()].map(([id, tickets]) => {
      const m = this.movie(id);
      const date = new Date();
      const week = `Semana ${Math.ceil(date.getDate() / 7)}`;
      const month = date.toLocaleDateString('es-AR', { month: 'long' });
      return { title: m?.title ?? id, tickets, week, month };
    }).sort((a, b) => b.tickets - a.tickets);
  }
  topCandy(): { name: string; sold: number }[] {
    const counts = new Map<string, number>();
    for (const p of this._state().purchases.filter((x) => x.status === 'completed')) {
      for (const it of p.items.filter((i) => i.type !== 'entry')) {
        const name = it.product_name ?? it.product_id ?? 'Producto';
        counts.set(name, (counts.get(name) ?? 0) + it.quantity);
      }
    }
    return [...counts.entries()].map(([name, sold]) => ({ name, sold })).sort((a, b) => b.sold - a.sold);
  }

  /* ================================================================== */
  /*  Datos de prueba                                                   */
  /* ================================================================== */

  private seedDemo(): void {
    if (this._state().movies.length) {
      // Ya hay datos sembrados (p. ej. en localStorage): asegurar que las imágenes del candy apunten a los archivos locales
      this.reconcileDemoProductImages();
      return;
    }
    const d = emptyState();
    const today = new Date();
    const at = (hours: number, days = 0) => {
      const x = new Date(today); x.setDate(x.getDate() + days); x.setHours(hours, 0, 0, 0); return x.toISOString();
    };
    const mkMovie = (title: string, synopsis: string, image: string, duration: number, age: number | null, genres: string[], price: number, upcoming = false, release: string | null = null): Movie => ({
      id: uid('mov'), title, synopsis, image_url: image, duration_min: duration, age_rating: age, genres,
      price, preventa_price: Math.round(price * 0.7), preventa_enabled: true, release_date: release,
      is_upcoming: upcoming, total_sales: 0, created_at: new Date().toISOString(),
    });
    d.movies = [
      mkMovie('Los Juegos del Hambre: Amanecer en la cosecha', 'Katniss Everdeen regresa a la arena en una nueva entrega de la saga.', '/images/01.png', 158, 13, ['Aventura', 'Ciencia ficción'], 7200, false, at(14, -10)),
      mkMovie('Hechizo: Bienvenidos a Hexe', 'Una joven bruja descubre su poder en una academia mágica.', '/images/02.png', 102, null, ['Animación', 'Fantasía', 'Familiar'], 5800, false, at(15, -5)),
      mkMovie('La Nueva Focker', 'Una divertida comedia familiar sobre las desventuras de los Focker.', '/images/03.png', 98, null, ['Comedia'], 5400, false, at(16, 0)),
      mkMovie('Yo Soy Rocky', 'La historia de un boxeador que lucha por su sueño.', '/images/04.png', 124, 13, ['Drama', 'Deporte'], 6000, false, at(17, 0)),
    ];
    const mkFn = (movie: Movie, day: number, hour: number, format: MovieFunction['format'], language: MovieFunction['language']): MovieFunction => ({
      id: uid('fn'), movie_id: movie.id, room: '', start_time: at(hour, day),
      end_time: new Date(new Date(at(hour, day)).getTime() + movie.duration_min * 60_000).toISOString(),
      format, language, price_base: movie.price, status: 'scheduled', created_at: new Date().toISOString(),
    });
    // Crear múltiples funciones por película en distintas salas, horarios, formatos e idiomas
    const schedules: Array<{ day: number; hour: number; format: MovieFunction['format']; language: MovieFunction['language'] }> = [
      { day: 0, hour: 15, format: '2D', language: 'castellano' },
      { day: 0, hour: 18, format: '2D', language: 'castellano' },
      { day: 0, hour: 21, format: '3D', language: 'castellano' },
      { day: 1, hour: 16, format: '2D', language: 'subtitulada' },
      { day: 1, hour: 19, format: '2D', language: 'castellano' },
      { day: 1, hour: 22, format: '3D', language: 'castellano' },
      { day: 2, hour: 14, format: '2D', language: 'castellano' },
      { day: 2, hour: 17, format: '3D', language: 'subtitulada' },
      { day: 2, hour: 20, format: '2D', language: 'castellano' },
      { day: 3, hour: 15, format: '2D', language: 'castellano' },
      { day: 3, hour: 18, format: '4D', language: 'castellano' },
      { day: 3, hour: 21, format: '2D', language: 'subtitulada' },
    ];
    for (const m of d.movies) {
      // Formato/idioma por película (según requerimiento del recuperatorio)
      let fmtOverride: MovieFunction['format'] | null = null;
      let langOverride: MovieFunction['language'] | null = null;
      switch (m.title) {
        case 'La Nueva Focker': fmtOverride = '2D'; langOverride = 'castellano'; break;
        case 'Hechizo: Bienvenidos a Hexe': fmtOverride = '3D'; langOverride = 'castellano'; break;
        case 'Los Juegos del Hambre: Amanecer en la cosecha': fmtOverride = '4D'; langOverride = 'castellano'; break;
        case 'Yo Soy Rocky': fmtOverride = '3D'; langOverride = 'subtitulada'; break;
      }
      for (const sched of schedules) {
        const fn = mkFn(m, sched.day, sched.hour, fmtOverride ?? sched.format, langOverride ?? sched.language);
        fn.room = this.assignRoomFrom(d, fn.start_time, fn.end_time);
        d.functions.push(fn);
        d.seats.push(...this.buildSeats(fn.id));
      }
    }
    d.profiles = [
      { id: 'demo-admin-1', email: 'admin@cine.com', name: 'Ana', surname: 'Administradora', role: 'admin', points: 0, credits: 0, created_at: new Date().toISOString() },
      { id: 'demo-emp-1', email: 'empleado@cine.com', name: 'Empleado', surname: 'Cine', role: 'employee', points: 0, credits: 0, created_at: new Date().toISOString() },
      { id: 'demo-client-1', email: 'cliente@cine.com', name: 'Lucía', surname: 'Pérez', birth_date: '1995-06-14', blood_type: 'O+', eye_color: 'Marrón', vacation_days: 21, role: 'client', points: 720, credits: 0, created_at: new Date().toISOString() },
    ];
    d.roles = [{
      id: 'role-reportes', name: 'Solo reportes', permissions: ['reports'], created_at: new Date().toISOString(),
    }];
    d.products = [
      { id: uid('prod'), name: 'Pochoclo grande', category: 'Snacks', price: 2800, image_url: '/images/05.jpg', active: true },
      { id: uid('prod'), name: 'Pochoclo mediano', category: 'Snacks', price: 1900, image_url: '/images/06.jpg', active: true },
      { id: uid('prod'), name: 'Gaseosa 500 ml', category: 'Bebidas', price: 1400, image_url: '/images/07.jpg', active: true },
      { id: uid('prod'), name: 'Nachos con queso', category: 'Snacks', price: 2400, image_url: '/images/08.jpg', active: true },
    ];
    d.combos = [{ id: uid('combo'), name: 'Combo Cine', description: 'Entrada + pochoclo grande + gaseosa', price: 7900, active: true }];
    d.coupons = [
      { id: uid('cup'), code: 'PRIMERA20', percentage: 20, target: 'first', active: true },
      { id: uid('cup'), code: 'MAYORES50', percentage: 15, target: 'over50', active: true },
    ];
    d.rewards = [
      { id: uid('rew'), name: 'Entrada gratis', description: 'Una entrada 2D para cualquier función', points_cost: 500, type: 'entry', active: true },
      { id: uid('rew'), name: 'Pochoclo grande', description: 'Un pochoclo grande en el candy', points_cost: 150, type: 'candy', active: true },
    ];
    d.reviews = [
      { id: uid('rev'), movie_id: d.movies[0].id, user_id: 'demo-client-1', user_name: 'Lucía Pérez', rating: 5, comment: 'Espectacular, vuelvo a verlo.', created_at: new Date().toISOString() },
      { id: uid('rev'), movie_id: d.movies[0].id, user_id: 'demo-emp-1', user_name: 'Empleado Cine', rating: 4, comment: 'Muy buena imagen y sonido.', created_at: new Date().toISOString() },
    ];
    this._state.set(d);
  }

  /** Corrige las imágenes de los productos del candy ya existentes (localStorage) para que usen los archivos locales de public/images. */
  private reconcileDemoProductImages(): void {
    const map: Record<string, string> = {
      'Pochoclo grande': '/images/05.jpg',
      'Pochoclo mediano': '/images/06.jpg',
      'Gaseosa 500 ml': '/images/07.jpg',
      'Nachos con queso': '/images/08.jpg',
    };
    this.commit((d) => {
      for (const p of d.products) {
        const target = map[p.name];
        if (target && p.image_url !== target) {
          p.image_url = target;
        }
      }
    });
  }

  private assignRoomFrom(d: AppState, start: string, end: string): string {
    const s = new Date(start).getTime(), e = new Date(end).getTime();
    for (const room of ROOMS) {
      const busy = d.functions.some((f) => f.status !== 'cancelled' && f.room === room &&
        e > new Date(f.start_time).getTime() - 30 * 60_000 && s < new Date(f.end_time).getTime() + 30 * 60_000);
      if (!busy) return room;
    }
    return ROOMS[0];
  }
}
