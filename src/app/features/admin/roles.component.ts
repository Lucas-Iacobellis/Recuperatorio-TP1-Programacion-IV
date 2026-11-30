import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ALL_PERMISSIONS, Permission } from '../../core/models';
import { StoreService } from '../../core/services/store.service';

@Component({
  selector: 'app-admin-roles', standalone: true, imports: [FormsModule],
  template: `
    <div>
      <div class="kicker">Acceso a medida</div><h1>Roles y permisos configurables</h1>
      <p class="muted small">Creá roles con permisos específicos (por ejemplo: solo reportes) y asignálos a los usuarios.</p>
      <div class="grid g2" style="margin-top:1rem">
        <div class="card">
          <h3>Roles</h3>
          @for (r of roles(); track r.id) {
            <div class="row" style="justify-content:space-between; border-bottom:1px solid var(--line); padding:.5rem 0">
              <div><strong>{{ r.name }}</strong><p class="small muted" style="margin:.1rem 0">{{ r.permissions.join(', ') || 'Sin permisos' }}</p></div>
              <span class="chip">{{ r.id }}</span>
            </div>
          }
          <h4 style="margin-top:1rem">Nuevo rol</h4>
          <input [(ngModel)]="name" placeholder="Nombre del rol (ej. Analista)" style="margin-bottom:.6rem" />
          <div class="grid g2">
            @for (p of permissions; track p) {
              <label class="check"><input type="checkbox" [checked]="selected.has(p)" (change)="toggle(p, $event)" /> {{ label(p) }}</label>
            }
          </div>
          <button class="btn small" style="margin-top:.8rem" (click)="create()" [disabled]="!name.trim()">Crear rol</button>
          @if (msg) { <div class="alert ok">{{ msg }}</div> }
        </div>
        <div class="card">
          <h3>Asignar rol a usuarios</h3>
          @for (u of users(); track u.id) {
            <div class="row" style="justify-content:space-between; border-bottom:1px solid var(--line); padding:.5rem 0">
              <div><strong>{{ u.name }} {{ u.surname }}</strong><p class="small muted" style="margin:.1rem 0">{{ u.email }}</p></div>
              <div class="row"><select [ngModel]="u.role" (ngModelChange)="assign(u.id, $event)" style="width:150px">
                <option value="admin">admin</option><option value="employee">Empleado</option><option value="client">Cliente</option>
                @for (r of roles(); track r.id) { <option [value]="r.id">{{ r.name }}</option> }
              </select></div>
            </div>
          }
        </div>
      </div>
    </div>
  `,
})
export class AdminRolesComponent {
  readonly store = inject(StoreService);
  readonly roles = computed(() => this.store.state().roles);
  readonly users = computed(() => this.store.state().profiles);
  readonly permissions = ALL_PERMISSIONS;
  readonly selected = new Set<Permission>();
  name = ''; msg = '';
  toggle(p: Permission, ev: Event): void {
    const checked = (ev.target as HTMLInputElement).checked;
    if (checked) this.selected.add(p); else this.selected.delete(p);
  }
  create(): void {
    this.store.createRole(this.name.trim(), [...this.selected]);
    this.msg = `Rol "${this.name}" creado con ${this.selected.size} permisos.`;
    this.name = ''; this.selected.clear();
  }
  assign(userId: string, role: string): void { this.store.assignRole(userId, role); this.msg = 'Rol asignado.'; }
  label(p: Permission): string {
    return ({ catalog: 'Catálogo de películas', functions: 'Funciones y salas', products: 'Candy y productos', reports: 'Reportes', validation: 'Validación de QR', proposals: 'Propuestas', waitlist: 'Lista de espera', roles: 'Roles y usuarios', settings: 'Configuración' })[p];
  }
}

@Component({
  selector: 'app-admin-logs', standalone: true, imports: [FormsModule],
  template: `
    <div>
      <div class="kicker">Trazabilidad</div><h1>Log de actividad</h1>
      <p class="muted small">Quién creó una función, quién cambió precios, quién validó un QR. Todo con fecha y hora.</p>
      <div class="card" style="margin-top:1rem">
        <input [ngModel]="filter()" (ngModelChange)="filter.set($event)" placeholder="🔎 Filtrar por acción" style="max-width:360px; margin-bottom:.8rem" />
        <table><thead><tr><th>Fecha y hora</th><th>Usuario</th><th>Acción</th><th>Entidad</th><th>Detalle</th></tr></thead><tbody>
          @for (l of logs(); track l.id) {
            <tr><td>{{ date(l.created_at) }}</td><td>{{ l.user_name }}</td><td><span class="chip">{{ l.action }}</span></td><td>{{ l.entity_type }}</td><td class="muted">{{ l.details || '—' }}</td></tr>
          }
        </tbody></table>
        @if (!logs().length) { <p class="empty">No hay registros.</p> }
      </div>
    </div>
  `,
})
export class AdminLogsComponent {
  readonly store = inject(StoreService);
  filter = signal('');
  readonly logs = computed(() => this.store.state().logs.filter((l) => !this.filter() || l.action.toLowerCase().includes(this.filter().toLowerCase())).slice(0, 100));
  date(iso: string): string { return new Date(iso).toLocaleString('es-AR'); }
}
