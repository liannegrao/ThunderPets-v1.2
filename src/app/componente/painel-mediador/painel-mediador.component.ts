import {
  Component,
  HostListener,
  OnDestroy,
  OnInit,
  inject
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Subject, finalize, takeUntil } from 'rxjs';

import {
  AuthService,
  Usuario
} from '../../services/auth.service';

import {
  PetsService,
  Pet
} from '../../services/pets.service';

import {
  DepoimentoService,
  Depoimento
} from '../../services/depoimento.service';

import {
  AdocaoService,
  SolicitacaoAdocao
} from '../../services/adocao.service';

// =====================================
// INTERFACES
// =====================================

interface Estatistica {
  titulo: string;
  valor: string | number;
  icone: string;
  cor: string;
}

type StatusPet =
  | 'pendente'
  | 'aprovado'
  | 'adotado'
  | 'rejeitado'
  | 'desconhecido';

type Aba =
  | 'dashboard'
  | 'pets'
  | 'usuarios'
  | 'depoimentos'
  | 'relatorios'
  | 'solicitacoes-adocao';

interface PetComDoador {
  id: number;
  nome: string;
  especie: 'cachorro' | 'gato';
  raca: string;
  porte: 'pequeno' | 'medio' | 'grande';
  energia: string;
  foto: string;
  foto_url?: string;
  status: StatusPet;
  dataCadastro: string;
  descricao: string;
  localizacao: string;
  doadorId?: number;
  nomeDoador?: string;

  doador?: Pick<Usuario, 'nome' | 'email' | 'role'>
    & Partial<Usuario>;

  adotado: boolean;
  idade: number | null;
  personalidade?: string;
  beneficioEmocional?: string;
}

// =====================================
// COMPONENTE
// =====================================

@Component({
  selector: 'app-painel-mediador',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './painel-mediador.component.html',
  styleUrl: './painel-mediador.component.css'
})
export class PainelMediadorComponent
  implements OnInit, OnDestroy {

  // =====================================
  // SERVICES
  // =====================================

  private authService = inject(AuthService);
  private petsService = inject(PetsService);
  private depoimentoService = inject(DepoimentoService);
  private adocaoService = inject(AdocaoService);
  private router = inject(Router);

  private destroy$ = new Subject<void>();
  private destruido = false;

  private petsEmOperacao = new Set<number>();
  private depoimentosEmOperacao = new Set<number>();
  private usuariosEmOperacao = new Set<number>();
  private solicitacoesEmOperacao = new Set<number>();

  // =====================================
  // VARIÁVEIS
  // =====================================

  currentUser?: Usuario;

  pets: PetComDoador[] = [];
  usuarios: Usuario[] = [];
  depoimentos: Depoimento[] = [];
  solicitacoesAdocao: SolicitacaoAdocao[] = [];

  activeTab: Aba = 'dashboard';

  taxaDeAdocao = '0%';
  erroMensagem = '';

  isLoadingPets = false;
  isLoadingSolicitacoes = false;

  readonly avisoAdocao =
    'A adoção deve ser concluída pela aprovação de uma solicitação.';

  // =====================================
  // ESTATÍSTICAS
  // =====================================

  estatisticas: Estatistica[] = [
    {
      titulo: 'Pets Cadastrados',
      valor: 0,
      icone: '🐾',
      cor: 'var(--color-primary)'
    },
    {
      titulo: 'Usuários Ativos',
      valor: 0,
      icone: '👥',
      cor: 'var(--color-accent)'
    },
    {
      titulo: 'Adoções Realizadas',
      valor: 0,
      icone: '❤️',
      cor: 'var(--color-success)'
    },
    {
      titulo: 'Solicitações Pendentes',
      valor: 0,
      icone: '💌',
      cor: 'var(--color-warning)'
    }
  ];

  // =====================================
  // VARIÁVEIS UTILIZADAS PELO HTML
  // =====================================

  isEditing = false;
  editingPet: PetComDoador | null = null;
  editedData: Partial<PetComDoador> = {};

  isEditingDepoimento = false;
  editingDepoimento: Depoimento | null = null;
  editingDepoimentoData: Partial<Depoimento> = {};

  // =====================================
  // INICIALIZAÇÃO
  // =====================================

  ngOnInit(): void {
    this.authService.currentUser$
      .pipe(takeUntil(this.destroy$))
      .subscribe(user => {

        this.currentUser = user || undefined;

        this.pets = [];
        this.usuarios = [];
        this.depoimentos = [];
        this.solicitacoesAdocao = [];

        this.erroMensagem = '';
        this.isLoadingPets = false;
        this.isLoadingSolicitacoes = false;

        this.cancelEditPet();
        this.cancelarEdicaoDepoimento();
        this.atualizarEstatisticas();

        if (!user) {
          this.router.navigate(['/auth'], {
            queryParams: {
              returnUrl: '/painel-mediador'
            }
          });
          return;
        }

        if (user.role !== 'mediador') {
          this.router.navigate([
            this.authService.getPanelRoute(user.role)
          ]);
          return;
        }

        this.loadPets();
        void this.loadUsuarios();
        this.loadDepoimentos();
        this.loadSolicitacoesAdocao();
      });
  }

  ngOnDestroy(): void {
    this.destruido = true;
    this.destroy$.next();
    this.destroy$.complete();
  }

  // =====================================
  // VERIFICAR SESSÃO
  // =====================================

  private sessaoValida(usuario: Usuario): boolean {
    return !this.destruido &&
      this.currentUser === usuario &&
      usuario.role === 'mediador';
  }

  // =====================================
  // TRATAMENTO DE ERROS
  // =====================================

  private mostrarErro(erro: any, fallback: string): void {
    console.error(fallback, erro);

    this.erroMensagem =
      erro?.error?.mensagem ||
      erro?.error?.error ||
      fallback;

    alert(this.erroMensagem);
  }

  // =====================================
  // NORMALIZAR STATUS
  // =====================================

  private normalizarStatus(pet: Pet): StatusPet {
    if (pet.adotado || pet.status === 'adotado') {
      return 'adotado';
    }

    switch (pet.status) {
      case 'pendente':
      case 'aprovado':
      case 'rejeitado':
        return pet.status;

      case 'disponivel':
        return 'aprovado';

      default:
        return 'desconhecido';
    }
  }

  // =====================================
  // CONVERTER ANIMAL DA API
  // =====================================

  private converterPet(pet: Pet): PetComDoador {
    return {
      ...pet,
      idade: pet.idade ?? null,
      status: this.normalizarStatus(pet),
      adotado: pet.adotado || pet.status === 'adotado',
      dataCadastro: pet.dataCadastro || '',
      descricao: pet.descricao || '',
      localizacao: pet.localizacao || '',
      foto:
        pet.foto_url ||
        pet.foto ||
        '/img/THUNDERPETS (4) (1).png',
      doador: undefined
    };
  }

  // =====================================
  // ASSOCIAR ANIMAL AO DOADOR
  // =====================================

  private associarDoadores(): void {
    this.pets = this.pets.map(pet => {
      const doador = this.usuarios.find(
        u => pet.doadorId !== undefined &&
             u.id === pet.doadorId
      );

      return {
        ...pet,
        doador: doador || (
          pet.nomeDoador
            ? {
                id: pet.doadorId,
                nome: pet.nomeDoador,
                email: '',
                role: 'doador'
              }
            : undefined
        )
      };
    });
  }

  // =====================================
  // CARREGAR TODOS OS ANIMAIS
  // =====================================

  private loadPets(): void {
    const usuario = this.currentUser;

    if (!usuario || usuario.role !== 'mediador') {
      return;
    }

    this.isLoadingPets = true;

    this.petsService.loadAllPetsTodos()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: pets => {
          if (!this.sessaoValida(usuario)) {
            return;
          }

          this.pets = pets.map(
            pet => this.converterPet(pet)
          );

          this.associarDoadores();
          this.isLoadingPets = false;
          this.atualizarEstatisticas();
        },

        error: erro => {
          if (!this.sessaoValida(usuario)) {
            return;
          }

          this.isLoadingPets = false;

          this.mostrarErro(
            erro,
            'Não foi possível carregar os animais.'
          );
        }
      });
  }

  // =====================================
  // CARREGAR USUÁRIOS
  // =====================================

  private async loadUsuarios(): Promise<void> {
    const usuario = this.currentUser;

    if (!usuario || usuario.role !== 'mediador') {
      return;
    }

    try {
      const usuarios =
        await this.authService.carregarUsuarios();

      if (!this.sessaoValida(usuario)) {
        return;
      }

      this.usuarios = usuarios;
      this.associarDoadores();
      this.atualizarEstatisticas();

    } catch (erro) {
      if (this.sessaoValida(usuario)) {
        this.mostrarErro(
          erro,
          'Não foi possível carregar os usuários.'
        );
      }
    }
  }

  // =====================================
  // CARREGAR DEPOIMENTOS
  // =====================================

  private loadDepoimentos(): void {
    const usuario = this.currentUser;

    if (!usuario || usuario.role !== 'mediador') {
      return;
    }

    this.depoimentoService.getTodosDepoimentos()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: depoimentos => {
          if (this.sessaoValida(usuario)) {
            this.depoimentos = depoimentos;
          }
        },

        error: erro => {
          if (this.sessaoValida(usuario)) {
            this.mostrarErro(
              erro,
              'Não foi possível carregar os depoimentos.'
            );
          }
        }
      });
  }

  // =====================================
  // CARREGAR SOLICITAÇÕES DE ADOÇÃO
  // =====================================

  private loadSolicitacoesAdocao(): void {
    const usuario = this.currentUser;

    if (!usuario || usuario.role !== 'mediador') {
      return;
    }

    this.isLoadingSolicitacoes = true;

    this.adocaoService.getSolicitacoesPendentes()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: solicitacoes => {
          if (!this.sessaoValida(usuario)) {
            return;
          }

          this.solicitacoesAdocao = solicitacoes
            .filter(s => s.status === 'pendente')
            .sort((a, b) =>
              new Date(b.data).getTime() -
              new Date(a.data).getTime()
            );

          this.isLoadingSolicitacoes = false;
          this.atualizarEstatisticas();
        },

        error: erro => {
          if (!this.sessaoValida(usuario)) {
            return;
          }

          this.isLoadingSolicitacoes = false;

          this.mostrarErro(
            erro,
            'Não foi possível carregar as solicitações.'
          );
        }
      });
  }

  // =====================================
  // ATUALIZAR ESTATÍSTICAS
  // =====================================

  private atualizarEstatisticas(): void {
    this.estatisticas[0].valor = this.pets.length;

    this.estatisticas[1].valor =
      this.getUsuariosAtivosCount();

    this.estatisticas[2].valor =
      this.getAdoptedPetsCount();

    this.estatisticas[3].valor =
      this.solicitacoesAdocao.filter(
        s => s.status === 'pendente'
      ).length;

    const totalPets = this.pets.length;
    const totalAdotados = this.getAdoptedPetsCount();

    this.taxaDeAdocao = totalPets > 0
      ? ((totalAdotados / totalPets) * 100).toFixed(1) + '%'
      : '0%';
  }

  // =====================================
  // FILTRAR ANIMAIS
  // =====================================

  getPetsPorStatus(status: string): PetComDoador[] {
    switch (status) {
      case 'pendente':
        return this.pets.filter(
          p => p.status === 'pendente'
        );

      case 'aprovado':
      case 'disponivel':
        return this.pets.filter(
          p => p.status === 'aprovado' && !p.adotado
        );

      case 'adotado':
        return this.pets.filter(p => p.adotado);

      case 'rejeitado':
        return this.pets.filter(
          p => p.status === 'rejeitado'
        );

      case 'desconhecido':
        return this.pets.filter(
          p => p.status === 'desconhecido'
        );

      default:
        return this.pets;
    }
  }

  // =====================================
  // FILTRAR USUÁRIOS
  // =====================================

  getUsuariosPorRole(role: string): Usuario[] {
    return this.usuarios.filter(u => u.role === role);
  }

  getDoadoresEAdotantes(): Usuario[] {
    return this.usuarios.filter(
      u => u.role === 'doador' || u.role === 'adotante'
    );
  }

  getDoadoresEAdotantesAtivosCount(): number {
    return this.getDoadoresEAdotantes()
      .filter(u => u.ativo === true)
      .length;
  }

  getUsuariosAtivosCount(): number {
    return this.usuarios.filter(
      u => u.ativo === true
    ).length;
  }

  podeDesativar(alvo: Usuario): boolean {
    const atual = this.currentUser;

    if (!atual || atual.role !== 'mediador') {
      return false;
    }

    if (!alvo.id || alvo.id <= 0) {
      return false;
    }

    if (alvo.role === 'mediador' || alvo.ativo === false) {
      return false;
    }

    if (alvo.id === atual.id) {
      return false;
    }

    if (
      alvo.email.toLowerCase() ===
      atual.email.toLowerCase()
    ) {
      return false;
    }

    return true;
  }

  getRoleLabel(role: string): string {
    switch (role) {
      case 'mediador': return 'Mediador';
      case 'adotante': return 'Adotante';
      case 'doador': return 'Doador';
      case 'voluntario': return 'Voluntário';
      case 'comum': return 'Usuário Comum';
      default: return 'Usuário';
    }
  }

  // =====================================
  // STATUS
  // =====================================

  getStatusLabel(status: string): string {
    switch (status) {
      case 'pendente': return 'Pendente';
      case 'aprovado': return 'Aprovado';
      case 'adotado': return 'Adotado';
      case 'rejeitado': return 'Rejeitado';
      case 'aprovada': return 'Aprovada';
      case 'rejeitada': return 'Rejeitada';
      default: return 'Indefinido';
    }
  }

  getStatusColor(status: string): string {
    switch (status) {
      case 'pendente':
        return '#f59e0b';

      case 'aprovado':
      case 'aprovada':
        return '#10b981';

      case 'adotado':
        return '#3b82f6';

      case 'rejeitado':
      case 'rejeitada':
        return '#ef4444';

      default:
        return '#6b7280';
    }
  }

  // =====================================
  // AVALIAR ANIMAL
  // =====================================

  private avaliarPet(
    pet: PetComDoador,
    status: 'aprovado' | 'rejeitado'
  ): void {

    const usuario = this.currentUser;

    if (!usuario || usuario.role !== 'mediador') {
      return;
    }

    if (pet.status !== 'pendente' || pet.adotado) {
      alert('Somente animais pendentes podem ser avaliados.');
      return;
    }

    if (this.petsEmOperacao.has(pet.id)) {
      return;
    }

    this.petsEmOperacao.add(pet.id);

    this.petsService.avaliarPet(pet.id, status)
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => {
          this.petsEmOperacao.delete(pet.id);
        })
      )
      .subscribe({
        next: () => {
          if (!this.sessaoValida(usuario)) {
            return;
          }

          this.loadPets();

          alert(
            status === 'aprovado'
              ? 'Animal aprovado com sucesso!'
              : 'Animal rejeitado.'
          );
        },

        error: erro => {
          if (this.sessaoValida(usuario)) {
            this.mostrarErro(
              erro,
              'Não foi possível avaliar o animal.'
            );

            this.loadPets();
          }
        }
      });
  }

  aprovarPet(pet: PetComDoador): void {
    this.avaliarPet(pet, 'aprovado');
  }

  rejeitarPet(pet: PetComDoador): void {
    if (confirm('Deseja rejeitar este animal?')) {
      this.avaliarPet(pet, 'rejeitado');
    }
  }

  // =====================================
  // EXCLUIR ANIMAL
  // =====================================

  excluirPet(pet: PetComDoador): void {
    const usuario = this.currentUser;

    if (!usuario || usuario.role !== 'mediador') {
      return;
    }

    if (pet.adotado) {
      alert('O histórico de animais adotados deve ser preservado.');
      return;
    }

    if (this.petsEmOperacao.has(pet.id)) {
      return;
    }

    if (!confirm(`Deseja excluir ${pet.nome}?`)) {
      return;
    }

    this.petsEmOperacao.add(pet.id);

    this.petsService.deletePet(pet.id)
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => {
          this.petsEmOperacao.delete(pet.id);
        })
      )
      .subscribe({
        next: () => {
          if (!this.sessaoValida(usuario)) {
            return;
          }

          this.loadPets();
          alert('Animal excluído com sucesso!');
        },

        error: erro => {
          if (this.sessaoValida(usuario)) {
            this.mostrarErro(
              erro,
              'Não foi possível excluir o animal.'
            );
          }
        }
      });
  }

  // =====================================
  // CADASTRO E EDIÇÃO
  // =====================================

  cadastrarPet(): void {
    alert('Somente doadores podem cadastrar animais.');
  }

  marcarComoAdotado(pet: PetComDoador): void {
    this.setActiveTab('solicitacoes-adocao');

    alert(
      `Para concluir a adoção de ${pet.nome}, aprove a solicitação correspondente.`
    );
  }

  openEditPet(_pet: PetComDoador): void {
    alert('Somente o doador responsável pode editar o animal.');
  }

  cancelEditPet(): void {
    this.isEditing = false;
    this.editingPet = null;
    this.editedData = {};
  }

  saveEditPet(): void {
    this.cancelEditPet();
    alert('A edição é exclusiva do doador.');
  }

  // =====================================
  // NAVEGAÇÃO ENTRE ABAS
  // =====================================

  setActiveTab(tab: Aba): void {
    this.activeTab = tab;

    switch (tab) {
      case 'pets':
        this.loadPets();
        break;

      case 'usuarios':
        void this.loadUsuarios();
        break;

      case 'depoimentos':
        this.loadDepoimentos();
        break;

      case 'solicitacoes-adocao':
        this.loadSolicitacoesAdocao();
        break;

      case 'dashboard':
      case 'relatorios':
        this.loadPets();
        void this.loadUsuarios();
        this.loadSolicitacoesAdocao();
        break;
    }
  }

  // =====================================
  // LOGOUT
  // =====================================

  logout(): void {
    this.authService.logout();
    this.router.navigate(['/']);
  }

  // =====================================
  // EDIÇÃO DE DEPOIMENTOS
  // =====================================

  abrirModalEdicao(_depoimento: Depoimento): void {
    alert('A edição do texto de depoimentos não está disponível.');
  }

  cancelarEdicaoDepoimento(): void {
    this.isEditingDepoimento = false;
    this.editingDepoimento = null;
    this.editingDepoimentoData = {};
  }

  salvarEdicaoDepoimento(): void {
    this.cancelarEdicaoDepoimento();

    alert('O mediador pode aprovar ou rejeitar depoimentos.');
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.isEditingDepoimento) {
      this.cancelarEdicaoDepoimento();
    } else if (this.isEditing) {
      this.cancelEditPet();
    }
  }

  // =====================================
  // FILTRAR DEPOIMENTOS
  // =====================================

  getDepoimentosPendentes(): Depoimento[] {
    return this.depoimentos.filter(
      d => d.status === 'pendente'
    );
  }

  getDepoimentosAprovados(): Depoimento[] {
    return this.depoimentos.filter(
      d => d.status === 'aprovado'
    );
  }

  // =====================================
  // AVALIAR DEPOIMENTOS
  // =====================================

  private avaliarDepoimento(
    depoimento: Depoimento,
    status: 'aprovado' | 'rejeitado'
  ): void {

    const usuario = this.currentUser;

    if (!usuario || usuario.role !== 'mediador') {
      return;
    }

    if (depoimento.status !== 'pendente') {
      alert('Este depoimento já foi avaliado.');
      return;
    }

    if (this.depoimentosEmOperacao.has(depoimento.id)) {
      return;
    }

    this.depoimentosEmOperacao.add(depoimento.id);

    this.depoimentoService.avaliarDepoimento(
      depoimento.id,
      { status }
    )
    .pipe(
      takeUntil(this.destroy$),
      finalize(() => {
        this.depoimentosEmOperacao.delete(depoimento.id);
      })
    )
    .subscribe({
      next: () => {
        if (!this.sessaoValida(usuario)) {
          return;
        }

        this.loadDepoimentos();

        alert(
          status === 'aprovado'
            ? 'Depoimento aprovado!'
            : 'Depoimento rejeitado.'
        );
      },

      error: erro => {
        if (this.sessaoValida(usuario)) {
          this.mostrarErro(
            erro,
            'Não foi possível avaliar o depoimento.'
          );

          this.loadDepoimentos();
        }
      }
    });
  }

  aprovarDepoimento(depoimento: Depoimento): void {
    this.avaliarDepoimento(depoimento, 'aprovado');
  }

  rejeitarDepoimento(depoimento: Depoimento): void {
    if (confirm('Deseja rejeitar este depoimento?')) {
      this.avaliarDepoimento(depoimento, 'rejeitado');
    }
  }

  // =====================================
  // AVALIAR SOLICITAÇÕES DE ADOÇÃO
  // =====================================

  private avaliarSolicitacao(
    solicitacao: SolicitacaoAdocao,
    status: 'aprovada' | 'rejeitada'
  ): void {

    const usuario = this.currentUser;

    if (!usuario || usuario.role !== 'mediador') {
      return;
    }

    if (solicitacao.status !== 'pendente') {
      alert('Esta solicitação já foi avaliada.');
      return;
    }

    if (this.solicitacoesEmOperacao.has(solicitacao.id)) {
      return;
    }

    const mensagem = status === 'aprovada'
      ? 'Deseja aprovar esta adoção?'
      : 'Deseja rejeitar esta solicitação?';

    if (!confirm(mensagem)) {
      return;
    }

    this.solicitacoesEmOperacao.add(solicitacao.id);

    this.adocaoService.avaliarSolicitacao(
      solicitacao.id,
      { status }
    )
    .pipe(
      takeUntil(this.destroy$),
      finalize(() => {
        this.solicitacoesEmOperacao.delete(solicitacao.id);
      })
    )
    .subscribe({
      next: () => {
        if (!this.sessaoValida(usuario)) {
          return;
        }

        this.loadSolicitacoesAdocao();
        this.loadPets();

        alert(
          status === 'aprovada'
            ? 'Adoção aprovada com sucesso!'
            : 'Solicitação rejeitada.'
        );
      },

      error: erro => {
        if (this.sessaoValida(usuario)) {
          this.mostrarErro(
            erro,
            'Não foi possível avaliar a solicitação.'
          );

          this.loadSolicitacoesAdocao();
          this.loadPets();
        }
      }
    });
  }

  aprovarSolicitacao(
    solicitacao: SolicitacaoAdocao
  ): void {
    this.avaliarSolicitacao(solicitacao, 'aprovada');
  }

  rejeitarSolicitacao(
    solicitacao: SolicitacaoAdocao
  ): void {
    this.avaliarSolicitacao(solicitacao, 'rejeitada');
  }

  // =====================================
  // QUANTIDADE DE ANIMAIS
  // =====================================

  getPendingPetsCount(): number {
    return this.getPetsPorStatus('pendente').length;
  }

  getAvailablePetsCount(): number {
    return this.getPetsPorStatus('aprovado').length;
  }

  getAdoptedPetsCount(): number {
    return this.getPetsPorStatus('adotado').length;
  }

  limparPetsAdotados(): void {
    alert(
      'Os animais adotados devem permanecer no histórico do sistema.'
    );
  }

  // =====================================
  // DESATIVAR USUÁRIO
  // =====================================

  async excluirUsuario(alvo: Usuario): Promise<void> {
    const usuario = this.currentUser;

    if (!usuario || usuario.role !== 'mediador') {
      return;
    }

    if (!this.podeDesativar(alvo) || !alvo.id) {
      alert('Este usuário não pode ser desativado.');
      return;
    }

    if (this.usuariosEmOperacao.has(alvo.id)) {
      return;
    }

    if (!confirm(`Deseja desativar ${alvo.nome}?`)) {
      return;
    }

    this.usuariosEmOperacao.add(alvo.id);

    try {
      const resultado =
        await this.authService.excluirUsuario(alvo.id);

      if (!this.sessaoValida(usuario)) {
        return;
      }

      if (!resultado.success) {
        alert(
          resultado.error ||
          'Não foi possível desativar o usuário.'
        );
        await this.loadUsuarios();
        return;
      }

      await this.loadUsuarios();
      alert('Usuário desativado com sucesso!');

    } catch (erro) {
      if (this.sessaoValida(usuario)) {
        this.mostrarErro(
          erro,
          'Não foi possível desativar o usuário.'
        );

        await this.loadUsuarios();
      }
    } finally {
      this.usuariosEmOperacao.delete(alvo.id);
    }
  }
}

