import { Injectable, computed, inject, signal } from '@angular/core';
import { User as SbUser } from '@supabase/supabase-js';
import { getSupabaseClient } from '../../../environments/environment';
import { Profile, Permission } from '../models';
import { StoreService } from './store.service';

const SESSION_KEY = 'cine_demo_session';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly store = inject(StoreService);
  private readonly sb = getSupabaseClient();
  private readonly _user = signal<Profile | null>(this.sb ? null : this.restoreDemo());

  readonly user = this._user.asReadonly();
  readonly isAuthenticated = computed(() => this._user() !== null);
  readonly isAdmin = computed(() => this._user()?.role === 'admin');
  readonly isEmployee = computed(() => this._user()?.role === 'employee');

  constructor() {
    if (this.sb) {
      void this.sb.auth.getSession().then(({ data }) => {
        if (data.session) this.sync(data.session.user);
      });
      this.sb.auth.onAuthStateChange((_event, session) => {
        if (session?.user) this.sync(session.user);
        else {
          this._user.set(null);
          void this.store.refreshRemote();
        }
      });
    }
  }

  private restoreDemo(): Profile | null {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) as Profile : null;
    } catch { return null; }
  }

  private async sync(sbUser: SbUser): Promise<void> {
    await this.store.refreshRemote();
    let profile = this.store.profile(sbUser.id);
    if (!profile) {
      const meta = sbUser.user_metadata ?? {};
      profile = this.store.upsertProfile({
        id: sbUser.id, email: sbUser.email ?? '', name: meta['name'] ?? '', surname: meta['surname'] ?? '',
        role: 'client',
      });
    }
    const fresh = this.store.profile(sbUser.id) ?? profile;
    this._user.set(fresh);
    localStorage.setItem(SESSION_KEY, JSON.stringify(fresh));
  }

  can(permission: Permission): boolean {
    const u = this._user();
    if (!u) return false;
    return this.store.permissionsFor(u.role).includes(permission);
  }

  async login(email: string, password: string): Promise<string | null> {
    const normalized = email.trim().toLowerCase();
    if (!this.sb) {
      const accounts: Record<string, string> = {
        'admin@cine.com': 'demo-admin-1',
        'empleado@cine.com': 'demo-emp-1',
        'cliente@cine.com': 'demo-client-1',
      };
      const id = accounts[normalized];
      const profile = id ? this.store.profile(id) : undefined;
      if (!profile || !/^(admin123|empleado123|cliente123)$/.test(password)) {
        return 'Credenciales inválidas. Demo: admin@cine.com / admin123 · empleado@cine.com / empleado123 · cliente@cine.com / cliente123';
      }
      this._user.set(profile);
      localStorage.setItem(SESSION_KEY, JSON.stringify(profile));
      return null;
    }
    const { error } = await this.sb.auth.signInWithPassword({ email, password });
    return error?.message ?? null;
  }

  async register(data: {
    email: string; password: string; name: string; surname: string;
    birthDate: string;
  }): Promise<{ error: string | null; confirmationRequired: boolean }> {
    if (!this.sb) {
      const id = uidUser();
      const profile = this.store.upsertProfile({
        id, email: data.email, name: data.name, surname: data.surname,
        birth_date: data.birthDate,
        role: 'client', points: 0, credits: 0,
      });
      this._user.set(profile);
      localStorage.setItem(SESSION_KEY, JSON.stringify(profile));
      return { error: null, confirmationRequired: false };
    }
    const { data: res, error } = await this.sb.auth.signUp({
      email: data.email, password: data.password,
      options: { data: { name: data.name, surname: data.surname, birth_date: data.birthDate } },
    });
    if (error) return { error: error.message, confirmationRequired: false };
    if (!res.user) return { error: 'Supabase no devolvió el usuario creado.', confirmationRequired: false };
    if (!res.session) return { error: null, confirmationRequired: true };

    const profile = this.store.upsertProfile({
      id: res.user.id, email: data.email, name: data.name, surname: data.surname,
      birth_date: data.birthDate, role: 'client',
    });
    this._user.set(profile);
    localStorage.setItem(SESSION_KEY, JSON.stringify(profile));
    return { error: null, confirmationRequired: false };
  }

  async logout(): Promise<void> {
    if (this.sb) await this.sb.auth.signOut();
    this._user.set(null);
    localStorage.removeItem(SESSION_KEY);
  }

  updateProfile(patch: Partial<Profile>): void {
    const u = this._user();
    if (!u) return;
    const updated = this.store.upsertProfile({ id: u.id, ...patch });
    this._user.set(updated);
    localStorage.setItem(SESSION_KEY, JSON.stringify(updated));
    if (this.sb) void this.sb.auth.updateUser({ data: { name: updated.name, surname: updated.surname } });
  }

  refresh(): void {
    const u = this._user();
    if (u) {
      const fresh = this.store.profile(u.id);
      if (fresh) { this._user.set(fresh); localStorage.setItem(SESSION_KEY, JSON.stringify(fresh)); }
    }
  }
}

function uidUser(): string {
  return 'usr_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}
