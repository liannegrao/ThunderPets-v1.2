
import { Injectable } from '@angular/core';

import { HttpClient } from '@angular/common/http';

import { environment } from '../../environments/environment';

import { DialogService } from './dialog.service';

import {
  BehaviorSubject,
  Observable,
  map,
  tap
} from 'rxjs';

// =====================================
// STATUS DO DEPOIMENTO
// =====================================

export type StatusDepoimento =
  | 'pendente'
  | 'aprovado'
  | 'rejeitado';

// =====================================
// INTERFACE UTILIZADA PELO ANGULAR
// =====================================

export interface Depoimento {

  id: number;

  nome: string;

  depoimento: string;

  aprovado: boolean;

  status?: StatusDepoimento;

  fotoUrl?: string;

  comentario?: string;

  avaliacao?: number;

  dataCadastro?: string;

}

// =====================================
// DTO RECEBIDO DO BACKEND C#
// =====================================

interface DepoimentoApi {

  id: number;

  nomeUsuario: string;

  comentario: string;

  avaliacao?: number | null;

  dataCadastro: string;

  status: StatusDepoimento;

}

// =====================================
// CADASTRO DE DEPOIMENTO
// =====================================

export interface NovoDepoimento {

  nome?: string;

  comentario: string;

  avaliacao?: number;

  fotoUrl?: string;

}

// =====================================
// AVALIAÇÃO DO MEDIADOR
// =====================================

export interface AvaliacaoDepoimento {

  status: 'aprovado' | 'rejeitado';

}

// =====================================
// DEPOIMENTO SERVICE
// =====================================

@Injectable({
  providedIn: 'root'
})

export class DepoimentoService {

  private readonly apiUrl =
    `${environment.apiUrl}/Depoimentos`;

  private depoimentosSubject =
    new BehaviorSubject<Depoimento[]>([]);

  public depoimentos$ =
    this.depoimentosSubject.asObservable();

  private erroSubject =
    new BehaviorSubject<string | null>(null);

  public erro$ =
    this.erroSubject.asObservable();

  constructor(
    private http: HttpClient,
    private dialog: DialogService
  ) {

    this.loadDepoimentos();

  }

  // =====================================
  // CONVERTER DTO C# PARA ANGULAR
  // =====================================

  private converterDepoimento(
    dados: DepoimentoApi
  ): Depoimento {

    return {

      id: dados.id,

      nome: dados.nomeUsuario,

      depoimento: dados.comentario,

      comentario: dados.comentario,

      aprovado: dados.status === 'aprovado',

      status: dados.status,

      avaliacao: dados.avaliacao ?? undefined,

      dataCadastro: dados.dataCadastro

    };

  }

  // =====================================
  // CONVERTER LISTA
  // =====================================

  private converterLista(
    dados: DepoimentoApi[]
  ): Depoimento[] {

    return dados.map(

      item => this.converterDepoimento(item)

    );

  }

  // =====================================
  // CARREGAR DEPOIMENTOS PÚBLICOS
  // =====================================

  loadDepoimentos(): void {

    this.getDepoimentosAprovados().subscribe({

      next: () => {

        this.erroSubject.next(null);

      },

      error: erro => {

        console.error(
          'Erro ao carregar depoimentos:',
          erro
        );

        this.depoimentosSubject.next([]);

        this.erroSubject.next(
          'Não foi possível carregar os depoimentos.'
        );

      }

    });

  }

  // =====================================
  // DEPOIMENTOS APROVADOS - PÚBLICO
  // =====================================

  getDepoimentosAprovados(): Observable<Depoimento[]> {

    return this.http
      .get<DepoimentoApi[]>(
        `${this.apiUrl}/aprovados`
      )
      .pipe(

        map(dados =>
          this.converterLista(dados)
        ),

        map(depoimentos =>
          depoimentos.filter(
            item => item.aprovado
          )
        ),

        tap(depoimentos => {

          this.depoimentosSubject.next(
            depoimentos
          );

          this.erroSubject.next(null);

        })

      );

  }

  // =====================================
  // TODOS OS DEPOIMENTOS - MEDIADOR
  // =====================================

  getTodosDepoimentos(): Observable<Depoimento[]> {

    return this.http
      .get<DepoimentoApi[]>(
        `${this.apiUrl}/todos`
      )
      .pipe(

        map(dados =>
          this.converterLista(dados)
        )

      );

  }

  // =====================================
  // DEPOIMENTOS PENDENTES - MEDIADOR
  // =====================================

  getDepoimentosPendentes(): Observable<Depoimento[]> {

    return this.http
      .get<DepoimentoApi[]>(
        `${this.apiUrl}/pendentes`
      )
      .pipe(

        map(dados =>
          this.converterLista(dados)
        )

      );

  }

  // =====================================
  // MEUS DEPOIMENTOS - USUÁRIO LOGADO
  // =====================================

  getMeusDepoimentos(): Observable<Depoimento[]> {

    return this.http
      .get<DepoimentoApi[]>(
        `${this.apiUrl}/meus`
      )
      .pipe(

        map(dados =>
          this.converterLista(dados)
        )

      );

  }

  // =====================================
  // CADASTRAR DEPOIMENTO
  // =====================================

  criarDepoimento(
    dados: NovoDepoimento
  ): Observable<Depoimento> {

    const novoDepoimento = {

      comentario: dados.comentario.trim(),

      avaliacao: dados.avaliacao ?? null

    };

    return this.http
      .post<DepoimentoApi>(
        this.apiUrl,
        novoDepoimento
      )
      .pipe(

        map(resultado =>
          this.converterDepoimento(resultado)
        )

      );

  }

  // =====================================
  // APROVAR OU REJEITAR - MEDIADOR
  // =====================================

  avaliarDepoimento(

    id: number,

    dados: AvaliacaoDepoimento

  ): Observable<Depoimento> {

    return this.http
      .patch<DepoimentoApi>(

        `${this.apiUrl}/${id}/avaliar`,

        {
          status: dados.status
        }

      )
      .pipe(

        map(resultado =>
          this.converterDepoimento(resultado)
        ),

        tap(() => {

          this.loadDepoimentos();

        })

      );

  }

  // =====================================
  // EXCLUIR DEPOIMENTO
  // =====================================

  excluirDepoimento(
    id: number
  ): Observable<void> {

    return this.http
      .delete<void>(
        `${this.apiUrl}/${id}`
      )
      .pipe(

        tap(() => {

          this.loadDepoimentos();

        })

      );

  }

  // =====================================
  // COMPATIBILIDADE COM COMPONENTES ANTIGOS
  // =====================================

  addDepoimento(
    depoimento: Omit<Depoimento, 'id'>
  ): void {

    this.criarDepoimento({

      comentario:
        depoimento.comentario ||
        depoimento.depoimento,

      avaliacao: depoimento.avaliacao

    }).subscribe({

      next: () => {

        console.log(
          'Depoimento enviado para avaliação.'
        );

      },

      error: erro => {

        console.error(
          'Erro ao cadastrar depoimento:',
          erro
        );

        this.dialog.erro(
          'Não foi possível enviar o depoimento.'
        );

      }

    });

  }

  // =====================================
  // APROVAR DEPOIMENTO
  // =====================================

  aprovarDepoimento(
    depoimento: Depoimento
  ): void {

    this.avaliarDepoimento(

      depoimento.id,

      {
        status: 'aprovado'
      }

    ).subscribe({

      next: () => {

        console.log('Depoimento aprovado.');

      },

      error: erro => {

        console.error(
          'Erro ao aprovar depoimento:',
          erro
        );

        this.dialog.erro(
          'Não foi possível aprovar o depoimento.'
        );

      }

    });

  }

  // =====================================
  // REJEITAR DEPOIMENTO
  // =====================================

  rejeitarDepoimento(
    depoimento: Depoimento
  ): void {

    this.avaliarDepoimento(

      depoimento.id,

      {
        status: 'rejeitado'
      }

    ).subscribe({

      next: () => {

        console.log('Depoimento rejeitado.');

      },

      error: erro => {

        console.error(
          'Erro ao rejeitar depoimento:',
          erro
        );

        this.dialog.erro(
          'Não foi possível rejeitar o depoimento.'
        );

      }

    });

  }

  // =====================================
  // MÉTODO LEGADO
  // =====================================

  atualizarDepoimento(
    depoimento: Depoimento
  ): void {

    console.warn(

      'O backend não possui endpoint para editar depoimentos.',

      depoimento.id

    );

    this.dialog.aviso(
      'A edição de depoimentos não está disponível.'
    );

  }

}
