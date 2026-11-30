import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { StoreService } from '../../core/services/store.service';
import { AuthService } from '../../core/services/auth.service';
import { NotificationService } from '../../core/services/notification.service';

@Component({
  selector: 'app-profile', standalone: true, imports: [RouterLink, FormsModule],
  template: `
    @if (user(); as u) {
      <section class="page">
        <div class="kicker">Mi cuenta</div><h1>Hola, {{ u.name }} 👋</h1>
        <div class="grid g4" style="margin-top:1rem">
          <div class="stat"><b>{{ u.points }}</b><span>Puntos de fidelización</span></div>
          <div class="stat"><b>&#36;{{ u.credits }}</b><span>Crédito disponible</span></div>
          <div class="stat"><b>{{ u.role }}</b><span>Rol</span></div>
          <div class="stat"><b>{{ waitlists().length }}</b><span>Listas de espera</span></div>
        </div>
        <div class="split" style="margin-top:1.2rem">
          <div>
            <div class="card">
              <div class="card-title"><h3>Canjear puntos</h3><span class="muted small">1 peso = 1 punto · no transferibles</span></div>
              @for (r of rewards(); track r.id) {
                <div class="row" style="justify-content:space-between; border-bottom:1px solid var(--line); padding:.5rem 0">
                  <div><strong>{{ r.name }}</strong><p class="small muted" style="margin:0">{{ r.description }}</p></div>
                  <div class="row"><span class="chip gold">{{ r.points_cost }} pts</span>
                    <button class="btn small" [disabled]="u.points < r.points_cost" (click)="redeem(r.id)">Canjear</button></div>
                </div>
              } @empty { <p class="empty">No hay recompensas configuradas.</p> }
              @if (msg) { <div class="alert {{ ok ? 'ok' : 'err' }}">{{ msg }}</div> }
            </div>
            <div class="card" style="margin-top:1rem">
              <h3>Historial de canjes</h3>
              @for (r of redemptions(); track r.id) {
                <div class="row" style="justify-content:space-between; border-bottom:1px solid var(--line); padding:.4rem 0">
                  <span>{{ r.reward_name }}</span><span class="muted small">{{ r.points_cost }} pts · {{ date(r.created_at) }}</span>
                </div>
              } @empty { <p class="empty">Todavía no canjeaste puntos.</p> }
            </div>
          </div>
          <div>
            <div class="card">
              <h3>Mis listas de espera</h3>
              @for (w of waitlists(); track w.id) {
                <div style="border-bottom:1px solid var(--line); padding:.5rem 0">
                  <div class="row" style="justify-content:space-between"><strong>{{ wTitle(w.function_id) }}</strong>
                    <span class="chip {{ w.status === 'notified' ? 'gold' : '' }}">#{{ w.position }}</span></div>
                  <p class="small muted" style="margin:.2rem 0">{{ w.status === 'notified' ? '¡Tenés 15 minutos para comprar!' : 'Esperando a que se libere una butaca' }}</p>
                  @if (w.status === 'notified') { <a routerLink="/showtimes" class="link-btn">Ir a comprar →</a> }
                  <button class="link-btn" (click)="leave(w.id)">Salir de la lista</button>
                </div>
              } @empty { <p class="empty">No estás anotado en ninguna lista de espera.</p> }
            </div>
            <div class="card" style="margin-top:1rem">
              <h3>Mis datos</h3>
              <label class="field"><span>Nombre</span><input [(ngModel)]="name" /></label>
              <label class="field"><span>Apellido</span><input [(ngModel)]="surname" /></label>
              @if (auth.isAdmin()) {
                <label class="field"><span>Cargo o Función</span><input [(ngModel)]="role" /></label>
              } @else {
                <p class="small muted" style="margin:.2rem 0">Cargo: {{ roleLabel(u.role) }}</p>
              }
              @if (auth.isAdmin()) {
                <button class="ghost-btn small" (click)="save()">Guardar cambios</button>
              }
            </div>
            <div class="card" style="margin-top:1rem">
              <h3>Notificaciones</h3>
              <p class="small muted">Recibí avisos de lista de espera, alertas de estrenos y cancelaciones.</p>
              <button class="ghost-btn small" (click)="notif.requestPermission()">{{ notif.enabled() ? '✔ Push activadas' : 'Activar notificaciones push' }}</button>
            </div>
            <div class="card" style="margin-top:1rem"><a routerLink="/mymovies" class="link-btn">🎞 Ver mis películas →</a></div>
          </div>
        </div>
      </section>
    } @else { <p class="page empty">Ingresá a tu cuenta para ver tu perfil.</p> }
  `,
})
export class ProfileComponent {
  readonly store = inject(StoreService); readonly auth = inject(AuthService);
  readonly notif = inject(NotificationService);
  readonly user = this.auth.user;
  readonly rewards = computed(() => this.store.state().rewards.filter((r) => r.active));
  readonly redemptions = computed(() => this.store.state().redemptions.filter((r) => r.user_id === this.auth.user()?.id));
  readonly waitlists = computed(() => this.store.waitlistFor(this.auth.user()?.id ?? ''));
  readonly name = signal(''); readonly surname = signal(''); readonly role = signal('');
  msg = ''; ok = false;

  constructor() {
    const u = this.auth.user();
    if (u) { this.name.set(u.name); this.surname.set(u.surname); this.role.set(u.role); }
  }
  redeem(id: string): void {
    const u = this.auth.user(); if (!u) return;
    const r = this.store.redeemReward(u.id, id);
    this.ok = r.ok; this.msg = r.message; this.auth.refresh();
  }
  leave(id: string): void { this.store.leaveWaitlist(id); }
  wTitle(fnId: string): string { const f = this.store.func(fnId); return f ? this.store.movie(f.movie_id)?.title ?? 'Película' : 'Película'; }
  date(iso: string): string { return new Date(iso).toLocaleDateString('es-AR'); }
  roleLabel(role: string): string { return role === 'employee' ? 'Empleado' : role === 'client' ? 'Cliente' : role; }
  save(): void {
    const u = this.auth.user(); if (!u) return;
    const patch: { name: string; surname: string; role?: string } = { name: this.name(), surname: this.surname() };
    if (this.auth.isAdmin()) { patch.role = this.role(); }
    this.auth.updateProfile(patch);
    this.msg = 'Datos actualizados.'; this.ok = true;
  }
}
