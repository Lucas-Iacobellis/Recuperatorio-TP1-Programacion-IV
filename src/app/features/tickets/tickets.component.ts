import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { StoreService } from '../../core/services/store.service';
import { AuthService } from '../../core/services/auth.service';
import { CartService } from '../../core/services/cart.service';
import { TicketService } from '../../core/services/ticket.service';
import { Purchase } from '../../core/models';

@Component({
  selector: 'app-checkout', standalone: true, imports: [FormsModule, RouterLink],
  template: `
    <section class="page">
      <div class="kicker">Último paso</div><h1>Resumen y pago</h1>
      <div class="split" style="margin-top:1rem">
        <div>
          <div class="card">
            <div class="card-title"><h3>Función</h3><a routerLink="/showtimes" class="link-btn">Cambiar →</a></div>
            @if (fn(); as f) {
              <p style="margin:.2rem 0"><strong>{{ title() }}</strong></p>
              <p class="muted small" style="margin:.2rem 0">{{ date(f.start_time) }} · {{ f.room }} · {{ f.format }} · {{ f.language }}</p>
              @if (movie()?.age_rating) { <div class="alert err">Película +{{ movie()?.age_rating }}: debe ir un adulto. Los menores no pueden comprar esta entrada.</div> }
            } @else { <p class="alert err">No elegiste ninguna función. <a routerLink="/showtimes" class="link-btn">Elegí una</a>.</p> }
          </div>
          <div class="card" style="margin-top:1rem">
            <div class="card-title"><h3>Detalle de la compra</h3><a routerLink="/candy" class="link-btn">Cambiar →</a><button class="btn small" (click)="cart.clear()" style="margin-left:.5rem">Vaciar carrito</button></div>
            @for (l of cart.lines(); track l.id) {
              <div class="row" style="justify-content:space-between; border-bottom:1px solid var(--line); padding:.4rem 0">
                <span>{{ l.quantity }}× {{ l.label }} @if (l.type === 'vip') { <span class="chip gold">VIP</span> }</span><b>&#36;{{ l.price * l.quantity }}</b>
              </div>
            } @empty { <p class="empty">El carrito está vacío.</p> }
          </div>
          <div class="card" style="margin-top:1rem">
            <h3>Cupón de descuento</h3>
            <div class="row"><input [(ngModel)]="coupon" placeholder="Código (ej. PRIMERA20)" style="flex:1" />
              <button class="ghost-btn" (click)="apply()">Aplicar</button></div>
            @if (applied) { <p class="alert ok">Cupón {{ applied.code }}: −{{ applied.percentage }}%</p> }
            @if (couponMsg) { <p class="alert err">{{ couponMsg }}</p> }
            @if (!auth.isAuthenticated()) { <p class="small muted">Ingresá para usar tu cupón de primera compra y acumular puntos.</p> }
          </div>
        </div>
        <div>
          <div class="card">
            <h3>Pago</h3>
            @if (auth.isAuthenticated() && user()!.credits > 0) {
              <label class="check"><input type="radio" name="pay" value="credito" [(ngModel)]="payMethod" /> Usar crédito (&#36;{{ user()!.credits }} disponibles)</label>
            }
            <label class="check"><input type="radio" name="pay" value="efectivo" [(ngModel)]="payMethod" /> Pagar al retirar / efectivo</label>
            <label class="check"><input type="radio" name="pay" value="online" [(ngModel)]="payMethod" /> Pago online (simulado)</label>
            <div class="row" style="justify-content:space-between; padding:.5rem 0"><span>Subtotal</span><span>&#36;{{ cart.total() }}</span></div>
            <div class="row" style="justify-content:space-between; padding:.5rem 0"><span>Descuento</span><span class="chip red">−&#36;{{ discount() }}</span></div>
            <div class="row" style="justify-content:space-between; padding:.5rem 0"><span>Crédito aplicado</span><span class="chip red">−&#36;{{ creditUsed() }}</span></div>
            <div class="row" style="justify-content:space-between; padding:.7rem 0; border-top:2px solid var(--gold)"><strong>TOTAL</strong><b class="rating" style="font-size:1.4rem">&#36;{{ total() }}</b></div>
            @if (msg) { <div class="alert {{ ok ? 'ok' : 'err' }}">{{ msg }}</div> }
            <button class="btn" style="width:100%" (click)="pay()" [disabled]="busy || !cart.lines().length || !fn()">{{ busy ? 'Procesando…' : 'Confirmar compra' }}</button>
            @if (purchase(); as p) {
              <div class="alert ok" style="margin-top:.8rem">
                <strong>¡Compra confirmada!</strong>
                <p class="small">Descargá tu entrada con QR. El mismo QR sirve para el candy.</p>
                <button class="btn small" (click)="download(p)">⬇ Descargar PDF</button>
                <a routerLink="/mytickets" class="ghost-btn small">Mis entradas</a>
              </div>
            }
          </div>
          <p class="muted small">Al pagar, cada peso gastado suma 1 punto de fidelización. Podés cancelar hasta 2 horas antes de la función y recibir crédito.</p>
        </div>
      </div>
    </section>
  `,
})
export class CheckoutComponent {
  readonly store = inject(StoreService); readonly auth = inject(AuthService);
  readonly cart = inject(CartService); private readonly tickets = inject(TicketService);
  private readonly router = inject(Router);
  readonly user = this.auth.user;
  readonly fn = computed(() => { const id = this.cart.functionId(); return id ? this.store.func(id) : undefined; });
  readonly movie = computed(() => { const f = this.fn(); return f ? this.store.movie(f.movie_id) : undefined; });
  coupon = ''; applied: { code: string; percentage: number } | null = null; couponMsg = '';
  payMethod = 'efectivo'; msg = ''; ok = false; busy = false; purchase = signal<Purchase | null>(null);

  discount(): number { return this.applied ? Math.round(this.cart.total() * this.applied.percentage / 100) : 0; }
  creditUsed(): number { return this.payMethod === 'credito' ? Math.min(this.user()?.credits ?? 0, Math.max(0, this.cart.total() - this.discount())) : 0; }
  total(): number { return Math.max(0, this.cart.total() - this.discount() - this.creditUsed()); }

  apply(): void {
    const u = this.auth.user();
    const age = u?.birth_date ? this.calcAge(u.birth_date) : undefined;
    const isFirst = !!u && !this.store.state().purchases.some((p) => p.user_id === u.id && p.status !== 'cancelled_by_cinema');
    const c = this.store.applyCoupon(this.coupon, age, isFirst);
    this.applied = c ? { code: c.code, percentage: c.percentage } : null;
    this.couponMsg = c ? '' : 'Cupón inválido o no aplicable (los cupones de +50 requieren esa edad).';
  }
  private calcAge(birth: string): number {
    const d = new Date(birth), t = new Date();
    let a = t.getFullYear() - d.getFullYear();
    if (t.getMonth() < d.getMonth() || (t.getMonth() === d.getMonth() && t.getDate() < d.getDate())) a--;
    return a;
  }

  async pay(): Promise<void> {
    const f = this.fn(); if (!f) return;
    this.busy = true; this.msg = '';
    try {
      const r = this.store.createPurchase({
        userId: this.auth.user()?.id ?? null, functionId: f.id,
        lines: this.cart.lines(), discount: this.discount(), creditUsed: this.creditUsed(), total: this.total(),
      });
      if (!r.ok || !r.purchase) { this.ok = false; this.msg = r.message; return; }
      this.purchase.set(r.purchase);
      this.cart.clear();
      this.auth.refresh();
      this.ok = true;
      this.msg = 'Tu entrada digital está lista.';
    } finally { this.busy = false; }
  }
  async download(p: Purchase): Promise<void> { await this.tickets.download(p); }
  title(): string { return this.movie()?.title ?? ''; }
  date(iso: string): string { return new Date(iso).toLocaleString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }); }
}

@Component({
  selector: 'app-my-tickets', standalone: true, imports: [RouterLink],
  template: `
    <section class="page">
      <div class="page-head"><div><div class="kicker">Tu boletería</div><h1>Mis entradas</h1></div>
        <a routerLink="/showtimes" class="ghost-btn">Comprar más →</a></div>
      @for (p of list(); track p.id) {
        <div class="card" style="margin-bottom:.8rem">
          <div class="card-title"><div><strong>{{ title(p) }}</strong>
              <p class="muted small" style="margin:.2rem 0">{{ date(p) }} · &#36;{{ p.total }}</p></div>
            <span class="chip {{ statusClass(p) }}">{{ statusLabel(p) }}</span></div>
          <div class="row">
            <a class="gold-btn small" [routerLink]="['/tickets', p.id]">Ver entrada y QR</a>
            <button class="ghost-btn small" (click)="download(p)">⬇ PDF</button>
            @if (p.status === 'completed') { <button class="danger" (click)="cancel(p)">Cancelar</button> }
          </div>
          @if (msg && selected === p.id) { <div class="alert {{ ok ? 'ok' : 'err' }}">{{ msg }}</div> }
        </div>
      } @empty { <p class="empty">Todavía no compraste entradas.</p> }
    </section>
  `,
})
export class MyTicketsComponent {
  readonly store = inject(StoreService); readonly auth = inject(AuthService);
  private readonly tickets = inject(TicketService);
  readonly list = computed(() => this.store.state().purchases.filter((p) => p.user_id === this.auth.user()?.id));
  msg = ''; ok = false; selected = '';

  title(p: Purchase): string { const f = this.store.func(p.function_id); return f ? this.store.movie(f.movie_id)?.title ?? '' : 'Película'; }
  date(p: Purchase): string { const f = this.store.func(p.function_id); return f ? new Date(f.start_time).toLocaleString('es-AR') : new Date(p.created_at).toLocaleString('es-AR'); }
  statusLabel(p: Purchase): string { return p.status === 'completed' ? 'Vigente' : p.status === 'cancelled' ? 'Cancelada' : 'Cancelada por cine'; }
  statusClass(p: Purchase): string { return p.status === 'completed' ? 'green' : 'red'; }
  cancel(p: Purchase): void {
    const u = this.auth.user(); if (!u) return;
    const r = this.store.cancelPurchase(p.id, u.id);
    this.ok = r.ok; this.msg = r.message; this.selected = p.id;
    this.auth.refresh();
  }
  async download(p: Purchase): Promise<void> { await this.tickets.download(p); }
}

@Component({
  selector: 'app-ticket-detail', standalone: true, imports: [RouterLink],
  template: `
    @if (p(); as purchase) {
      <section class="page narrow">
        <a routerLink="/mytickets" class="link-btn">← Mis entradas</a>
        <div class="card" style="margin-top:1rem; text-align:center">
          <div class="kicker">Entrada digital</div><h1>{{ title() }}</h1>
          <p class="muted">{{ date() }}</p>
          @if (fn(); as f) { <p class="chip">{{ f.room }} · {{ f.format }} · {{ f.language }}</p> }
          <div class="row" style="justify-content:center; margin:.8rem 0">
            @for (it of entries(purchase); track it.id) { <span class="chip gold">{{ it.seat_label }}</span> }
          </div>
          @if (movie()?.age_rating) { <div class="alert err">Película +{{ movie()?.age_rating }}: debe ir un adulto.</div> }
          <img [src]="qrUrl()" style="width:220px; margin:1rem auto; background:#fff; padding:12px; border-radius:12px" alt="QR de la entrada" />
          <p class="small muted">Presentá este QR al ingresar y para retirar el candy. Deja de funcionar una vez validado.</p>
          <div class="row" style="justify-content:center">
            <button class="btn" (click)="download(purchase)">⬇ Descargar PDF</button>
            <a routerLink="/mytickets" class="ghost-btn">Volver</a>
          </div>
          <div class="row" style="justify-content:center; margin-top:.8rem">
            <span class="chip {{ purchase.entry_validated ? 'green' : '' }}">Ingreso {{ purchase.entry_validated ? 'validado' : 'pendiente' }}</span>
            <span class="chip {{ purchase.candy_delivered ? 'green' : '' }}">Candy {{ purchase.candy_delivered ? 'entregado' : 'pendiente' }}</span>
          </div>
        </div>
      </section>
    } @else { <p class="page empty">Entrada no encontrada.</p> }
  `,
})
export class TicketDetailComponent {
  readonly store = inject(StoreService); private readonly tickets = inject(TicketService);
  private readonly route = inject(ActivatedRoute);
  readonly p = computed(() => this.store.state().purchases.find((x) => x.id === this.route.snapshot.paramMap.get('id')));
  readonly fn = computed(() => { const p = this.p(); return p ? this.store.func(p.function_id) : undefined; });
  readonly movie = computed(() => { const f = this.fn(); return f ? this.store.movie(f.movie_id) : undefined; });
  readonly qrUrl = signal('');
  constructor() {
    effect(() => {
      const p = this.p();
      if (p) void this.tickets.qrDataUrl(p).then((url) => this.qrUrl.set(url));
    });
  }
  entries(p: Purchase) { return p.items.filter((i) => i.type === 'entry'); }
  title(): string { return this.movie()?.title ?? ''; }
  date(): string { const f = this.fn(); return f ? new Date(f.start_time).toLocaleString('es-AR') : ''; }
  async download(p: Purchase): Promise<void> { await this.tickets.download(p); }
}
