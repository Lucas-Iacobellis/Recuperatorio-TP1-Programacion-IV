import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './core/services/auth.service';
import { CartService } from './core/services/cart.service';
import { NotificationService } from './core/services/notification.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <header class="topbar">
      <div class="topbar-inner">
        <a routerLink="/home" class="logo"><span class="logo-mark">▶</span> CINE<span class="logo-accent">RECUPERATORIO</span></a>
        <nav class="main-nav" aria-label="Navegación principal">
          <a routerLink="/home" routerLinkActive="on" [routerLinkActiveOptions]="{exact:true}">Inicio</a>
          <a routerLink="/movies" routerLinkActive="on">Cartelera</a>
          <a routerLink="/showtimes" routerLinkActive="on">Funciones</a>
          <a routerLink="/candy" routerLinkActive="on">Candy</a>
          <a routerLink="/upcoming" routerLinkActive="on">Próximamente</a>
          @if (auth.isAuthenticated()) {
            <a routerLink="/mytickets" routerLinkActive="on">Mis entradas</a>
            <a routerLink="/profile" routerLinkActive="on">Mi perfil</a>
            @if (auth.can('reports') || auth.can('validation')) { <a routerLink="/admin" routerLinkActive="on">Admin</a> }
          }
        </nav>
        <div class="top-actions">
          @if (auth.isAuthenticated()) {
            <button class="icon-btn" (click)="toggleNotifs()" title="Notificaciones">🔔 @if (notif.unread()) { <b class="dot">{{ notif.unread() }}</b> }</button>
            <a routerLink="/checkout" class="icon-btn" title="Carrito">🛒 @if (cart.count()) { <b class="dot">{{ cart.count() }}</b> }</a>
            <button class="ghost-btn" (click)="logout()">Salir</button>
          } @else {
            <a routerLink="/login" class="ghost-btn">Ingresar</a>
            <a routerLink="/register" class="gold-btn small">Registrarse</a>
          }
        </div>
      </div>
      @if (showNotifs) {
        <div class="notif-panel">
          <div class="notif-head"><strong>Notificaciones</strong>
            <div><button class="link-btn" (click)="notif.requestPermission()">Activar push</button>
            <button class="link-btn" (click)="notif.markAllRead()">Marcar leídas</button></div>
          </div>
          @for (n of notif.mine(); track n.id) {
            <a class="notif-item {{ n.read ? '' : 'unread' }}" [routerLink]="n.link || '/home'" (click)="showNotifs=false">
              <span>{{ n.title }}</span><small>{{ n.body }}</small>
            </a>
          } @empty { <p class="muted pad">No tenés notificaciones.</p> }
        </div>
      }
    </header>

    <main><router-outlet /></main>

    <footer class="footer">
      <span>Recuperatorio TP1 Programacion IV</span>
    </footer>
  `,
})
export class AppComponent {
  readonly auth = inject(AuthService);
  readonly cart = inject(CartService);
  readonly notif = inject(NotificationService);
  private readonly router = inject(Router);
  showNotifs = false;

  toggleNotifs(): void { this.showNotifs = !this.showNotifs; }

  async logout(): Promise<void> {
    await this.auth.logout();
    this.showNotifs = false;
    await this.router.navigateByUrl('/home');
  }
}
