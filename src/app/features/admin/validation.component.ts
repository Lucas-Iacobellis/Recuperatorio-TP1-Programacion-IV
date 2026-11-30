import { Component, ElementRef, ViewChild, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { StoreService } from '../../core/services/store.service';
import { AuthService } from '../../core/services/auth.service';
import { Purchase } from '../../core/models';
import jsQR from 'jsqr';

@Component({
  selector: 'app-validation', standalone: true, imports: [FormsModule],
  template: `
    <div>
      <div class="kicker">Empleados</div><h1>Validar QR</h1>
      <p class="muted small">Escaneá el código o escribilo a mano si el lector no funciona. El QR deja de servir una vez usado.</p>
      <div class="split" style="margin-top:1rem">
        <div class="card">
          <label class="field"><span>Código QR (o ID de entrada)</span><input [(ngModel)]="code" (keyup.enter)="validate()" placeholder="QR_…" /></label>
          <div class="row"><button class="btn small" (click)="validate()">Validar ingreso</button>
            <button class="ghost-btn small" (click)="validateCandy()">Entregar candy</button></div>
          @if (msg) { <div class="alert {{ ok ? 'ok' : 'err' }}">{{ msg }}</div> }
          @if (last(); as p) {
            <div class="card flat" style="margin-top:1rem">
              <h3>{{ title(p) }}</h3>
              <p class="small">Butacas: {{ seats(p) }} · Total &#36;{{ p.total }}</p>
              <p class="small muted">Ingreso: {{ p.entry_validated ? 'VALIDADO' : 'pendiente' }} · Candy: {{ p.candy_delivered ? 'ENTREGADO' : 'pendiente' }}</p>
            </div>
          }
          <button class="ghost-btn small" style="margin-top:1rem" (click)="camera()">{{ streaming ? 'Detener cámara' : '📷 Usar cámara' }}</button>
          <video #video style="width:100%; max-height:260px; margin-top:.7rem; border-radius:10px; display:{{ streaming ? 'block' : 'none' }}" autoplay playsinline></video>
        </div>
        <div class="card flat">
          <h3>¿Qué validamos?</h3>
          <p class="small muted"><b>Ingreso a sala:</b> control de la entrada. Una vez validado, no se puede reutilizar.</p>
          <p class="small muted"><b>Candy bar:</b> entrega de pochoclos/bebidas con el mismo QR, pero se registra por separado.</p>
          <p class="small muted">Ambas acciones quedan en el log de actividad con fecha, hora y usuario empleado.</p>
        </div>
      </div>
    </div>
  `,
})
export class ValidationComponent {
  @ViewChild('video') video?: ElementRef<HTMLVideoElement>;
  readonly store = inject(StoreService); private readonly auth = inject(AuthService);
  code = ''; msg = ''; ok = false; streaming = false;
  readonly last = signal<Purchase | null>(null);
  private stream: MediaStream | null = null;
  private raf = 0;
  private lastScanAt = 0;
  private canvas: HTMLCanvasElement | null = null;
  private context: CanvasRenderingContext2D | null = null;

  validate(): void { this.run('entry'); }
  validateCandy(): void { this.run('candy'); }
  private run(mode: 'entry' | 'candy'): void {
    const r = this.store.validateQR(this.code, mode, this.auth.user()?.id);
    this.ok = r.ok; this.msg = r.message;
    if (r.purchase) { this.last.set(r.purchase); this.code = ''; }
  }
  title(p: Purchase): string { const f = this.store.func(p.function_id); return f ? this.store.movie(f.movie_id)?.title ?? '' : ''; }
  seats(p: Purchase): string { return p.items.filter((i) => i.type === 'entry').map((i) => i.seat_label).join(', '); }

  async camera(): Promise<void> {
    if (this.streaming) { this.stop(); return; }
    if (!navigator.mediaDevices?.getUserMedia) {
      this.ok = false; this.msg = 'Este navegador no permite acceder a la cámara. Escribí el código a mano.'; return;
    }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } } });
      const el = this.video?.nativeElement;
      if (!el) {
        this.stop();
        this.ok = false; this.msg = 'No se pudo iniciar el lector de cámara.';
        return;
      }
      el.srcObject = this.stream; this.streaming = true;
      this.lastScanAt = 0;
      await el.play();
      this.canvas = document.createElement('canvas');
      this.context = this.canvas.getContext('2d', { willReadFrequently: true });
      if (!this.context) throw new Error('No se pudo preparar el lector QR.');
      this.scan(el);
    } catch (e) {
      this.stop();
      this.ok = false;
      const errorName = e instanceof Error ? e.name : '';
      if (errorName === 'NotFoundError' || errorName === 'DevicesNotFoundError') {
        this.msg = 'No se detectó ninguna cámara conectada.';
      } else if (errorName === 'NotAllowedError' || errorName === 'SecurityError') {
        this.msg = 'No se autorizó el acceso a la cámara. Revisá los permisos del navegador.';
      } else if (errorName === 'NotReadableError') {
        this.msg = 'La cámara está ocupada o no se puede iniciar.';
      } else {
        this.msg = e instanceof Error ? e.message : 'No se pudo acceder a la cámara.';
      }
    }
  }

  private scan(video: HTMLVideoElement): void {
    if (!this.streaming || !this.canvas || !this.context) return;
    try {
      const now = performance.now();
      if (now - this.lastScanAt >= 150 && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.videoWidth && video.videoHeight) {
        this.lastScanAt = now;
        this.canvas.width = video.videoWidth;
        this.canvas.height = video.videoHeight;
        this.context.drawImage(video, 0, 0, this.canvas.width, this.canvas.height);
        const frame = this.context.getImageData(0, 0, this.canvas.width, this.canvas.height);
        const result = jsQR(frame.data, frame.width, frame.height);
        if (result?.data) {
          this.code = result.data;
          this.stop();
          this.validate();
          return;
        }
      }
      this.raf = requestAnimationFrame(() => this.scan(video));
    } catch (e) {
      this.stop();
      this.ok = false;
      this.msg = e instanceof Error ? `No se pudo leer el código QR: ${e.message}` : 'No se pudo leer el código QR.';
    }
  }

  private stop(): void {
    this.streaming = false; cancelAnimationFrame(this.raf);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    if (this.video?.nativeElement) this.video.nativeElement.srcObject = null;
    this.canvas = null;
    this.context = null;
  }
}
