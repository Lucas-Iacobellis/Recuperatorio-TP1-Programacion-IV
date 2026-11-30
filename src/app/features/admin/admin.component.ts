import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { StoreService } from '../../core/services/store.service';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-admin-shell', standalone: true, imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="admin-layout">
      <aside class="admin-side card flat">
        <div class="kicker" style="padding:.5rem .7rem">Panel de control</div>
        <a routerLink="/admin/dashboard" routerLinkActive="on">📊 Resumen</a>
        @if (auth.can('catalog')) { <a routerLink="/admin/movies" routerLinkActive="on">🎞 Películas</a> }
        @if (auth.can('functions')) { <a routerLink="/admin/functions" routerLinkActive="on">🕒 Funciones y salas</a> }
        @if (auth.can('products')) { <a routerLink="/admin/products" routerLinkActive="on">🍿 Candy y combos</a> }
        @if (auth.can('reports')) { <a routerLink="/admin/reports" routerLinkActive="on">📈 Reportes</a> }
        @if (auth.can('proposals')) { <a routerLink="/admin/proposals" routerLinkActive="on">💡 Propuestas</a> }
        @if (auth.can('waitlist')) { <a routerLink="/admin/waitlist" routerLinkActive="on">⏳ Lista de espera</a> }
        @if (auth.can('roles')) { <a routerLink="/admin/roles" routerLinkActive="on">🔐 Roles y permisos</a> }
        @if (auth.can('validation')) { <a routerLink="/admin/validation" routerLinkActive="on">✔ Validar QR</a> }
        @if (auth.can('reports')) { <a routerLink="/admin/logs" routerLinkActive="on">📝 Log de actividad</a> }
        <a routerLink="/home">← Volver al sitio</a>
      </aside>
      <section><router-outlet /></section>
    </div>
  `,
})
export class AdminShellComponent {
  readonly auth = inject(AuthService);
}

@Component({
  selector: 'app-admin-dashboard', standalone: true, imports: [RouterLink],
  template: `
    <div>
      <div class="kicker">Resumen del día</div><h1>Panel de administración</h1>
      <div class="grid g4" style="margin-top:1rem">
        <div class="stat"><b>&#36;{{ today().revenue }}</b><span>Facturado hoy</span></div>
        <div class="stat"><b>{{ today().tickets }}</b><span>Entradas vendidas hoy</span></div>
        <div class="stat"><b>{{ activeFunctions() }}</b><span>Funciones programadas</span></div>
        <div class="stat"><b>{{ waiting() }}</b><span>Personas en espera</span></div>
      </div>
      <div class="grid g2" style="margin-top:1.2rem">
        <div class="card"><h3>Accesos rápidos</h3>
          <div class="row">
            @if (auth.can('catalog')) { <a class="ghost-btn" routerLink="/admin/movies">Películas</a> }
            @if (auth.can('functions')) { <a class="ghost-btn" routerLink="/admin/functions">Funciones</a> }
            @if (auth.can('reports')) { <a class="ghost-btn" routerLink="/admin/reports">Reportes</a> }
            @if (auth.can('roles')) { <a class="ghost-btn" routerLink="/admin/roles">Roles</a> }
          </div>
        </div>
        <div class="card"><h3>Última actividad</h3>
          @for (l of logs(); track l.id) { <p class="small muted" style="margin:.25rem 0">{{ time(l.created_at) }} · {{ l.user_name }} · {{ l.action }} {{ l.entity_type }}</p> }
          @empty { <p class="empty">Sin actividad registrada.</p> }
        </div>
      </div>
    </div>
  `,
})
export class AdminDashboardComponent {
  readonly store = inject(StoreService); readonly auth = inject(AuthService);
  readonly today = computed(() => this.store.dailyReport(new Date().toISOString()));
  readonly activeFunctions = computed(() => this.store.functions().filter((f) => f.status === 'scheduled' && new Date(f.start_time).getTime() > Date.now()).length);
  readonly waiting = computed(() => this.store.state().waitlists.filter((w) => w.status === 'waiting').length);
  readonly logs = computed(() => this.store.state().logs.slice(0, 6));
  time(iso: string): string { return new Date(iso).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); }
}
