
import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';

import {
  BehaviorSubject,
  Observable,
  Subject,
  catchError,
  map,
  of,
  startWith,
  switchMap,
  tap
} from 'rxjs';

import { Pet, PetsService } from './pets.service';
import { AuthService, Usuario } from './auth.service';
import { environment } from '../../environments/environment';
import { DialogService } from './dialog.service';

// =====================================
// STATUS DA SOLICITAÇÃO
// =====================================

export type StatusAdocao =
  | 'pendente'
  | 'aprovada'
  | 'rejeitada';

// =====================================
// INTERFACE UTILIZADA PELO ANGULAR
// =====================================

export interface SolicitacaoAdocao {

  id: number;

  petId: number;

  pet: Pet;

  solicitante: Usuario;

  data: Date;

  status: StatusAdocao;

  motivacao?: string;

  observacao?: string;

  doadorId?: number;

  mediadorId?: number;

  nomeMediador?: string;

  dataAvaliacao?: string;

}

// =====================================
// DTO RECEBIDO DO BACKEND C#
// =====================================

interface PetAdocaoApi
  extends Omit<Pet, 'foto' | 'foto_url'> {

  foto?: string | null;

  foto_url?: string | null;

}

interface AdocaoApi {

  id: number;

  petId: number;

  nomePet: string;

  racaPet?: string | null;

  fotoPet?: string | null;

  adotanteId: number;

  nomeAdotante: string;

  emailAdotante?: string | null;

  telefoneAdotante?: string | null;

  doadorId: number;

  motivacao?: string | null;

  status: StatusAdocao;

  dataSolicitacao: string;

  mediadorId?: number | null;

  nomeMediador?: string | null;

  dataAvaliacao?: string | null;

  observacao?: string | null;

  pet?: PetAdocaoApi | null;

}

// =====================================
// DTO PARA SOLICITAR ADOÇÃO
// =====================================

export interface NovaSolicitacaoAdocao {

  petId: number;

  motivacao?: string;

}

// =====================================
// DTO PARA AVALIAÇÃO DO MEDIADOR
// =====================================

export interface AvaliacaoSolicitacaoAdocao {

  status: 'aprovada' | 'rejeitada';

  observacao?: string;

}

// =====================================
// ADOCAO SERVICE
// =====================================

@Injectable({
  providedIn: 'root'
})

export class AdocaoService {

  private readonly apiUrl =
    `${environment.apiUrl}/Adocao`;

  private _solicitacoes =
    new BehaviorSubject<SolicitacaoAdocao[]>([]);

  public solicitacoes$ =
    this._solicitacoes.asObservable();

  private erroSubject =
    new BehaviorSubject<string | null>(null);

  public erro$ =
    this.erroSubject.asObservable();

  private atualizar$ = new Subject<void>();

  constructor(

    private http: HttpClient,

    private authService: AuthService,

    private petsService: PetsService,

    private dialog: DialogService

  ) {

    // Atualizar as solicitações conforme
    // o usuário autenticado.

    this.authService.currentUser$

      .pipe(

        switchMap(usuario => {

          // Limpar dados da sessão anterior.

          this._solicitacoes.next([]);

          this.erroSubject.next(null);

          if (!usuario) {

            return of([] as SolicitacaoAdocao[]);

          }

          return this.atualizar$.pipe(

            startWith(undefined),

            switchMap(() =>

              this.buscarPorPerfil(usuario.role).pipe(

                tap(() => {

                  this.erroSubject.next(null);

                }),

                catchError(erro => {

                  this.erroSubject.next(

                    this.tratarErro(erro)

                  );

                  return of(
                    [] as SolicitacaoAdocao[]
                  );

                })

              )

            )

          );

        })

      )

      .subscribe(solicitacoes => {

        this._solicitacoes.next(solicitacoes);

      });

  }

  // =====================================
  // CONVERTER DTO C# PARA ANGULAR
  // =====================================

  private converterSolicitacao(
    dados: AdocaoApi
  ): SolicitacaoAdocao {

    if (!dados.pet) {

      throw new Error(

        'A API não retornou os dados completos do animal.'

      );

    }

    const pet: Pet = {

      ...dados.pet,

      foto:

        dados.pet.foto_url ||

        dados.pet.foto ||

        dados.fotoPet ||

        '',

      foto_url:

        dados.pet.foto_url ||

        dados.fotoPet ||

        undefined

    };

    const solicitante: Usuario = {

      id: dados.adotanteId,

      nome: dados.nomeAdotante,

      email: dados.emailAdotante ?? '',

      telefone: dados.telefoneAdotante ?? null,

      role: 'adotante',

      createdAt: ''

    };

    return {

      id: dados.id,

      petId: dados.petId,

      pet,

      solicitante,

      data: new Date(dados.dataSolicitacao),

      status: dados.status,

      motivacao: dados.motivacao ?? undefined,

      observacao: dados.observacao ?? undefined,

      doadorId: dados.doadorId,

      mediadorId: dados.mediadorId ?? undefined,

      nomeMediador: dados.nomeMediador ?? undefined,

      dataAvaliacao: dados.dataAvaliacao ?? undefined

    };

  }

  // =====================================
  // CONVERTER LISTA DE SOLICITAÇÕES
  // =====================================

  private converterLista(

    dados: AdocaoApi[]

  ): SolicitacaoAdocao[] {

    return dados.map(

      item => this.converterSolicitacao(item)

    );

  }

  // =====================================
  // CONSULTAR CONFORME PERFIL
  // =====================================

  private buscarPorPerfil(

    role: Usuario['role']

  ): Observable<SolicitacaoAdocao[]> {

    switch (role) {

      case 'mediador':

        return this.getTodasSolicitacoes();

      case 'adotante':

        return this.getMinhasSolicitacoes();

      case 'doador':

        return this.getMeusPetsSolicitacoes();

      default:

        return of([]);

    }

  }

  // =====================================
  // RECARREGAR SOLICITAÇÕES
  // =====================================

  loadSolicitacoes(): void {

    this.atualizar$.next();

  }

  // =====================================
  // TODAS AS SOLICITAÇÕES - MEDIADOR
  // GET /api/Adocao
  // =====================================

  getTodasSolicitacoes(): Observable<SolicitacaoAdocao[]> {

    return this.http

      .get<AdocaoApi[]>(this.apiUrl)

      .pipe(

        map(dados => this.converterLista(dados))

      );

  }

  // =====================================
  // SOLICITAÇÕES PENDENTES - MEDIADOR
  // =====================================

  getSolicitacoesPendentes(): Observable<SolicitacaoAdocao[]> {

    return this.http

      .get<AdocaoApi[]>(

        `${this.apiUrl}/pendentes`

      )

      .pipe(

        map(dados => this.converterLista(dados))

      );

  }

  // =====================================
  // MINHAS SOLICITAÇÕES - ADOTANTE
  // =====================================

  getMinhasSolicitacoes(): Observable<SolicitacaoAdocao[]> {

    return this.http

      .get<AdocaoApi[]>(

        `${this.apiUrl}/minhas`

      )

      .pipe(

        map(dados => this.converterLista(dados))

      );

  }

  // =====================================
  // SOLICITAÇÕES DOS ANIMAIS - DOADOR
  // =====================================

  getMeusPetsSolicitacoes(): Observable<SolicitacaoAdocao[]> {

    return this.http

      .get<AdocaoApi[]>(

        `${this.apiUrl}/meus-pets`

      )

      .pipe(

        map(dados => this.converterLista(dados))

      );

  }

  // =====================================
  // SOLICITAR ADOÇÃO - ADOTANTE
  // POST /api/Adocao
  // =====================================

  solicitarAdocao(

    dados: NovaSolicitacaoAdocao

  ): Observable<SolicitacaoAdocao> {

    const payload = {

      petId: dados.petId,

      motivacao: dados.motivacao?.trim() || null

    };

    return this.http

      .post<AdocaoApi>(

        this.apiUrl,

        payload

      )

      .pipe(

        map(resultado =>

          this.converterSolicitacao(resultado)

        ),

        tap(() => {

          this.loadSolicitacoes();

        })

      );

  }

  // =====================================
  // AVALIAR SOLICITAÇÃO - MEDIADOR
  // PATCH /api/Adocao/{id}/avaliar
  // =====================================

  avaliarSolicitacao(

    id: number,

    dados: AvaliacaoSolicitacaoAdocao

  ): Observable<SolicitacaoAdocao> {

    const payload = {

      status: dados.status,

      observacao: dados.observacao?.trim() || null

    };

    return this.http

      .patch<AdocaoApi>(

        `${this.apiUrl}/${id}/avaliar`,

        payload

      )

      .pipe(

        map(resultado =>

          this.converterSolicitacao(resultado)

        ),

        tap(() => {

          // Recarregar solicitações, pois
          // outras podem ter sido rejeitadas
          // automaticamente pelo backend.

          this.loadSolicitacoes();

          // Atualizar animais disponíveis.

          this.petsService.emitChange();

        })

      );

  }

  // =====================================
  // COMPATIBILIDADE COM COMPONENTES ANTIGOS
  // =====================================

  novaSolicitacao(

    pet: Pet,

    _solicitante: Usuario

  ): void {

    // O backend identifica o adotante
    // através do token JWT.

    if (

      !this.authService.isAuthenticated() ||

      this.authService.currentUser?.role !== 'adotante'

    ) {

      this.dialog.aviso('Somente adotantes podem solicitar adoção.');

      return;

    }

    this.solicitarAdocao({

      petId: pet.id

    }).subscribe({

      next: () => {

        this.dialog.sucesso(

          'Solicitação enviada! Aguarde a avaliação do mediador.'

        );

      },

      error: erro => {

        this.dialog.erro(this.tratarErro(erro));

      }

    });

  }

  // =====================================
  // APROVAR SOLICITAÇÃO
  // =====================================

  aprovarSolicitacao(id: number): void {

    if (

      this.authService.currentUser?.role !== 'mediador'

    ) {

      this.dialog.aviso('Somente mediadores podem aprovar adoções.');

      return;

    }

    this.avaliarSolicitacao(

      id,

      {
        status: 'aprovada'
      }

    ).subscribe({

      next: () => {

        this.dialog.sucesso('Adoção aprovada com sucesso!');

      },

      error: erro => {

        this.dialog.erro(this.tratarErro(erro));

      }

    });

  }

  // =====================================
  // REJEITAR SOLICITAÇÃO
  // =====================================

  rejeitarSolicitacao(id: number): void {

    if (

      this.authService.currentUser?.role !== 'mediador'

    ) {

      this.dialog.aviso('Somente mediadores podem rejeitar adoções.');

      return;

    }

    this.avaliarSolicitacao(

      id,

      {
        status: 'rejeitada'
      }

    ).subscribe({

      next: () => {

        this.dialog.sucesso('Solicitação rejeitada.');

      },

      error: erro => {

        this.dialog.erro(this.tratarErro(erro));

      }

    });

  }

  // =====================================
  // SOLICITAÇÕES DO USUÁRIO AUTENTICADO
  // =====================================

  getSolicitacoesPorUsuario(

    email: string

  ): Observable<SolicitacaoAdocao[]> {

    return this.solicitacoes$.pipe(

      map(solicitacoes => {

        const usuario = this.authService.currentUser;

        if (

          !usuario ||

          usuario.role !== 'adotante' ||

          usuario.email.toLowerCase() !== email.toLowerCase()

        ) {

          return [];

        }

        return solicitacoes;

      })

    );

  }

  // =====================================
  // PRESERVAR HISTÓRICO DO MYSQL
  // =====================================

  limparHistoricoSolicitacoes(

    _email: string

  ): void {

    this.dialog.info(

      'O histórico de adoções é preservado no banco de dados.'

    );

  }

  // =====================================
  // TRATAMENTO DE ERROS
  // =====================================

  private tratarErro(erro: unknown): string {

    if (erro instanceof HttpErrorResponse) {

      if (erro.status === 0) {

        return 'Não foi possível conectar à PetsAPI.';

      }

      if (erro.status === 401) {

        return 'Sua sessão expirou. Faça login novamente.';

      }

      if (erro.status === 403) {

        return 'Você não possui permissão para esta operação.';

      }

      if (erro.error?.errors) {

        return Object.values(erro.error.errors)

          .flat()

          .map(String)

          .join('\n');

      }

      if (erro.error?.mensagem) {

        return erro.error.mensagem;

      }

      if (erro.error?.error) {

        return erro.error.error;

      }

      if (erro.status === 404) {

        return 'Animal ou solicitação não encontrada.';

      }

      if (erro.status === 409) {

        return 'Conflito na solicitação. Atualize os dados e tente novamente.';

      }

    }

    if (erro instanceof Error) {

      return erro.message;

    }

    return 'Não foi possível realizar a operação.';

  }

}
