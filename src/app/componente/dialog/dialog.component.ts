import { CommonModule } from '@angular/common';
import {
  Component,
  HostListener,
  OnDestroy,
  OnInit
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subject, takeUntil } from 'rxjs';

import {
  AvisoUi,
  DialogService,
  EstadoDialogo
} from '../../services/dialog.service';

@Component({
  selector: 'app-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './dialog.component.html',
  styleUrl: './dialog.component.css'
})
export class DialogComponent implements OnInit, OnDestroy {

  estado: EstadoDialogo | null = null;

  avisos: AvisoUi[] = [];

  textoEntrada = '';

  erroCampo = '';

  private destroy$ = new Subject<void>();

  constructor(private dialog: DialogService) {}

  ngOnInit(): void {
    this.dialog.estado$
      .pipe(takeUntil(this.destroy$))
      .subscribe(estado => {
        this.estado = estado;
        this.textoEntrada = estado?.valor || '';
        this.erroCampo = '';
        document.body.classList.toggle(
          'tp-dialogo-aberto',
          !!estado
        );
      });

    this.dialog.avisos$
      .pipe(takeUntil(this.destroy$))
      .subscribe(avisos => {
        this.avisos = avisos;
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    document.body.classList.remove('tp-dialogo-aberto');
  }

  confirmar(): void {
    if (!this.estado) {
      return;
    }

    if (this.estado.modo === 'entrada') {
      if (this.estado.obrigatorio && !this.textoEntrada.trim()) {
        this.erroCampo = 'Preencha este campo para continuar.';
        return;
      }

      this.dialog.responder(this.textoEntrada);
      return;
    }

    this.dialog.responder(true);
  }

  cancelar(): void {
    if (!this.estado) {
      return;
    }

    this.dialog.responder(
      this.estado.modo === 'entrada' ? null : false
    );
  }

  get icone(): string {
    switch (this.estado?.variante) {
      case 'aprovacao':
      case 'sucesso':
        return '✓';
      case 'rejeicao':
      case 'perigo':
        return '!';
      case 'info':
        return 'i';
      default:
        return '?';
    }
  }

  get ehAlerta(): boolean {
    const variante = this.estado?.variante;
    return this.estado?.modo === 'irreversivel'
      || variante === 'perigo'
      || variante === 'rejeicao';
  }

  get confirmarPerigo(): boolean {
    const variante = this.estado?.variante;
    return variante === 'rejeicao' || variante === 'perigo';
  }

  get confirmarSucesso(): boolean {
    const variante = this.estado?.variante;
    return variante === 'aprovacao' || variante === 'sucesso';
  }

  get confirmarInfo(): boolean {
    return this.estado?.variante === 'info';
  }

  fecharAviso(id: number): void {
    this.dialog.fecharAviso(id);
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.estado) {
      this.cancelar();
    }
  }
}
