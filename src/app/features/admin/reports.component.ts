import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import jsPDF from 'jspdf';
import { StoreService } from '../../core/services/store.service';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-admin-reports', standalone: true, imports: [FormsModule],
  template: `
    <div>
      <div class="kicker">Decisiones con datos</div><h1>Reportes</h1>
      <div class="card" style="margin-top:1rem">
        <div class="row"><label class="field" style="margin:0"><span>Fecha</span><input type="date" [ngModel]="date()" (ngModelChange)="date.set($event)" /></label>
          <button class="ghost-btn" (click)="today()">Hoy</button></div>
        <div class="grid g2" style="margin-top:.8rem">
          <div class="stat"><b>&#36;{{ report().revenue }}</b><span>Facturación del día</span></div>
          <div class="stat"><b>{{ report().tickets }}</b><span>Entradas vendidas</span></div>
        </div>
        <div class="row" style="margin-top:1rem">
          <button class="btn small" (click)="pdf()">⬇ Exportar PDF</button>
          <button class="ghost-btn small" (click)="excel()">⬇ Exportar Excel</button>
        </div>
      </div>
      <div class="grid g2" style="margin-top:1.2rem">
        <div class="card">
          <div class="card-title"><h3>Películas más vistas</h3>
            <select [ngModel]="period()" (ngModelChange)="period.set($event)" style="width:130px"><option value="week">Por semana</option><option value="month">Por mes</option></select></div>
          @for (m of movies(); track m.title) {
            <div class="bar-row"><span>{{ m.title }}</span><div class="bar-bg"><div class="bar-fill" [style.width.%]="pct(m.tickets)"></div></div><b>{{ m.tickets }}</b></div>
          } @empty { <p class="empty">Sin ventas todavía.</p> }
          @if (movies().length) { <p class="small muted">{{ period() === 'week' ? movies()[0].week : movies()[0].month }}</p> }
        </div>
        <div class="card">
          <h3>Producto del candy más vendido</h3>
          @for (c of candy(); track c.name) {
            <div class="bar-row"><span>{{ c.name }}</span><div class="bar-bg"><div class="bar-fill" [style.width.%]="pctCandy(c.sold)"></div></div><b>{{ c.sold }}</b></div>
          } @empty { <p class="empty">Sin ventas de candy.</p> }
        </div>
      </div>
    </div>
  `,
})
export class AdminReportsComponent {
  readonly store = inject(StoreService);
  date = signal(new Date().toISOString().slice(0, 10)); period = signal<'week' | 'month'>('week');
  readonly report = computed(() => this.store.dailyReport(this.date()));
  readonly movies = computed(() => this.store.topMovies().slice(0, 8));
  readonly candy = computed(() => this.store.topCandy().slice(0, 8));
  today(): void { this.date.set(new Date().toISOString().slice(0, 10)); }
  pct(n: number): number { const max = Math.max(1, ...this.movies().map((m) => m.tickets)); return Math.round(n / max * 100); }
  pctCandy(n: number): number { const max = Math.max(1, ...this.candy().map((c) => c.sold)); return Math.round(n / max * 100); }

  pdf(): void {
    const doc = new jsPDF();
    doc.setFillColor(16, 24, 40); doc.rect(0, 0, 595, 90, 'F');
    doc.setTextColor(255, 200, 87); doc.setFontSize(22); doc.text('CINE RECUPERATORIO', 40, 50);
    doc.setTextColor(16, 24, 40); doc.setFontSize(13);
    doc.text(`Reporte de facturacion - ${this.date}`, 40, 130);
    doc.text(`Facturacion: $${this.report().revenue}`, 40, 160);
    doc.text(`Entradas vendidas: ${this.report().tickets}`, 40, 180);
    let y = 215;
    doc.setFontSize(11); doc.text('Películas más vistas:', 40, y); y += 20;
    for (const m of this.movies()) { doc.text(`${m.title} - ${m.tickets} entradas (${m.week} / ${m.month})`, 50, y); y += 16; }
    y += 12; doc.text('Candy más vendido:', 40, y); y += 20;
    for (const c of this.candy()) { doc.text(`${c.name} - ${c.sold} unidades`, 50, y); y += 16; }
    doc.save(`REPORTE_${this.date}_${this.date}.pdf`);
  }

  excel(): void {
    const rows = [
      ['CINE RECUPERATORIO', 'Reporte de facturación'],
      ['Fecha', this.date], ['Facturación', this.report().revenue], ['Entradas vendidas', this.report().tickets],
      [], ['Película', 'Entradas', 'Semana', 'Mes'],
      ...this.movies().map((m) => [m.title, m.tickets, m.week, m.month]),
      [], ['Producto candy', 'Unidades'], ...this.candy().map((c) => [c.name, c.sold]),
    ];
    const html = `<html><head><meta charset="utf-8"></head><body><table border="1">${rows.map((r) => `<tr>${r.map((c) => `<td>${c ?? ''}</td>`).join('')}</tr>`).join('')}</table></body></html>`;
    const blob = new Blob(['\ufeff', html], { type: 'application/vnd.ms-excel' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `REPORTE_${this.date}.xls`; a.click();
    URL.revokeObjectURL(url);
  }
}

@Component({
  selector: 'app-admin-proposals', standalone: true, imports: [FormsModule],
  template: `
    <div>
      <div class="kicker">Escuchamos a la gente</div><h1>Propuestas de películas</h1>
      @for (p of proposals(); track p.id) {
        <div class="card" style="margin-bottom:.8rem">
          <div class="card-title"><div><strong>{{ p.title }}</strong><p class="small muted" style="margin:.15rem 0">{{ p.user_email }} · {{ date(p.created_at) }}</p></div>
            <span class="chip {{ p.status === 'pending' ? 'gold' : p.status === 'accepted' ? 'green' : 'red' }}">{{ p.status }}</span></div>
          <p class="small">{{ p.description }}</p>
          <p class="small muted"><b>¿Por qué?</b> {{ p.reason }}</p>
          @if (p.status === 'pending') {
            <div class="row"><button class="btn small" (click)="accept(p.id)">Aceptar y crear película</button>
              <button class="danger" (click)="reject(p.id)">Rechazar</button></div>
          }
          @if (accepted === p.id) {
            <div class="card" style="margin-top:.8rem; border-color:var(--gold)">
              <h3>Formulario de alta (datos precargados)</h3>
              <label class="field"><span>Título</span><input [(ngModel)]="newMovie.title" /></label>
              <label class="field"><span>Sinopsis</span><textarea [(ngModel)]="newMovie.synopsis" rows="2"></textarea></label>
              <label class="field"><span>Explicación del proponente</span><textarea [(ngModel)]="newMovie.reason" rows="2"></textarea></label>
              <div class="grid g2"><label class="field"><span>Duración</span><input type="number" [(ngModel)]="newMovie.duration" /></label>
                <label class="field"><span>Precio</span><input type="number" [(ngModel)]="newMovie.price" /></label></div>
              <button class="btn small" (click)="createMovie()">Crear película en cartelera</button>
              @if (msg) { <div class="alert ok">{{ msg }}</div> }
            </div>
          }
        </div>
      } @empty { <p class="empty">No hay propuestas.</p> }
    </div>
  `,
})
export class AdminProposalsComponent {
  readonly store = inject(StoreService); private readonly auth = inject(AuthService);
  readonly proposals = computed(() => this.store.state().proposals);
  accepted = ''; msg = '';
  newMovie = { title: '', synopsis: '', reason: '', duration: 110, price: 5000 };
  accept(id: string): void {
    this.store.decideProposal(id, 'accepted', this.auth.user()?.id);
    const p = this.proposals().find((x) => x.id === id);
    this.accepted = id;
    this.newMovie = { title: p?.title ?? '', synopsis: p?.description ?? '', reason: p?.reason ?? '', duration: 110, price: 5000 };
  }
  reject(id: string): void { this.store.decideProposal(id, 'rejected', this.auth.user()?.id); }
  createMovie(): void {
    this.store.createMovie({
      title: this.newMovie.title, synopsis: `${this.newMovie.synopsis}\n\nSugerencia del público: ${this.newMovie.reason}`,
      image_url: 'https://images.unsplash.com/photo-1440404653325-ab127d49abc1?w=600',
      duration_min: Number(this.newMovie.duration), age_rating: null, genres: ['Propuesta del público'],
      price: Number(this.newMovie.price), preventa_price: Math.round(Number(this.newMovie.price) * 0.7),
      preventa_enabled: true, release_date: null, is_upcoming: false,
    }, this.auth.user()?.id);
    this.msg = 'Película creada y lista para programar funciones.'; this.accepted = '';
  }
  date(iso: string): string { return new Date(iso).toLocaleDateString('es-AR'); }
}

@Component({
  selector: 'app-admin-waitlist', standalone: true,
  template: `
    <div>
      <div class="kicker">Funciones agotadas</div><h1>Lista de espera</h1>
      <p class="muted small">Al liberarse butacas se avisa al primero; tiene 15 minutos para comprar antes de pasar al siguiente.</p>
      @for (g of groups(); track g.id) {
        <div class="card" style="margin-top:1rem">
          <div class="card-title"><div><strong>{{ g.title }}</strong><p class="small muted" style="margin:.15rem 0">{{ g.when }}</p></div>
            <span class="chip gold">{{ g.entries.length }} en espera</span></div>
          <table><thead><tr><th>#</th><th>Usuario</th><th>Estado</th><th>Notificado</th></tr></thead><tbody>
            @for (w of g.entries; track w.id) {
              <tr><td>{{ w.position }}</td><td>{{ w.user_name }}</td>
                <td><span class="chip {{ w.status === 'notified' ? 'gold' : w.status === 'expired' ? 'red' : '' }}">{{ w.status }}</span></td>
                <td>{{ w.expires_at ? date(w.expires_at) : '—' }}</td></tr>
            }
          </tbody></table>
        </div>
      } @empty { <p class="empty">No hay listas de espera activas.</p> }
    </div>
  `,
})
export class AdminWaitlistComponent {
  readonly store = inject(StoreService);
  readonly groups = computed(() => {
    const list = this.store.state().waitlists;
    return [...new Set(list.map((w) => w.function_id))].map((id) => {
      const f = this.store.func(id);
      return {
        id, title: f ? this.store.movie(f.movie_id)?.title ?? 'Película' : 'Función',
        when: f ? new Date(f.start_time).toLocaleString('es-AR') : '',
        entries: list.filter((w) => w.function_id === id).sort((a, b) => a.position - b.position),
      };
    });
  });
  date(iso: string): string { return new Date(iso).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }); }
}
