import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { getSupabaseClient } from '../../../environments/environment';
import { StoreService } from '../../core/services/store.service';
import { AuthService } from '../../core/services/auth.service';
import { Movie, MovieFunction, CandyProduct } from '../../core/models';

@Component({
  selector: 'app-admin-movies', standalone: true, imports: [FormsModule],
  template: `
    <div>
      <div class="kicker">Catálogo</div><h1>Películas</h1>
      <div class="split" style="margin-top:1rem">
        <div class="card">
          <h3>Cartelera actual</h3>
          @for (m of movies(); track m.id) {
            <div class="row" style="justify-content:space-between; border-bottom:1px solid var(--line); padding:.5rem 0">
              <div><strong>{{ m.title }}</strong><p class="small muted" style="margin:.1rem 0">{{ m.genres.join(', ') }} · {{ m.duration_min }} min · &#36;{{ m.price }}</p></div>
              <div class="row">
                @if (m.is_upcoming) { <button class="ghost-btn small" (click)="release(m.id)">Habilitar venta</button> }
                <span class="chip {{ m.is_upcoming ? 'gold' : 'green' }}">{{ m.is_upcoming ? 'Próximamente' : 'En cartelera' }}</span>
                <button class="ghost-btn small" (click)="editMovie(m)">Modificar</button>
                <button class="danger" (click)="deleteMovie(m.id)">Eliminar</button>
              </div>
            </div>
          }
        </div>
        <div class="card">
          <h3>Nueva película</h3>
          <label class="field"><span>Título</span><input [(ngModel)]="f.title" /></label>
          <label class="field"><span>Sinopsis</span><textarea [(ngModel)]="f.synopsis" rows="2"></textarea></label>
          <label class="field"><span>Duración (minutos)</span><input type="number" [(ngModel)]="f.duration" /></label>
          <label class="field"><span>Géneros (separados por coma)</span><input [(ngModel)]="f.genres" placeholder="Acción, Drama" /></label>
          <div class="grid g2">
            <label class="field"><span>Restricción de edad</span><select [(ngModel)]="f.age">
              <option [ngValue]="null">Sin restricción</option><option [ngValue]="13">+13</option><option [ngValue]="18">+18</option></select></label>
            <label class="field"><span>Precio normal</span><input type="number" [(ngModel)]="f.price" /></label>
          </div>
          <label class="check"><input type="checkbox" [(ngModel)]="f.preventa" /> Preventa configurada</label>
          <div class="grid g2">
            <label class="field"><span>Precio preventa</span><input type="number" [(ngModel)]="f.preventaPrice" /></label>
            <label class="field"><span>Fecha de estreno</span><input type="date" [(ngModel)]="f.release" /></label>
          </div>
          <label class="check"><input type="checkbox" [(ngModel)]="f.upcoming" /> Mostrar en "Próximamente"</label>
          <label class="field"><span>Póster (imagen)</span><input type="file" accept="image/*" (change)="onFile($event)" /></label>
          @if (image) { <img [src]="image" style="max-height:90px; border-radius:8px; margin-bottom:.5rem" alt="Vista previa" /> }
          @if (msg) { <div class="alert {{ ok ? 'ok' : 'err' }}">{{ msg }}</div> }
          <button class="btn" (click)="saveMovie()">{{ editingMovieId() ? 'Guardar cambios' : 'Crear película' }}</button>
          @if (editingMovieId()) { <button class="ghost-btn small" (click)="cancelEditMovie()" style="margin-left:.5rem">Cancelar</button> }
        </div>
      </div>
    </div>
  `,
})
export class AdminMoviesComponent {
  readonly store = inject(StoreService); private readonly auth = inject(AuthService);
  readonly movies = computed(() => this.store.movies());
  readonly editingMovieId = signal<string | null>(null);
  image = ''; msg = ''; ok = false;
  f = { title: '', synopsis: '', duration: 120, genres: '', age: null as number | null, price: 5000, preventa: true, preventaPrice: 3500, release: '', upcoming: false };

  async onFile(ev: Event): Promise<void> {
    const file = (ev.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const sb = getSupabaseClient();
    if (sb) {
      const path = `posters/${Date.now()}-${file.name}`;
      const { error } = await sb.storage.from('posters').upload(path, file, { upsert: true });
      if (error) { this.msg = 'Error subiendo póster: ' + error.message; this.ok = false; return; }
      this.image = sb.storage.from('posters').getPublicUrl(path).data.publicUrl;
    } else {
      const reader = new FileReader();
      reader.onload = () => { this.image = String(reader.result); };
      reader.readAsDataURL(file);
    }
  }

  create(): void {
    if (!this.f.title.trim()) { this.msg = 'Ingresá un título.'; this.ok = false; return; }
    this.store.createMovie({
      title: this.f.title, synopsis: this.f.synopsis,
      image_url: this.image || 'https://images.unsplash.com/photo-1440404653325-ab127d49abc1?w=600',
      duration_min: Number(this.f.duration) || 100, age_rating: this.f.age,
      genres: this.f.genres.split(',').map((g) => g.trim()).filter(Boolean),
      price: Number(this.f.price) || 5000, preventa_price: Number(this.f.preventaPrice) || 3500,
      preventa_enabled: this.f.preventa,
      release_date: this.f.release ? new Date(this.f.release).toISOString() : null,
      is_upcoming: this.f.upcoming,
    }, this.auth.user()?.id);
    this.ok = true; this.msg = `Se creó "${this.f.title}".`;
    this.f = { title: '', synopsis: '', duration: 120, genres: '', age: null, price: 5000, preventa: true, preventaPrice: 3500, release: '', upcoming: false };
    this.image = '';
  }
  release(id: string): void { this.store.releaseMovie(id); this.ok = true; this.msg = 'Venta habilitada y alertas enviadas.'; }
  deleteMovie(id: string): void { this.store.deleteMovie(id); this.ok = true; this.msg = 'Película eliminada.'; }
  editMovie(m: Movie): void {
    this.f = {
      title: m.title, synopsis: m.synopsis, duration: m.duration_min, genres: m.genres.join(', '), age: m.age_rating,
      price: m.price, preventa: m.preventa_enabled, preventaPrice: m.preventa_price,
      release: m.release_date ? m.release_date.slice(0, 10) : '', upcoming: m.is_upcoming,
    };
    this.editingMovieId.set(m.id);
  }
  cancelEditMovie(): void { this.editingMovieId.set(null); this.f = { title: '', synopsis: '', duration: 120, genres: '', age: null, price: 5000, preventa: true, preventaPrice: 3500, release: '', upcoming: false }; }
  saveMovie(): void {
    if (this.editingMovieId()) {
      this.store.updateMovie(this.editingMovieId()!, {
        title: this.f.title, synopsis: this.f.synopsis, duration_min: Number(this.f.duration) || 100,
        age_rating: this.f.age, genres: this.f.genres.split(',').map((g) => g.trim()).filter(Boolean),
        price: Number(this.f.price) || 5000, preventa_price: Number(this.f.preventaPrice) || 3500,
        preventa_enabled: this.f.preventa,
        release_date: this.f.release ? new Date(this.f.release).toISOString() : null,
        is_upcoming: this.f.upcoming,
      }, this.auth.user()?.id);
      this.editingMovieId.set(null);
      this.f = { title: '', synopsis: '', duration: 120, genres: '', age: null, price: 5000, preventa: true, preventaPrice: 3500, release: '', upcoming: false };
      this.msg = 'Película actualizada.';
    } else {
      this.create();
    }
  }
}

@Component({
  selector: 'app-admin-functions', standalone: true, imports: [FormsModule],
  template: `
    <div>
      <div class="kicker">Programación</div><h1>Funciones y salas</h1>
      <p class="muted small">La sala se asigna automáticamente: nunca dos funciones se solapan y siempre hay 30 minutos entre una y otra.</p>
      <div class="split" style="margin-top:1rem">
        <div class="card">
          <h3>Funciones programadas</h3>
          @for (f of functions(); track f.id) {
            <div class="row" style="justify-content:space-between; border-bottom:1px solid var(--line); padding:.5rem 0">
              <div><strong>{{ title(f.movie_id) }}</strong>
                <p class="small muted" style="margin:.15rem 0">{{ date(f.start_time) }} · {{ f.room }} · {{ f.format }} · {{ f.language }} · &#36;{{ f.price_base }}</p></div>
              @if (f.status === 'scheduled') {
                <button class="ghost-btn small" (click)="editFunction(f)">Modificar</button>
                <button class="danger" (click)="cancel(f.id)">Cancelar función</button>
              } @else { <span class="chip red">Cancelada</span> }
            </div>
          } @empty { <p class="empty">No hay funciones.</p> }
          @if (msg) { <div class="alert {{ ok ? 'ok' : 'err' }}">{{ msg }}</div> }
        </div>
        <div class="card">
          <h3>Nueva función</h3>
          <label class="field"><span>Película</span><select [(ngModel)]="movieId">
            @for (m of movies(); track m.id) { <option [value]="m.id">{{ m.title }}</option> }</select></label>
          <label class="field"><span>Fecha y hora (ingreso rápido)</span><input type="datetime-local" [(ngModel)]="start" /></label>
          <div class="grid g2">
            <label class="field"><span>Formato</span><select [(ngModel)]="format"><option>2D</option><option>3D</option><option>4D</option><option>5D</option></select></label>
            <label class="field"><span>Idioma</span><select [(ngModel)]="language"><option>castellano</option><option>subtitulada</option></select></label>
          </div>
          <label class="field"><span>Precio base</span><input type="number" [(ngModel)]="price" /></label>
          <button class="btn" (click)="saveFunction()">{{ editingFunctionId() ? 'Guardar cambios' : 'Crear y asignar sala' }}</button>
          @if (editingFunctionId()) { <button class="ghost-btn small" (click)="cancelEditFunction()" style="margin-left:.5rem">Cancelar</button> }
          <p class="small muted" style="margin-top:.6rem">Se generan 532 butacas por sala: filas A–T, bloques 4/20/4; J y K adaptadas; R, S y T VIP.</p>
        </div>
      </div>
    </div>
  `,
})
export class AdminFunctionsComponent {
  readonly store = inject(StoreService); private readonly auth = inject(AuthService);
  readonly functions = computed(() => this.store.functions()); readonly movies = computed(() => this.store.movies());
  readonly editingFunctionId = signal<string | null>(null);
  movieId = ''; start = ''; format: '2D' | '3D' | '4D' | '5D' = '2D'; language: 'castellano' | 'subtitulada' = 'castellano'; price = 5000;
  msg = ''; ok = false;

  title(id: string): string { return this.store.movie(id)?.title ?? '—'; }
  date(iso: string): string { return new Date(iso).toLocaleString('es-AR', { weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }); }
  editFunction(f: MovieFunction): void {
    this.movieId = f.movie_id;
    this.start = f.start_time.slice(0, 16);
    this.format = f.format;
    this.language = f.language;
    this.price = f.price_base;
    this.editingFunctionId.set(f.id);
  }
  cancelEditFunction(): void {
    this.editingFunctionId.set(null);
    this.movieId = ''; this.start = ''; this.format = '2D'; this.language = 'castellano'; this.price = 5000;
    const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(18, 0, 0, 0);
    this.start = this.toLocal(d);
  }
  saveFunction(): void {
    if (this.editingFunctionId()) {
      this.store.updateFunction(this.editingFunctionId()!, {
        movie_id: this.movieId, start_time: new Date(this.start).toISOString(),
        format: this.format, language: this.language, price_base: Number(this.price),
      }, this.auth.user()?.id);
      this.editingFunctionId.set(null);
      this.movieId = ''; this.start = ''; this.format = '2D'; this.language = 'castellano'; this.price = 5000;
      const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(18, 0, 0, 0);
      this.start = this.toLocal(d);
      this.msg = 'Función actualizada.';
    } else {
      this.create();
    }
  }
  create(): void {
    if (!this.movieId || !this.start) { this.msg = 'Elegí película y horario.'; this.ok = false; return; }
    const r = this.store.createFunction({ movieId: this.movieId, startTime: new Date(this.start).toISOString(), format: this.format, language: this.language, price: Number(this.price) }, this.auth.user()?.id);
    this.msg = r.message; this.ok = r.ok;
    const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(18, 0, 0, 0);
    this.start = this.toLocal(d);
  }
  async cancel(id: string): Promise<void> {
    const ok = await this.store.cancelFunctionByCinema(id, this.auth.user()?.id ?? '');
    this.msg = ok ? 'Función cancelada: se acreditó a todos los compradores y se liberaron las butacas.' : 'No se pudo cancelar.';
    this.ok = ok;
  }
  private toLocal(d: Date): string { return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}T${String(d.getHours()).padStart(2,'0')}:00`; }
}

@Component({
  selector: 'app-admin-products', standalone: true, imports: [FormsModule],
  template: `
    <div>
      <div class="kicker">Candy, combos y beneficios</div><h1>Productos y configuración</h1>
      <div class="grid g2" style="margin-top:1rem">
        <div class="card">
          <h3>Productos del candy</h3>
          @for (p of products(); track p.id) {
            <div class="row" style="justify-content:space-between; border-bottom:1px solid var(--line); padding:.4rem 0">
              <span>{{ p.name }} <small class="muted">· {{ p.category }}</small></span>
              <span class="row"><b>&#36;{{ p.price }}</b><button class="ghost-btn small" (click)="editProduct(p)">Modificar</button><button class="danger" (click)="deleteProduct(p.id)" style="margin-left:.4rem">Eliminar</button></span>
            </div>
          }
          <h4 style="margin-top:1rem">Nuevo producto</h4>
          <input [(ngModel)]="prod.name" placeholder="Nombre" style="margin-bottom:.4rem" />
          <div class="grid g2"><input [(ngModel)]="prod.category" placeholder="Categoría" /><input type="number" [(ngModel)]="prod.price" placeholder="Precio" /></div>
          <input [(ngModel)]="prod.image" placeholder="URL de imagen (opcional)" style="margin:.4rem 0" />
          <button class="btn small" (click)="saveProduct()">{{ editingProductId() ? 'Guardar cambios' : 'Agregar' }}</button>
          @if (editingProductId()) { <button class="ghost-btn small" (click)="cancelEditProduct()" style="margin-left:.4rem">Cancelar</button> }
        </div>
        <div>
          <div class="card">
            <h3>Combos especiales</h3>
            @for (c of combos(); track c.id) { <p class="small">{{ c.name }} — &#36;{{ c.price }}</p> }
            <input [(ngModel)]="combo.name" placeholder="Nombre del combo" style="margin-bottom:.4rem" />
            <input [(ngModel)]="combo.description" placeholder="Descripción" style="margin-bottom:.4rem" />
            <input type="number" [(ngModel)]="combo.price" placeholder="Precio fijo" style="margin-bottom:.4rem" />
            <button class="btn small" (click)="addCombo()">Agregar combo</button>
          </div>
          <div class="card" style="margin-top:1rem">
            <h3>Cupones</h3>
            @for (c of coupons(); track c.id) { <p class="small">{{ c.code }} — {{ c.percentage }}% ({{ c.target }})</p> }
            <div class="grid g2"><input [(ngModel)]="coupon.code" placeholder="CÓDIGO" /><input type="number" [(ngModel)]="coupon.percentage" placeholder="%" /></div>
            <select [(ngModel)]="coupon.target" style="margin:.4rem 0"><option value="first">Primera compra</option><option value="over50">Mayores de 50</option><option value="all">Todos</option></select>
            <button class="btn small" (click)="addCoupon()">Crear cupón</button>
          </div>
          <div class="card" style="margin-top:1rem">
            <h3>Recompensas por puntos</h3>
            @for (r of rewards(); track r.id) { <p class="small">{{ r.name }} — {{ r.points_cost }} pts</p> }
            <input [(ngModel)]="reward.name" placeholder="Nombre" style="margin-bottom:.4rem" />
            <div class="grid g2"><input type="number" [(ngModel)]="reward.cost" placeholder="Costo en puntos" />
              <select [(ngModel)]="reward.type"><option value="entry">Entrada</option><option value="candy">Candy</option></select></div>
            <button class="btn small" style="margin-top:.4rem" (click)="addReward()">Agregar recompensa</button>
          </div>
        </div>
      </div>
      @if (msg) { <div class="alert ok">{{ msg }}</div> }
    </div>
  `,
})
export class AdminProductsComponent {
  readonly store = inject(StoreService);
  readonly products = computed(() => this.store.state().products);
  readonly combos = computed(() => this.store.state().combos);
  readonly coupons = computed(() => this.store.state().coupons);
  readonly rewards = computed(() => this.store.state().rewards);
  readonly editingProductId = signal<string | null>(null);
  msg = '';
  prod = { name: '', category: 'Snacks', price: 0, image: '' };
  combo = { name: '', description: '', price: 0 };
  coupon = { code: '', percentage: 20, target: 'first' as 'first' | 'over50' | 'all' };
  reward = { name: '', cost: 500, type: 'entry' as 'entry' | 'candy' };
  editProduct(p: CandyProduct): void {
    this.prod = { name: p.name, category: p.category, price: p.price, image: p.image_url };
    this.editingProductId.set(p.id);
  }
  cancelEditProduct(): void { this.editingProductId.set(null); this.prod = { name: '', category: 'Snacks', price: 0, image: '' }; }
  saveProduct(): void {
    if (this.editingProductId()) {
      this.store.updateProduct(this.editingProductId()!, { name: this.prod.name, category: this.prod.category, price: Number(this.prod.price), image_url: this.prod.image });
      this.editingProductId.set(null);
      this.prod = { name: '', category: 'Snacks', price: 0, image: '' };
      this.msg = 'Producto actualizado.';
    } else {
      this.addProduct();
    }
  }
  addProduct(): void {
    if (!this.prod.name) return;
    this.store.addProduct({ name: this.prod.name, category: this.prod.category, price: Number(this.prod.price), image_url: this.prod.image, active: true });
    this.prod = { name: '', category: 'Snacks', price: 0, image: '' }; this.msg = 'Producto agregado.';
  }
  addCombo(): void {
    if (!this.combo.name) return;
    this.store.addCombo({ name: this.combo.name, description: this.combo.description, price: Number(this.combo.price), active: true });
    this.combo = { name: '', description: '', price: 0 }; this.msg = 'Combo agregado.';
  }
  addCoupon(): void {
    if (!this.coupon.code) return;
    this.store.addCoupon({ code: this.coupon.code.toUpperCase(), percentage: Number(this.coupon.percentage), target: this.coupon.target, active: true });
    this.coupon = { code: '', percentage: 20, target: 'first' }; this.msg = 'Cupón creado.';
  }
  addReward(): void {
    if (!this.reward.name) return;
    this.store.addReward({ name: this.reward.name, description: `Canje por ${this.reward.name}`, points_cost: Number(this.reward.cost), type: this.reward.type, active: true });
    this.reward = { name: '', cost: 500, type: 'entry' }; this.msg = 'Recompensa creada.';
  }
  deleteProduct(id: string): void { this.store.deleteProduct(id); this.msg = 'Producto eliminado.'; }
}
