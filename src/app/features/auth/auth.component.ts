import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <section class="page narrow">
      <div class="kicker">Bienvenido de nuevo</div>
      <h1>Iniciar sesión</h1>
      <div class="card" style="margin-top:1rem">
        <label class="field"><span>Correo electrónico</span><input type="email" [(ngModel)]="email" placeholder="vos&#64;email.com" /></label>
        <label class="field"><span>Contraseña</span><input type="password" [(ngModel)]="password" (keyup.enter)="login()" /></label>
        @if (error) { <div class="alert err">{{ error }}</div> }
        <button class="btn" style="width:100%" (click)="login()" [disabled]="busy">{{ busy ? 'Ingresando…' : 'Ingresar' }}</button>
        <p class="muted small center">¿No tenés cuenta? <a routerLink="/register" class="link-btn">Registrate</a></p>
      </div>
      <div class="card flat" style="margin-top:1rem">
        <h3>Cuentas de prueba</h3>
        <p class="small muted" style="margin:.2rem 0">Admin: <b>admin&#64;cine.com / admin123</b> · Empleado: <b>empleado&#64;cine.com / empleado123</b> · Cliente: <b>cliente&#64;cine.com / cliente123</b></p>
        <p class="small muted" style="margin:.2rem 0">También podés comprar como anónimo. Al registrarte recibés un cupón del 20% en tu primera compra.</p>
      </div>
    </section>
  `,
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  email = '';
  password = '';
  error = '';
  busy = false;

  async login(): Promise<void> {
    this.busy = true; this.error = '';
    const err = await this.auth.login(this.email, this.password);
    this.busy = false;
    if (err) { this.error = err; return; }
    const back = this.route.snapshot.queryParamMap.get('returnUrl') ?? '/home';
    await this.router.navigateByUrl(back);
  }
}

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <section class="page narrow">
      <div class="kicker">Sumate al club</div>
      <h1>Crear cuenta</h1>
      <p class="muted">Solo lo necesario: tus datos básicos para identificarte y darte beneficios. Nada invasivo.</p>
      <div class="card" style="margin-top:1rem">
        <div class="grid g2">
          <label class="field"><span>Nombre</span><input [(ngModel)]="data.name" /></label>
          <label class="field"><span>Apellido</span><input [(ngModel)]="data.surname" /></label>
        </div>
        <label class="field"><span>Correo electrónico</span><input type="email" [(ngModel)]="data.email" /></label>
        <label class="field"><span>Contraseña</span><input type="password" [(ngModel)]="data.password" /></label>
        <div class="grid g2">
          <label class="field"><span>Fecha de nacimiento</span><input type="date" [(ngModel)]="data.birthDate" /></label>
        </div>
        @if (error) { <div class="alert err">{{ error }}</div> }
        @if (notice) { <div class="alert ok">{{ notice }}</div> }
        <button class="btn" style="width:100%" (click)="register()" [disabled]="busy">{{ busy ? 'Creando cuenta…' : 'Registrarme' }}</button>
        <p class="muted small center">¿Ya tenés cuenta? <a routerLink="/login" class="link-btn">Ingresá</a></p>
      </div>
    </section>
  `,
})
export class RegisterComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  error = '';
  notice = '';
  busy = false;
  data = { name: '', surname: '', email: '', password: '', birthDate: '', bloodType: '', eyeColor: '', vacationDays: 0 };

  async register(): Promise<void> {
    if (!this.data.email || !this.data.password || !this.data.name) { this.error = 'Completá nombre, correo y contraseña.'; return; }
    this.busy = true; this.error = ''; this.notice = '';
    const result = await this.auth.register(this.data);
    this.busy = false;
    if (result.error) { this.error = result.error; return; }
    if (result.confirmationRequired) {
      this.notice = 'Cuenta creada. Confirmá tu correo y después iniciá sesión.';
      return;
    }
    await this.router.navigateByUrl('/profile');
  }
}
