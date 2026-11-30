import { Injectable, computed, signal } from '@angular/core';
import { CartLine, Combo, CandyProduct } from '../models';

@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly _lines = signal<CartLine[]>([]);
  readonly lines = this._lines.asReadonly();
  readonly functionId = signal<string | null>(null);
  readonly total = computed(() => this._lines().reduce((s, l) => s + l.price * l.quantity, 0));
  readonly count = computed(() => this._lines().reduce((s, l) => s + l.quantity, 0));
  readonly seats = computed(() => this._lines().filter((l) => l.kind === 'seat'));

  addSeat(line: CartLine, functionId: string): void {
    if (this._lines().some((l) => l.id === line.id)) return;
    this.functionId.set(functionId);
    this._lines.update((ls) => [...ls, line]);
  }

  addProduct(p: CandyProduct): void {
    this._lines.update((ls) => {
      const found = ls.find((l) => l.kind === 'product' && l.id === p.id);
      if (found) return ls.map((l) => l === found ? { ...l, quantity: l.quantity + 1 } : l);
      return [...ls, { kind: 'product', id: p.id, label: p.name, price: p.price, quantity: 1 }];
    });
  }

  addCombo(c: Combo): void {
    this._lines.update((ls) => {
      const found = ls.find((l) => l.kind === 'combo' && l.id === c.id);
      if (found) return ls.map((l) => l === found ? { ...l, quantity: l.quantity + 1 } : l);
      return [...ls, { kind: 'combo', id: c.id, label: c.name, price: c.price, quantity: 1 }];
    });
  }

  decreaseProduct(id: string): void {
    this._lines.update((ls) => {
      const found = ls.find((l) => l.kind === 'product' && l.id === id);
      if (!found) return ls;
      if (found.quantity === 1) return ls.filter((l) => l !== found);
      return ls.map((l) => l === found ? { ...l, quantity: l.quantity - 1 } : l);
    });
  }

  remove(id: string): void {
    this._lines.update((ls) => ls.filter((l) => l.id !== id));
  }

  removeSeats(): void {
    this._lines.update((ls) => ls.filter((l) => l.kind !== 'seat'));
  }

  clear(): void {
    this._lines.set([]);
    this.functionId.set(null);
  }
}
