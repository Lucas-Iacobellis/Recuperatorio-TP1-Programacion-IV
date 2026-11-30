import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { StoreService } from '../../core/services/store.service';
import { CartService } from '../../core/services/cart.service';

@Component({
  selector: 'app-candy', standalone: true, imports: [RouterLink],
  template: `
    <section class="page">
      <div class="page-head"><div><div class="kicker">Para disfrutar durante la película</div><h1>Candy Bar</h1></div>
        <a routerLink="/checkout" class="gold-btn small">Ir a pagar (&#36;{{ cart.total() }}) →</a>
        <button class="btn small" (click)="cart.clear()" style="margin-left:.5rem">Vaciar carrito</button></div>
      @if (!cart.seats().length) { <div class="alert err">Primero <a routerLink="/showtimes" class="link-btn">elegí una función y tus butacas</a>; después podés sumar candy.</div> }
      @for (combo of combos(); track combo.id) {
        <div class="card" style="border-color:var(--gold); margin-bottom:1rem">
          <div class="card-title"><div><span class="chip gold">COMBO DESTACADO</span><h3 style="margin-top:.4rem">{{ combo.name }}</h3></div><b class="rating">&#36;{{ combo.price }}</b></div>
          <p class="muted small">{{ combo.description }}</p>
          <button class="btn small" (click)="cart.addCombo(combo)">Agregar al carrito</button>
        </div>
      }
      @for (cat of categories(); track cat) {
        <h2 style="margin-top:1.4rem">{{ cat }}</h2>
        <div class="grid g4">
          @for (p of byCategory(cat); track p.id) {
            <div class="card">
              <img [src]="p.image_url" [alt]="p.name" style="width:100%; height:110px; object-fit:cover; border-radius:9px" />
              <h3 style="margin:.6rem 0 .2rem; font-size:1rem">{{ p.name }}</h3>
              <div class="row" style="justify-content:space-between"><b class="rating">&#36;{{ p.price }}</b>
                <button class="ghost-btn small" (click)="cart.decreaseProduct(p.id)" [disabled]="productCount(p.id) === 0" [attr.aria-label]="'Quitar ' + p.name">-</button>
                <button class="btn small" (click)="cart.addProduct(p)" [attr.aria-label]="'Agregar ' + p.name">+</button>
                <span class="ghost-btn small" style="margin-left:.3rem">{{ productCount(p.id) }}</span>
              </div>
            </div>
          }
        </div>
      }
    </section>
  `,
})
export class CandyComponent {
  readonly store = inject(StoreService);
  readonly cart = inject(CartService);
  readonly products = computed(() => this.store.state().products.filter((p) => p.active));
  readonly combos = computed(() => this.store.state().combos.filter((c) => c.active));
  readonly categories = computed(() => [...new Set(this.products().map((p) => p.category))]);
  byCategory(cat: string) { return this.products().filter((p) => p.category === cat); }
  productCount(pid: string): number {
    const l = this.cart.lines().find((l) => l.kind === 'product' && l.id === pid);
    return l ? l.quantity : 0;
  }
}
