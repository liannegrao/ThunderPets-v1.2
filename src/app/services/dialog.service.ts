import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export type TipoAviso = 'sucesso' | 'erro' | 'aviso' | 'info';

export type ModoDialogo =
  | 'informar'
  | 'confirmar'
  | 'irreversivel'
  | 'entrada';

export type VarianteDialogo =
  | 'padrao'
  | 'aprovacao'
  | 'sucesso'
  | 'rejeicao'
  | 'perigo'
  | 'info';

export interface AvisoUi {
  id: number;
  texto: string;
  tipo: TipoAviso;
}

export interface OpcoesDialogo {
  titulo?: string;
  mensagem?: string;
  confirmar?: string;
  cancelar?: string;
  rotulo?: string;
  placeholder?: string;
  valor?: string;
  obrigatorio?: boolean;
  maxLength?: number;
  variante?: VarianteDialogo;
}

export interface EstadoDialogo {
  modo: ModoDialogo;
  titulo: string;
  mensagem: string;
  confirmar: string;
  cancelar: string;
  rotulo: string;
  placeholder: string;
  valor: string;
  obrigatorio: boolean;
  maxLength: number;
  variante: VarianteDialogo;
}

@Injectable({
  providedIn: 'root'
})
export class DialogService {

  private readonly estadoSubject =
    new BehaviorSubject<EstadoDialogo | null>(null);

  private readonly avisosSubject =
    new BehaviorSubject<AvisoUi[]>([]);

  readonly estado$ = this.estadoSubject.asObservable();

  readonly avisos$ = this.avisosSubject.asObservable();

  private resolverAtual:
    ((valor: boolean | string | null) => void) | null = null;

  private fila: Promise<unknown> = Promise.resolve();

  private proximoAviso = 1;

  informar(opcoes: OpcoesDialogo | string): Promise<void> {
    const dados = this.normalizar(opcoes, {
      titulo: 'Aviso',
      confirmar: 'Entendi',
      variante: 'info'
    });

    return this.enfileirar(() => this.abrir({
      ...dados,
      modo: 'informar',
      cancelar: ''
    })).then(() => undefined);
  }

  confirmar(opcoes: OpcoesDialogo | string): Promise<boolean> {
    const dados = this.normalizar(opcoes, {
      titulo: 'Confirmar ação',
      mensagem: 'Deseja continuar?',
      confirmar: 'Confirmar',
      cancelar: 'Cancelar'
    });

    return this.enfileirar(() => this.abrir({
      ...dados,
      modo: 'confirmar'
    })).then(valor => valor === true);
  }

  confirmarIrreversivel(
    opcoes: OpcoesDialogo | string
  ): Promise<boolean> {
    const dados = this.normalizar(opcoes, {
      titulo: 'Ação irreversível',
      mensagem: 'Esta ação não poderá ser desfeita. Deseja continuar?',
      confirmar: 'Confirmar',
      cancelar: 'Cancelar',
      variante: 'perigo'
    });

    return this.enfileirar(() => this.abrir({
      ...dados,
      modo: 'irreversivel'
    })).then(valor => valor === true);
  }

  pedirTexto(
    opcoes: OpcoesDialogo = {}
  ): Promise<string | null> {
    const dados = this.normalizar(opcoes, {
      titulo: 'Informe os dados',
      confirmar: 'Enviar',
      cancelar: 'Cancelar',
      rotulo: 'Informação'
    });

    return this.enfileirar(() => this.abrir({
      ...dados,
      modo: 'entrada'
    })).then(valor =>
      typeof valor === 'string' ? valor : null
    );
  }

  sucesso(texto: string): void {
    this.mostrarAviso(texto, 'sucesso');
  }

  erro(texto: string): void {
    this.mostrarAviso(texto, 'erro');
  }

  aviso(texto: string): void {
    this.mostrarAviso(texto, 'aviso');
  }

  info(texto: string): void {
    this.mostrarAviso(texto, 'info');
  }

  fecharAviso(id: number): void {
    this.avisosSubject.next(
      this.avisosSubject.value.filter(item => item.id !== id)
    );
  }

  responder(valor: boolean | string | null): void {
    if (!this.resolverAtual) {
      return;
    }

    const resolver = this.resolverAtual;
    this.resolverAtual = null;
    this.estadoSubject.next(null);
    resolver(valor);
  }

  private mostrarAviso(texto: string, tipo: TipoAviso): void {
    const mensagem = String(texto || '').trim();

    if (!mensagem) {
      return;
    }

    const aviso: AvisoUi = {
      id: this.proximoAviso++,
      texto: mensagem,
      tipo
    };

    this.avisosSubject.next([
      ...this.avisosSubject.value,
      aviso
    ]);

    window.setTimeout(
      () => this.fecharAviso(aviso.id),
      tipo === 'erro' ? 7000 : 4200
    );
  }

  private normalizar(
    opcoes: OpcoesDialogo | string,
    padrao: OpcoesDialogo
  ): Required<OpcoesDialogo> {
    const dados = typeof opcoes === 'string'
      ? { mensagem: opcoes }
      : opcoes;

    return {
      titulo: dados.titulo || padrao.titulo || 'Aviso',
      mensagem: dados.mensagem || padrao.mensagem || '',
      confirmar: dados.confirmar || padrao.confirmar || 'Confirmar',
      cancelar: dados.cancelar || padrao.cancelar || 'Cancelar',
      rotulo: dados.rotulo || padrao.rotulo || 'Informação',
      placeholder: dados.placeholder || '',
      valor: dados.valor || '',
      obrigatorio: !!dados.obrigatorio,
      maxLength: dados.maxLength || 2000,
      variante: dados.variante || padrao.variante || 'padrao'
    };
  }

  private abrir(
    estado: EstadoDialogo
  ): Promise<boolean | string | null> {
    return new Promise(resolve => {
      if (this.resolverAtual) {
        this.responder(
          estado.modo === 'entrada' ? null : false
        );
      }

      this.resolverAtual = resolve;
      this.estadoSubject.next(estado);
    });
  }

  private enfileirar<T>(tarefa: () => Promise<T>): Promise<T> {
    const executar = this.fila.then(tarefa, tarefa);
    this.fila = executar.then(
      () => undefined,
      () => undefined
    );
    return executar;
  }
}
