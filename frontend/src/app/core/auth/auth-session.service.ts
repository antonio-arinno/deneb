import { computed, Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, finalize, shareReplay, tap, throwError } from 'rxjs';
import { AuthResponse, Registration } from '@core/auth/auth.models';
import { User } from '@shared/models/user.models';
import { LayoutSession } from '@core/auth/layout-session';

interface StoredSession {
  accessToken: string;
  roles: string[];
  user: User;
  expiresAt: number;
}

const STORAGE_KEY = 'deneb.session';

function isStoredSession(value: unknown): value is StoredSession {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<StoredSession>;
  const user = candidate.user;
  return typeof candidate.accessToken === 'string'
    && Array.isArray(candidate.roles)
    && candidate.roles.every((role: unknown) => typeof role === 'string')
    && typeof candidate.expiresAt === 'number'
    && Number.isFinite(candidate.expiresAt)
    && !!user
    && typeof user === 'object'
    && typeof user.id === 'number'
    && typeof user.username === 'string'
    && typeof user.email === 'string'
    && typeof user.firstName === 'string'
    && typeof user.lastName === 'string'
    && (user.accessLevel === 'USER' || user.accessLevel === 'ADMIN');
}

@Injectable({ providedIn: 'root' })
export class AuthSession implements LayoutSession {
  private readonly session = signal<StoredSession | null>(this.readSession());
  readonly currentUser = computed(() => this.session()?.user ?? null);
  readonly roles = computed(() => this.session()?.roles ?? []);
  readonly isAdmin = computed(() => this.roles().includes('ROLE_ADMIN'));
  private verifiedToken: string | null = null;
  private identityRequest: { token: string; result: Observable<User> } | null = null;

  get displayName(): string {
    const user = this.currentUser();
    return user ? `${user.firstName} ${user.lastName}`.trim() : '';
  }

  get administrator(): boolean { return this.isAdmin(); }

  constructor(private readonly http: HttpClient) {}

  get token(): string | null {
    const session = this.session();
    if (session && session.expiresAt <= Date.now()) {
      this.clear();
      return null;
    }
    return session?.accessToken ?? null;
  }

  login(username: string, password: string) {
    return this.http.post<AuthResponse>('/api/auth/login', { username, password })
      .pipe(tap((response) => this.accept(response)));
  }

  register(request: Registration) {
    return this.http.post<AuthResponse>('/api/auth/register', request)
      .pipe(tap((response) => this.accept(response)));
  }

  accept(response: AuthResponse): void {
    if (response.user.accessLevel !== 'USER' && response.user.accessLevel !== 'ADMIN') {
      throw new Error('El servidor no devolvió un nivel de acceso válido.');
    }
    const session: StoredSession = {
      accessToken: response.accessToken,
      roles: response.roles,
      user: response.user,
      expiresAt: Date.now() + response.expiresInSeconds * 1000
    };
    this.session.set(session);
    this.verifiedToken = response.accessToken;
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  }

  updateUser(user: User): void {
    const current = this.session();
    if (!current) return;
    const updated = { ...current, user, roles: [`ROLE_${user.accessLevel}`] };
    this.session.set(updated);
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  }

  clear(): void {
    this.session.set(null);
    sessionStorage.removeItem(STORAGE_KEY);
    this.verifiedToken = null;
    this.identityRequest = null;
  }

  get needsIdentityRefresh(): boolean {
    return this.token !== this.verifiedToken;
  }

  refreshIdentity(): Observable<User> {
    const token = this.token;
    if (!token) return throwError(() => new Error('No hay una sesión vigente.'));
    if (this.identityRequest?.token === token) return this.identityRequest.result;
    const result = this.http.get<User>('/api/profile').pipe(
      tap(user => {
        if (user.accessLevel !== 'USER' && user.accessLevel !== 'ADMIN') {
          throw new Error('El servidor no devolvió un nivel de acceso válido.');
        }
        if (this.token !== token) throw new Error('La sesión cambió durante la consulta de permisos.');
        this.updateUser(user);
        this.verifiedToken = token;
      }),
      finalize(() => {
        if (this.identityRequest?.token === token) this.identityRequest = null;
      }),
      shareReplay({ bufferSize: 1, refCount: true }),
    );
    this.identityRequest = { token, result };
    return result;
  }

  private readSession(): StoredSession | null {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    try {
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && 'user' in parsed && 'roles' in parsed
          && Array.isArray(parsed.roles) && parsed.user && typeof parsed.user === 'object'
          && !('accessLevel' in parsed.user)) {
        if (parsed.roles.includes('ROLE_ADMIN')) Object.assign(parsed.user, { accessLevel: 'ADMIN' });
        else if (parsed.roles.includes('ROLE_USER')) Object.assign(parsed.user, { accessLevel: 'USER' });
      }
      if (!isStoredSession(parsed) || !parsed.accessToken || parsed.expiresAt <= Date.now()) {
        sessionStorage.removeItem(STORAGE_KEY);
        return null;
      }
      return parsed;
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      sessionStorage.removeItem(STORAGE_KEY);
      return null;
    }
  }
}
