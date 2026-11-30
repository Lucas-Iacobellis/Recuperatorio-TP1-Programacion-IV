import { Injectable, inject } from '@angular/core';
import jsPDF from 'jspdf';
import QRCode from 'qrcode';
import { StoreService } from './store.service';
import { Purchase } from '../models';

@Injectable({ providedIn: 'root' })
export class TicketService {
  private readonly store = inject(StoreService);

  async qrDataUrl(purchase: Purchase): Promise<string> {
    return QRCode.toDataURL(purchase.qr_code, { width: 360, margin: 1, color: { dark: '#101828', light: '#ffffff' } });
  }

  async buildPdf(purchase: Purchase): Promise<jsPDF> {
    const fn = this.store.func(purchase.function_id);
    const movie = fn ? this.store.movie(fn.movie_id) : undefined;
    const qr = await this.qrDataUrl(purchase);
    const pdf = new jsPDF({ unit: 'pt', format: 'a4' });

    pdf.setFillColor(16, 24, 40);
    pdf.rect(0, 0, 595, 150, 'F');
    pdf.setTextColor(255, 209, 102);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(26);
    pdf.text('CINE RECUPERATORIO', 42, 65);
    pdf.setTextColor(255, 255, 255);
    pdf.setFontSize(12);
    pdf.setFont('helvetica', 'normal');
    pdf.text('Entrada electrónica · presentá este QR en la sala y en el candy', 42, 92);

    pdf.setTextColor(16, 24, 40);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(18);
    pdf.text(movie?.title ?? 'Película', 42, 195);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(12);
    const lines: string[] = [];
    if (fn) {
      lines.push(`Fecha y hora: ${new Date(fn.start_time).toLocaleString('es-AR')}`);
      lines.push(`Sala: ${fn.room}  ·  ${fn.format}  ·  ${fn.language}`);
    }
    const seats = purchase.items.filter((i) => i.type === 'entry').map((i) => i.seat_label).join(', ');
    lines.push(`Butacas: ${seats || '—'}`);
    lines.push(`Candy: ${purchase.items.filter((i) => i.type !== 'entry').map((i) => `${i.quantity}× ${i.product_name}`).join(', ') || '—'}`);
    lines.push(`Total abonado: $${purchase.total}`);
    lines.push(`Código de entrada: ${purchase.id}`);
    lines.forEach((line, i) => pdf.text(line, 42, 230 + i * 22));

    if (movie?.age_rating) {
      pdf.setTextColor(220, 38, 38);
      pdf.setFont('helvetica', 'bold');
      pdf.text(`* Película +${movie.age_rating}: DEBE IR UN ADULTO.`, 42, 230 + lines.length * 22 + 10);
    }
    pdf.setTextColor(16, 24, 40);
    pdf.setFont('helvetica', 'normal');
    pdf.addImage(qr, 'PNG', 390, 185, 165, 165);
    pdf.setFontSize(10);
    pdf.text('Válido para ingreso y retiro de candy.', 390, 365);
    pdf.text('El QR deja de funcionar una vez validado.', 390, 380);
    pdf.setDrawColor(200, 210, 225);
    pdf.line(42, 410, 553, 410);
    pdf.setFontSize(10);
    pdf.text('Recuperatorio TP1 Programacion IV', 42, 430);
    return pdf;
  }

  async download(purchase: Purchase): Promise<void> {
    const pdf = await this.buildPdf(purchase);
    const fecha = new Date(purchase.created_at).toISOString().slice(0, 10).replace(/-/g, '');
    pdf.save(`ENTRADA_${purchase.id}_${fecha}.pdf`);
  }

  async blob(purchase: Purchase): Promise<Blob> {
    const pdf = await this.buildPdf(purchase);
    return pdf.output('blob');
  }
}
