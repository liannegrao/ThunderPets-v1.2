import { CatalogoAnimaisComponent } from '../catalogo-animais/catalogo-animais.component';
import { Component, HostListener, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { PetsService, Pet } from '../../services/pets.service';
import { AdocaoService, SolicitacaoAdocao } from '../../services/adocao.service';
import { AnimaisApiService } from '../../services/animais-api.service';
import {
  ItemMatching,
  filtrarIlustrativos,
  itemFromAnimal,
  itemFromPet,
  normalizarEnergiaFiltro,
  normalizarPorteFiltro,
  petDisponivelParaAdocao
} from '../../services/matching.helpers';
import { catchError, of, switchMap } from 'rxjs';
import { SlicePipe, TitleCasePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { DialogService } from '../../services/dialog.service';

interface DisponibilidadeOption {
  value: string;
  label: string;
  emoji: string;
}

@Component({
  selector: 'app-painel-adotante',
  imports: [CatalogoAnimaisComponent, CommonModule, ReactiveFormsModule, FormsModule, SlicePipe, TitleCasePipe],
  templateUrl: './painel-adotante.component.html',
  styleUrl: './painel-adotante.component.css'
})
export class PainelAdotanteComponent implements OnInit {

  calcularIdade(idade: string | number): string {
    if (idade === null || idade === undefined) {
      return 'Idade não informada';
    }

    // Se a idade for um número ou uma string numérica, assumimos que são meses.
    if (typeof idade === 'number' || !isNaN(Number(idade))) {
      const idadeEmMeses = Number(idade);
      const anos = Math.floor(idadeEmMeses / 12);
      const meses = idadeEmMeses % 12;

      if (anos > 0 && meses > 0) {
        return `${anos} ano${anos > 1 ? 's' : ''} e ${meses} mes${meses > 1 ? 'es' : ''}`;
      }
      if (anos > 0) {
        return `${anos} ano${anos > 1 ? 's' : ''}`;
      }
      if (meses > 0) {
        return `${meses} mes${meses > 1 ? 'es' : ''}`;
      }
      return 'Recém-nascido';
    }

    // Se for uma string de data (fallback)
    const nascimento = new Date(idade);
    if (isNaN(nascimento.getTime())) {
      return 'Idade não informada';
    }

    const hoje = new Date();
    let anos = hoje.getFullYear() - nascimento.getFullYear();
    let meses = hoje.getMonth() - nascimento.getMonth();

    if (meses < 0 || (meses === 0 && hoje.getDate() < nascimento.getDate())) {
      anos--;
      meses += 12;
    }

    if (anos > 0) {
      return `${anos} ano${anos > 1 ? 's' : ''}`;
    } else {
      return `${meses} mes${meses > 1 ? 'es' : ''}`;
    }
  }

  matchingForm!: FormGroup;
  isMatching = false;
  showResults = false;
  matchedPets: ItemMatching[] = [];
  private allMatches: ItemMatching[] = [];
  hasMoreResults = false;
  matchingErro = '';
  selectedMatch: ItemMatching | null = null;

  // Modal de detalhes pet
  showPetModal = false;
  selectedPet: Pet | null = null;

  disponibilidadeOptions: DisponibilidadeOption[] = [
    { value: 'poucas-horas', label: 'Poucas horas/dia', emoji: '⏰' },
    { value: 'metade-dia', label: 'Meia jornada', emoji: '🌙' },
    { value: 'todo-dia', label: 'Todo o dia', emoji: '🏠' },
    { value: 'flexivel', label: 'Horário flexível', emoji: '🔄' }
  ];

  // Rota /adotar reutiliza a listagem sem abrir o painel privado.
  listagemPublica = false;

  // Novas propriedades para a nova interface
  showMatching = false;
  filtroEspecie = '';
  filtroPorte = '';
  filtroEnergia = '';
  petsFiltrados: Pet[] = [];
  petsDisponiveis: Pet[] = [];
  isLoadingPets = true;

  // Propriedades para estatísticas (para evitar ExpressionChangedAfterItHasBeenCheckedError)
  totalPetsDisponiveis = 0;
  taxaSucesso = 75;
  totalAdocoes = 0;

  // Propriedades para edição de perfil
  showEditProfile = false;
  profileForm!: FormGroup;
  currentUser: any = null;
  selectedFile: File | null = null;

  // Novas propriedades para solicitações de adoção
  solicitacoes: SolicitacaoAdocao[] = [];
  stats = { pendentes: 0, aprovadas: 0, rejeitadas: 0 };
  adoptionSuccessMessage: string | null = null;

  constructor(
    private fb: FormBuilder,
    private petsService: PetsService,
    private router: Router,
    private adocaoService: AdocaoService,
    private authService: AuthService,
    private animaisApi: AnimaisApiService,
    private route: ActivatedRoute,
    private dialog: DialogService
  ) {}

  ngOnInit() {
    this.listagemPublica =
      this.route.snapshot.data['listagemPublica'] === true;
    this.initForm();
    this.initProfileForm();
    this.loadCurrentUser();
    this.carregarPetsDisponiveis();
    this.aplicarFiltros(); // Inicializa filtros
    if (!this.listagemPublica) {
      this.carregarSolicitacoes();
    }
  }

  private initForm() {
    this.matchingForm = this.fb.group({
      situacao: [''],
      energia: ['', Validators.required],
      'poucas-horas': [false],
      'metade-dia': [false],
      'todo-dia': [false],
      'flexivel': [false]
    });
  }

  private initProfileForm() {
    this.profileForm = this.fb.group({
      nome: [''],
      email: [''],
      telefone: ['']
    });
  }

  private loadCurrentUser() {
    const currentUser = this.authService.getCurrentUserValue();
    if (currentUser) {
      this.currentUser = currentUser;
      this.profileForm.patchValue({
        nome: currentUser.nome || '',
        email: currentUser.email || '',
        telefone: currentUser.telefone || ''
      });

      void this.authService.obterMeuPerfil().then(usuario => {
        if (!usuario) {
          return;
        }

        this.currentUser = usuario;
        this.profileForm.patchValue({
          nome: usuario.nome || '',
          email: usuario.email || '',
          telefone: usuario.telefone || ''
        });
      });
    } else {
      this.currentUser = null;
    }
  }

  onMatchSubmit() {
    if (this.matchingForm.invalid) {
      return;
    }

    const energia = this.matchingForm.value.energia;
    if (!energia) {
      return;
    }

    this.isMatching = true;
    this.showResults = false;
    this.allMatches = [];
    this.matchedPets = [];
    this.hasMoreResults = false;
    this.matchingErro = '';

    this.petsService.getMatching(energia)
      .pipe(
        catchError(() => of([] as Pet[])),
        switchMap((pets: Pet[]) => {
          const reais = pets.filter(
            pet => Number.isInteger(pet.id) && pet.id > 0 && !pet.adotado
          );

          if (reais.length > 0) {
            return of({
              reais,
              ilustrativos: [] as ReturnType<typeof filtrarIlustrativos>
            });
          }

          return this.animaisApi.getTodosAnimais(8).pipe(
            catchError(() => {
              this.matchingErro =
                'Não foi possível carregar sugestões ilustrativas.';
              return of({ cachorros: [], gatos: [] });
            }),
            switchMap(resultado => of({
              reais: [] as Pet[],
              ilustrativos: filtrarIlustrativos(
                [...resultado.cachorros, ...resultado.gatos],
                energia
              )
            }))
          );
        })
      )
      .subscribe({
        next: ({ reais, ilustrativos }) => {
          this.allMatches = [
            ...reais.map(itemFromPet),
            ...ilustrativos.map(itemFromAnimal)
          ];
          this.matchedPets = this.allMatches.slice(0, 3);
          this.hasMoreResults = this.allMatches.length > 3;
          this.showResults = true;
          this.isMatching = false;
        },
        error: () => {
          this.isMatching = false;
          this.showResults = true;
          this.matchingErro =
            'Não foi possível buscar pets compatíveis.';
        }
      });
  }

  getTherapyBadge(pet: Pet): string {
    // Usar benefícioEmocional para determinar badge, sem compatibilidadeScore emocional
    const beneficio = pet.beneficioEmocional || 'Companheiro';

    if (beneficio && beneficio.includes('terapêutico')) return 'badge-excelente';
    if (beneficio && beneficio.includes('fiel')) return 'badge-bom';
    if (beneficio && beneficio.includes('companheiro')) return 'badge-medio';
    return 'badge-baixo';
  }

  getTherapyLabel(pet: Pet): string {
    const beneficio = pet.beneficioEmocional || 'Companheiro';

    if (beneficio && beneficio.includes('terapêutico')) return 'Excelente Match';
    if (beneficio && beneficio.includes('fiel')) return 'Bom Match';
    if (beneficio && beneficio.includes('companheiro')) return 'Match Médio';
    return 'Compatível';
  }

  getTopScores(pet: Pet): { label: string, value: number }[] {
    // Retornar informações baseadas no benefício emocional, não scores médicos
    const beneficio = pet.beneficioEmocional || 'Companheiro';

    const beneficiosMap: Record<string, { label: string, value: number }> = {
      'Companheiro': { label: 'Companheiro', value: 70 },
      'Terapêutico': { label: 'Terapêutico', value: 85 },
      'Fiel': { label: 'Fiel', value: 65 },
    };

    return [beneficiosMap[beneficio] || { label: 'Compatível', value: 50 }];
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

  openPetDetails(pet: Pet) {
    this.selectedMatch = null;
    this.selectedPet = pet;
    this.showPetModal = true;
    document.body.style.overflow = 'hidden';
  }

  openMatchDetails(item: ItemMatching) {
    this.selectedMatch = item;
    this.selectedPet = item.pet || null;
    this.showPetModal = true;
    document.body.style.overflow = 'hidden';
  }

  closePetModal() {
    this.showPetModal = false;
    this.selectedPet = null;
    this.selectedMatch = null;
    document.body.style.overflow = 'auto';
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.showConfirmationModal) {
      this.cancelAdoption();
      return;
    }
    if (this.showPetModal) {
      this.closePetModal();
    }
  }

  // Modal de confirmação de adoção
  showConfirmationModal = false;
  confirmationPet: Pet | null = null;

  estaDisponivel(pet: Pet | null | undefined): boolean {
    return petDisponivelParaAdocao(pet);
  }

  private podeSolicitarAdocao(): boolean {
    const currentUser = this.authService.getCurrentUserValue();
    const returnUrl = this.listagemPublica
      ? '/adotar'
      : (this.router.url || '/painel-adotante');

    if (!currentUser || !currentUser.nome) {
      this.router.navigate(['/auth'], { queryParams: { returnUrl } });
      return false;
    }

    if (currentUser.role !== 'adotante') {
      this.dialog.aviso('Somente um adotante autenticado pode solicitar adoção.');
      return false;
    }

    return true;
  }

  requestAdoption(pet: Pet) {
    if (!this.estaDisponivel(pet)) {
      return;
    }

    if (!this.podeSolicitarAdocao()) {
      return;
    }

    this.confirmationPet = pet;
    this.showConfirmationModal = true;
  }

  confirmAdoption() {
    if (!this.confirmationPet) return;

    const pet = this.confirmationPet;

    if (!this.estaDisponivel(pet)) {
      this.cancelAdoption();
      return;
    }

    if (!this.podeSolicitarAdocao()) {
      this.cancelAdoption();
      return;
    }

    // Enviar solicitação de adoção via API
    this.adocaoService.solicitarAdocao({
      petId: pet.id,
      motivacao: 'Solicitação de adoção via Painel Adotante'
    }).subscribe({
      next: (result) => {
        console.log('✅ Solicitação de adoção enviada:', result);
        this.showConfirmationModal = false;
        this.showPetModal = false;
        this.confirmationPet = null;
        this.adoptionSuccessMessage = `Solicitação para adotar ${pet.nome} enviada. Um mediador vai avaliar o pedido.`;
        if (!this.listagemPublica) {
          this.carregarSolicitacoes();
        }
        this.carregarPetsDisponiveis();
        setTimeout(() => {
          this.adoptionSuccessMessage = null;
        }, 5000);
      },
      error: (error) => {
        console.error('❌ Erro ao enviar solicitação de adoção:', error);
        this.dialog.erro('Erro ao enviar solicitação de adoção. Tente novamente.');
      }
    });
  }

  cancelAdoption() {
    this.showConfirmationModal = false;
    this.confirmationPet = null;
  }

  showMoreResults() {
    const proximos = this.allMatches
      .filter(item =>
        !this.matchedPets.some(shown => shown.chave === item.chave)
      )
      .slice(0, 3);
    this.matchedPets = [...this.matchedPets, ...proximos];
    this.hasMoreResults = this.matchedPets.length < this.allMatches.length;
  }

  solicitarMatch(item: ItemMatching) {
    if (!item.disponivel || !item.pet || !this.estaDisponivel(item.pet)) {
      return;
    }

    this.requestAdoption(item.pet);
  }

  // Novo método para o matching expandible
  toggleMatching() {
    this.showMatching = !this.showMatching;
  }

  // Carregar pets disponíveis para adoção via API
  carregarPetsDisponiveis() {
    this.isLoadingPets = true;

    this.petsService.getPetsDisponiveis().subscribe({
      next: (pets) => {
        this.petsDisponiveis = pets.filter(pet => !pet.adotado);
        this.totalPetsDisponiveis = this.petsDisponiveis.length;
        this.isLoadingPets = false;
        this.aplicarFiltros();
      },
      error: (error) => {
        console.error('Erro carregando pets disponíveis:', error);
        this.petsDisponiveis = [];
        this.totalPetsDisponiveis = 0;
        this.isLoadingPets = false;
        this.aplicarFiltros();
      }
    });
  }

  // Aplicar filtros aos pets disponíveis
  aplicarFiltros() {
    let filtrados = [...this.petsDisponiveis];

    if (this.filtroEspecie) {
      if (this.filtroEspecie === 'outros') {
        filtrados = filtrados.filter(pet => pet.especie !== 'cachorro' && pet.especie !== 'gato');
      } else {
        filtrados = filtrados.filter(pet => pet.especie === this.filtroEspecie);
      }
    }

    if (this.filtroPorte) {
      const porte = normalizarPorteFiltro(this.filtroPorte);
      filtrados = filtrados.filter(
        pet => normalizarPorteFiltro(pet.porte) === porte
      );
    }

    if (this.filtroEnergia) {
      const energia = normalizarEnergiaFiltro(this.filtroEnergia);
      filtrados = filtrados.filter(
        pet => normalizarEnergiaFiltro(pet.energia) === energia && energia !== ''
      );
    }

    // Mais recentes primeiro (aprovação atualiza dataCadastro).
    filtrados.sort((a, b) => {
      const dataA = Date.parse(a.dataCadastro || '') || 0;
      const dataB = Date.parse(b.dataCadastro || '') || 0;
      if (dataB !== dataA) {
        return dataB - dataA;
      }
      return b.id - a.id;
    });

    this.petsFiltrados = filtrados;
    // console.log(`🔍 Filtros aplicados: ${filtrados.length} pets mostrados`);

  }

  // Limpar todos os filtros
  limparFiltros() {
    this.filtroEspecie = '';
    this.filtroPorte = '';
    this.filtroEnergia = '';
    this.aplicarFiltros();
  }

  // TrackBy function for ngFor optimization
  trackByPet(index: number, pet: Pet): any {
    return pet.id;
  }

  // Carrega as solicitações de adoção do usuário logado
  carregarSolicitacoes() {
    if (!this.currentUser) return;

    this.adocaoService.getMinhasSolicitacoes().subscribe({
      next: (solicitacoes: SolicitacaoAdocao[]) => {
        this.solicitacoes = solicitacoes;
        this.atualizarEstatisticas();
      },
      error: (error) => {
        console.error('Erro ao carregar solicitações:', error);
        this.solicitacoes = [];
        this.atualizarEstatisticas();
      }
    });
  }

  // Atualiza as estatísticas com base nas solicitações carregadas
  atualizarEstatisticas() {
    this.stats.pendentes = this.solicitacoes.filter(s => s.status === 'pendente').length;
    this.stats.aprovadas = this.solicitacoes.filter(s => s.status === 'aprovada').length;
    this.stats.rejeitadas = this.solicitacoes.filter(s => s.status === 'rejeitada').length;
  }

  async limparHistorico() {
    if (!this.currentUser) {
      return;
    }

    const confirmado = await this.dialog.confirmar({
      titulo: 'Limpar histórico',
      mensagem: 'Tem certeza que deseja limpar o histórico de solicitações aprovadas e rejeitadas?',
      confirmar: 'Limpar histórico'
    });

    if (confirmado) {
      this.adocaoService.limparHistoricoSolicitacoes(this.currentUser.email);
    }
  }

  // Estatísticas gerais
  getTotalPetsDisponiveis(): number {
    return this.petsDisponiveis.length;
  }

  getTaxaSucesso(): number {
    // Taxa de adoção calculada a partir das solicitações aprovadas
    const total = this.solicitacoes.length;
    const aprovadas = this.solicitacoes.filter(s => s.status === 'aprovada').length;
    return total > 0 ? Math.round((aprovadas / total) * 100) : 0;
  }

  getTotalAdocoes(): number {
    // Total de adoções realizadas a partir das solicitações aprovadas
    return this.solicitacoes.filter(s => s.status === 'aprovada').length;
  }

  // Verificar se usuário é mediador (para mostrar botão de exclusão)
  isUserMediator(): boolean {
    const currentUser = this.authService.getCurrentUserValue();
    return currentUser?.role === 'mediador';
  }

  // Excluir pet (apenas para mediadores) via API
  async excluirPet(event: Event, pet: Pet): Promise<void> {
    event.stopPropagation();

    if (!this.isUserMediator()) {
      this.dialog.aviso('Você não tem permissão para excluir pets.');
      return;
    }

    const confirmacao = await this.dialog.confirmarIrreversivel({
      titulo: 'Excluir animal',
      mensagem: `Tem certeza que deseja excluir "${pet.nome}"? Esta ação não pode ser desfeita.`,
      confirmar: 'Excluir'
    });

    if (!confirmacao) return;

    this.petsService.deletePet(pet.id).subscribe({
      next: () => {
        this.petsDisponiveis = this.petsDisponiveis.filter(p => p.id !== pet.id);
        this.aplicarFiltros();
        this.dialog.sucesso(`"${pet.nome}" foi excluído com sucesso.`);
      },
      error: (error) => {
        console.error('Erro ao excluir pet:', error);
        this.dialog.erro('Erro ao excluir pet. Tente novamente.');
      }
    });
  }



  getFormattedAge(idadeMeses: number): string {
    const anos = Math.floor(idadeMeses / 12);
    const meses = idadeMeses % 12;
    if (anos === 0) {
      return `${meses} meses`;
    } else if (meses === 0) {
      return `${anos} ${anos === 1 ? 'ano' : 'anos'}`;
    } else {
      return `${anos} ${anos === 1 ? 'ano' : 'anos'} e ${meses} meses`;
    }
  }

  // Verificar se usuário está logado via AuthService
  isUserLoggedIn(): boolean {
    const user = this.authService.getCurrentUserValue();
    return user !== null && user !== undefined && user.nome !== '';
  }

  // Alternar modo de edição de perfil
  toggleEditProfile(): void {
    this.showEditProfile = !this.showEditProfile;
    if (!this.showEditProfile) {
      // Se cancelando edição, recarregar dados do usuário
      this.loadCurrentUser();
    }
  }

  // Salvar alterações do perfil
  async salvarPerfil(): Promise<void> {
    if (this.profileForm.invalid) {
      this.dialog.aviso('Preencha todos os campos obrigatórios corretamente.');
      return;
    }

    const formValue = this.profileForm.value;

    const resultado = await this.authService.atualizarMeuPerfil({
      nome: formValue.nome,
      email: formValue.email,
      telefone: formValue.telefone
    });

    if (!resultado.success) {
      this.dialog.erro(resultado.error || 'Não foi possível atualizar o perfil.');
      return;
    }

    this.currentUser = this.authService.getCurrentUserValue();
    this.showEditProfile = false;
    this.selectedFile = null;
    this.dialog.sucesso('Perfil atualizado com sucesso!');
  }

  // Manipular seleção de arquivo
  onFileSelected(event: any): void {
    const file = event.target.files[0];
    if (file) {
      // Verificar tamanho (máximo 5MB)
      if (file.size > 5 * 1024 * 1024) {
        this.dialog.aviso('A imagem deve ter no máximo 5MB.');
        return;
      }

      // Verificar tipo
      if (!file.type.startsWith('image/')) {
        this.dialog.aviso('Selecione apenas arquivos de imagem.');
        return;
      }

      this.selectedFile = file;
    }
  }
}

