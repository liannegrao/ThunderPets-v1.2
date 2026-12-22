
import {
  Component,
  HostListener,
  OnDestroy,
  OnInit
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';

import {
  AuthService,
  Usuario
} from '../../services/auth.service';

import {
  PetsService,
  Pet
} from '../../services/pets.service';

import {
  AdocaoService,
  SolicitacaoAdocao
} from '../../services/adocao.service';

import { DialogService } from '../../services/dialog.service';

import {
  Subject,
  takeUntil,
  finalize
} from 'rxjs';

// =====================================
// INTERFACE DO ANIMAL
// =====================================

interface PetDoador {
  id: number;
  nome: string;
  especie: string;
  raca: string;
  porte: string;
  genero?: string | null;
  energia: string;
  foto: string;
  foto_url?: string;

  status:
    | 'disponivel'
    | 'adotado'
    | 'em_analise'
    | 'pendente'
    | 'aprovado'
    | 'rejeitado'
    | 'desconhecido';

  dataCadastro: string;
  descricao: string;
  localizacao: string;
  idade: number | null;
  personalidade: string;
  saude: string;
  cuidados: string;
  historia: string;
  casaIdeal: string;
  vacinado?: boolean | null;
  vermifugado?: boolean | null;
  castrado?: boolean | null;
  necessidadesEspeciais?: string | null;
  caracteristicas_positivas?: string;
}

// =====================================
// INTERFACE DOS INTERESSADOS
// =====================================

interface UsuarioInteressado {
  id: string;
  nome: string;
  email: string;
  telefone: string;
  dataInteresse: string;
}

// =====================================
// COMPONENTE
// =====================================

@Component({
  selector: 'app-painel-doador',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './painel-doador.component.html',
  styleUrl: './painel-doador.component.css'
})

export class PainelDoadorComponent
  implements OnInit, OnDestroy {

  // =====================================
  // VARIÁVEIS
  // =====================================

  public currentUser: Usuario | null = null;

  public meusPets: PetDoador[] = [];

  public solicitacoes: SolicitacaoAdocao[] = [];

  public selectedPet: PetDoador | null = null;

  public interessados: UsuarioInteressado[] = [];

  public showInteressados = false;

  public showDetalhes = false;

  public petDetalhes: PetDoador | null = null;

  public isLoading = false;

  public isLoadingSolicitacoes = false;

  public erroMensagem = '';

  public erroSolicitacoes = '';

  private destroy$ = new Subject<void>();

  private sessaoAlterada$ = new Subject<void>();

  private excluindoIds = new Set<number>();

  // =====================================
  // ESTATÍSTICAS
  // =====================================

  public stats = {
    totalPets: 0,
    petsDisponiveis: 0,
    petsAdotados: 0,
    totalSolicitacoes: 0
  };

  constructor(
    private authService: AuthService,
    private petsService: PetsService,
    private adocaoService: AdocaoService,
    private router: Router,
    private dialog: DialogService
  ) {}

  // =====================================
  // INICIALIZAÇÃO
  // =====================================

  ngOnInit(): void {

    this.authService.currentUser$
      .pipe(takeUntil(this.destroy$))
      .subscribe(user => {

        this.sessaoAlterada$.next();

        this.currentUser = user;

        this.meusPets = [];
        this.solicitacoes = [];

        this.erroMensagem = '';
        this.erroSolicitacoes = '';

        this.isLoading = false;
        this.isLoadingSolicitacoes = false;

        this.fecharModal();

        this.atualizarEstatisticas();

        if (!user) {

          this.router.navigate(['/auth'], {
            queryParams: {
              returnUrl: '/meu-painel'
            }
          });

          return;

        }

        if (user.role !== 'doador') {

          this.router.navigate([
            this.authService.getPanelRoute(user.role)
          ]);

          return;

        }

        this.carregarMeusPets();

        this.carregarSolicitacoes();

      });

  }

  ngOnDestroy(): void {

    this.sessaoAlterada$.next();
    this.sessaoAlterada$.complete();

    this.destroy$.next();
    this.destroy$.complete();

  }

  // =====================================
  // CARREGAR ANIMAIS DO DOADOR
  // GET /api/Pets/meus
  // =====================================

  carregarMeusPets(): void {

    const usuario = this.currentUser;

    if (!usuario || usuario.role !== 'doador') {
      return;
    }

    if (this.isLoading) {
      return;
    }

    this.isLoading = true;

    this.erroMensagem = '';

    this.petsService.loadMeusPets()
      .pipe(
        takeUntil(this.destroy$),
        takeUntil(this.sessaoAlterada$),

        finalize(() => {
          this.isLoading = false;
        })
      )
      .subscribe({

        next: (pets: Pet[]) => {

          if (this.currentUser !== usuario) {
            return;
          }

          this.meusPets = pets.map(pet => ({

            id: pet.id,

            nome: pet.nome,

            especie: pet.especie,

            raca: pet.raca,

            porte: pet.porte,

            genero: pet.genero,

            energia: pet.energia,

            foto:
              pet.foto_url ||
              pet.foto ||
              '/img/THUNDERPETS (4) (1).png',

            foto_url: pet.foto_url,

            status: this.normalizarStatus(
              pet.status,
              pet.adotado
            ),

            dataCadastro:
              pet.dataCadastro || '',

            descricao:
              pet.descricao || '',

            localizacao:
              pet.localizacao || '',

            idade: pet.idade ?? null,

            personalidade:
              pet.personalidade || '',

            saude:
              pet.saude || '',

            cuidados:
              pet.cuidados || '',

            historia:
              pet.historia || '',

            casaIdeal:
              pet.casaIdeal || '',

            vacinado: pet.vacinado,

            vermifugado: pet.vermifugado,

            castrado: pet.castrado,

            necessidadesEspeciais:
              pet.necessidadesEspeciais,

            caracteristicas_positivas:
              pet.caracteristicas_positivas || ''

          }));

          this.atualizarEstatisticas();

          console.log(
            'Animais do doador carregados:',
            this.meusPets.length
          );

        },

        error: error => {

          console.error(
            'Erro ao carregar animais:',
            error
          );

          this.meusPets = [];

          this.erroMensagem =
            'Não foi possível carregar seus animais.';

          this.atualizarEstatisticas();

        }

      });

  }

  // =====================================
  // NORMALIZAR STATUS
  // =====================================

  private normalizarStatus(
    status: string | undefined,
    adotado: boolean
  ): PetDoador['status'] {

    if (adotado) {
      return 'adotado';
    }

    switch (status) {

      case 'pendente':
      case 'aprovado':
      case 'rejeitado':
      case 'adotado':
      case 'disponivel':
      case 'em_analise':

        return status;

      default:

        return 'desconhecido';

    }

  }

  // =====================================
  // CARREGAR SOLICITAÇÕES DE ADOÇÃO
  // GET /api/Adocao/meus-pets
  // =====================================

  carregarSolicitacoes(): void {

    const usuario = this.currentUser;

    if (!usuario || usuario.role !== 'doador') {
      return;
    }

    if (this.isLoadingSolicitacoes) {
      return;
    }

    this.isLoadingSolicitacoes = true;

    this.erroSolicitacoes = '';

    this.adocaoService.getMeusPetsSolicitacoes()
      .pipe(

        takeUntil(this.destroy$),

        takeUntil(this.sessaoAlterada$),

        finalize(() => {
          this.isLoadingSolicitacoes = false;
        })

      )
      .subscribe({

        next: solicitacoes => {

          if (this.currentUser !== usuario) {
            return;
          }

          // O backend retorna somente solicitações
          // relacionadas aos animais deste doador.

          this.solicitacoes = [...solicitacoes]
            .sort((a, b) =>
              new Date(b.data).getTime() -
              new Date(a.data).getTime()
            );

          if (this.selectedPet) {

            this.interessados =
              this.carregarInteressados(
                this.selectedPet.id
              );

          }

          this.atualizarEstatisticas();

        },

        error: error => {

          console.error(
            'Erro ao carregar solicitações:',
            error
          );

          this.solicitacoes = [];

          this.interessados = [];

          this.erroSolicitacoes =
            'Não foi possível carregar as solicitações.';

          this.atualizarEstatisticas();

        }

      });

  }

  // =====================================
  // ATUALIZAR DADOS DO PAINEL
  // =====================================

  atualizarPainel(): void {

    this.carregarMeusPets();

    this.carregarSolicitacoes();

  }

  // Atualizar ao retornar para a janela do navegador

  @HostListener('window:focus')
  onWindowFocus(): void {

    if (this.currentUser?.role === 'doador') {

      this.atualizarPainel();

    }

  }

  // =====================================
  // VISUALIZAR INTERESSADOS
  // =====================================

  verInteressados(pet: PetDoador): void {

    this.selectedPet = pet;

    this.interessados =
      this.carregarInteressados(pet.id);

    this.showInteressados = true;

    this.carregarSolicitacoes();

  }

  private carregarInteressados(
    petId: number
  ): UsuarioInteressado[] {

    const interessados =
      new Map<string, UsuarioInteressado>();

    this.solicitacoes

      .filter(s =>
        s.petId === petId &&
        (
          s.status === 'pendente' ||
          s.status === 'aprovada'
        )
      )

      .forEach(s => {

        const usuario = s.solicitante;

        if (!usuario || usuario.id == null) {
          return;
        }

        const id = String(usuario.id);

        if (interessados.has(id)) {
          return;
        }

        interessados.set(id, {

          id,

          nome: usuario.nome,

          email: '',

          telefone: '',

          dataInteresse:
            new Date(s.data).toISOString()

        });

      });

    return Array.from(interessados.values());

  }

  // =====================================
  // EDITAR ANIMAL
  // =====================================

  editarPet(pet: PetDoador): void {

    if (pet.status === 'adotado') {

      this.dialog.aviso(
        'Animais adotados não podem ser editados.'
      );

      return;

    }

    this.router.navigate(['/cadastrar-pet'], {

      queryParams: {

        edit: 'true',

        id: pet.id

      }

    });

  }

  // =====================================
  // EXCLUIR ANIMAL
  // DELETE /api/Pets/{id}
  // =====================================

  async excluirPet(pet: PetDoador): Promise<void> {

    const usuario = this.currentUser;

    if (!usuario || usuario.role !== 'doador') {
      return;
    }

    if (pet.status === 'adotado') {

      this.dialog.aviso(
        'Animais adotados devem permanecer no histórico.'
      );

      return;

    }

    if (this.excluindoIds.has(pet.id)) {
      return;
    }

    const confirmado = await this.dialog.confirmarIrreversivel({
      titulo: 'Excluir animal',
      mensagem: `Deseja excluir ${pet.nome}? Esta ação não poderá ser desfeita.`,
      confirmar: 'Excluir'
    });

    if (!confirmado) {
      return;
    }

    this.excluindoIds.add(pet.id);

    this.petsService.deletePet(pet.id)
      .pipe(

        takeUntil(this.destroy$),

        takeUntil(this.sessaoAlterada$),

        finalize(() => {

          this.excluindoIds.delete(pet.id);

        })

      )
      .subscribe({

        next: () => {

          if (this.currentUser !== usuario) {
            return;
          }

          this.meusPets = this.meusPets.filter(
            p => p.id !== pet.id
          );

          this.atualizarEstatisticas();

          this.dialog.sucesso('Animal excluído com sucesso!');

          this.atualizarPainel();

        },

        error: error => {

          console.error(
            'Erro ao excluir animal:',
            error
          );

          this.dialog.erro(

            error.error?.mensagem ||

            error.error?.error ||

            'Não foi possível excluir o animal.'

          );

        }

      });

  }

  // =====================================
  // ADICIONAR NOVO ANIMAL
  // =====================================

  adicionarNovoPet(): void {

    this.router.navigate(['/cadastrar-pet']);

  }

  // =====================================
  // FECHAR MODAL
  // =====================================

  fecharModal(): void {

    this.showInteressados = false;

    this.selectedPet = null;

    this.interessados = [];

  }

  abrirDetalhes(pet: PetDoador): void {
    this.petDetalhes = pet;
    this.showDetalhes = true;
  }

  fecharDetalhes(): void {
    this.showDetalhes = false;
    this.petDetalhes = null;
  }

  textoOuNaoInformado(value: string | null | undefined): string {
    const texto = String(value || '').trim();
    return texto ? texto : 'Não informado';
  }

  simNaoOuNaoInformado(value: boolean | null | undefined): string {
    if (value === true) {
      return 'Sim';
    }

    if (value === false) {
      return 'Não';
    }

    return 'Não informado';
  }

  rotuloGenero(value: string | null | undefined): string {
    const chave = String(value || '')
      .trim()
      .toLocaleLowerCase('pt-BR')
      .normalize('NFD')
      .replace(/\p{M}/gu, '');

    if (chave === 'macho') {
      return 'Macho';
    }

    if (chave === 'femea') {
      return 'Fêmea';
    }

    return 'Não informado';
  }

  @HostListener('document:keydown.escape')

  onEscape(): void {

    if (this.showInteressados) {

      this.fecharModal();

    }

  }

  // =====================================
  // FORMATAR DATA
  // =====================================

  formatarData(dataISO: string | Date): string {

    if (!dataISO) {

      return 'Não informada';

    }

    const data = new Date(dataISO);

    if (Number.isNaN(data.getTime())) {

      return 'Não informada';

    }

    return data.toLocaleDateString('pt-BR');

  }

  // =====================================
  // STATUS DOS ANIMAIS E SOLICITAÇÕES
  // =====================================

  getStatusBadge(
    status: string
  ): { text: string; class: string } {

    switch (status) {

      case 'disponivel':

        return {
          text: 'Disponível',
          class: 'status-disponivel'
        };

      case 'aprovado':

        return {
          text: 'Aprovado',
          class: 'status-disponivel'
        };

      case 'adotado':

        return {
          text: 'Adotado',
          class: 'status-adotado'
        };

      case 'em_analise':
      case 'pendente':

        return {
          text: 'Aguardando aprovação',
          class: 'status-analise'
        };

      case 'rejeitado':

        return {
          text: 'Rejeitado',
          class: 'status-adotado'
        };

      case 'aprovada':

        return {
          text: 'Aprovada',
          class: 'status-disponivel'
        };

      case 'rejeitada':

        return {
          text: 'Rejeitada',
          class: 'status-adotado'
        };

      default:

        return {
          text: 'Não informado',
          class: 'status-default'
        };

    }

  }

  // =====================================
  // ESTATÍSTICAS DAS SOLICITAÇÕES
  // =====================================

  getSolicitacoesStats() {

    return {

      pendentes:

        this.solicitacoes.filter(
          s => s.status === 'pendente'
        ).length,

      aprovadas:

        this.solicitacoes.filter(
          s => s.status === 'aprovada'
        ).length,

      rejeitadas:

        this.solicitacoes.filter(
          s => s.status === 'rejeitada'
        ).length

    };

  }

  // =====================================
  // ATUALIZAR ESTATÍSTICAS
  // =====================================

  atualizarEstatisticas(): void {

    this.stats.totalPets =
      this.meusPets.length;

    this.stats.petsDisponiveis =
      this.meusPets.filter(pet =>
        pet.status === 'aprovado' ||
        pet.status === 'disponivel'
      ).length;

    this.stats.petsAdotados =
      this.meusPets.filter(pet =>
        pet.status === 'adotado'
      ).length;

    this.stats.totalSolicitacoes =
      this.solicitacoes.length;

  }

  // =====================================
  // FORMATAR TELEFONE
  // =====================================

  formatarTelefone(
    telefone: string
  ): string {

    return (telefone || '')
      .replace(/[^\d]/g, '');

  }

}
