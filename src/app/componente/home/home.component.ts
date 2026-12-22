import { AfterViewInit, Component, HostListener, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { Subject, catchError, of, switchMap, takeUntil } from 'rxjs';
import { PetsService, Pet } from '../../services/pets.service';
import { DepoimentoService } from '../../services/depoimento.service';
import { AdocaoService } from '../../services/adocao.service';
import { AuthService } from '../../services/auth.service';
import { DialogService } from '../../services/dialog.service';
import { AnimaisApiService } from '../../services/animais-api.service';
import {
  ItemMatching,
  filtrarIlustrativos,
  itemFromAnimal,
  itemFromPet,
  petDisponivelParaAdocao
} from '../../services/matching.helpers';

interface Testimonial {
  text: string;
  img: string;
  name: string;
  info: string;
}

interface DisponibilidadeOption {
  value: string;
  label: string;
  emoji: string;
}

interface UnifiedDepoimento {
  text: string;
  img: string;
  name: string;
  info: string;
}

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css'
})
export class HomeComponent implements OnInit, AfterViewInit, OnDestroy {

  isAdmin = false; // Depends on user auth
  private destroy$ = new Subject<void>();

  carouselSlides: string[] = [
    '/img/Design%20sem%20nome.jpg',
    '/img/raca-de-cachorro_2.jpg',
    '/img/shihtzunsc.jpg',
    '/img/cachorro-_1750287085273-750x375.webp'
  ];
  currentSlideIndex = 0;
  carouselPaused = false;
  private carouselInterval: ReturnType<typeof setInterval> | null = null;
  private homeScrollActive = false;
  private readonly onHomeScroll = () => {
    const hero = document.querySelector('.hero') as HTMLElement | null;
    const span = Math.max(hero?.offsetHeight ?? 480, 320);
    const progress = Math.min(1, Math.max(0, (window.scrollY - span * 0.2) / (span * 0.6)));
    document.documentElement.style.setProperty('--scroll-dark', progress.toFixed(3));
    const active = progress > 0.01;
    if (active !== this.homeScrollActive) {
      this.homeScrollActive = active;
      document.body.classList.toggle('home-scroll', active);
    }
  };
  private motionMedia?: MediaQueryList;
  private readonly onMotionPreferenceChange = (event: MediaQueryListEvent) => {
    if (event.matches) {
      this.carouselPaused = true;
      this.stopCarousel();
    }
  };

  matchingForm!: FormGroup;

  disponibilidadeOptions: DisponibilidadeOption[] = [
    { value: 'poucas-horas', label: 'Poucas horas/dia', emoji: '⏰' },
    { value: 'metade-dia', label: 'Meia jornada', emoji: '🌙' },
    { value: 'todo-dia', label: 'Todo o dia', emoji: '🏠' },
    { value: 'flexivel', label: 'Horário flexível', emoji: '🔄' }
  ];

  isMatching = false;
  showResults = false;
  matchedPets: ItemMatching[] = [];
  private allMatches: ItemMatching[] = [];
  hasMoreResults = false;
  matchingErro = '';

  // Modal for pet details
  showPetModal = false;
  selectedPet: Pet | null = null;
  selectedMatch: ItemMatching | null = null;

  // Matched pets will be loaded from service

  showcasedPets: Pet[] = [];
  showcaseIndex = 0;
  visibleShowcaseCards = 3;
  depoimentos: UnifiedDepoimento[] = [];

  testimonials: Testimonial[] = [
    {
      text: 'A equipe do ThunderPets foi incrível! Encontrei meu melhor amigo, o Bob, e não poderia estar mais feliz. O processo de adoção foi super tranquilo e eles me deram todo o suporte necessário.',
      img: 'img/UPF-091817-NT-Cats-medium.jpg',
      name: 'Carlos Souza',
      info: 'Feliz tutor do Bob'
    },
    {
      text: 'Adotar a Luna foi a melhor decisão que já tomei. Ela trouxe muita alegria para minha casa. Agradeço ao ThunderPets por conectar nossas vidas e por todo o cuidado que tiveram.',
      img: 'img/why_life_is_better_with_dog_hero.jpg',
      name: 'Leonardo Silva',
      info: 'Feliz tutor da Luna'
    },
    {
      text: 'Obrigado, ThunderPets, por me ajudarem a encontrar o Thor! Ele é um cãozinho maravilhoso e cheio de energia. Recomendo a todos que queiram adotar um pet de forma responsável.',
      img: 'img/3DB8AACF00000578-0-image-a-73_1488153144705.jpg',
      name: 'Ana Pereira',
      info: 'Feliz tutora do Thor'
    }
  ];

  constructor(
    private fb: FormBuilder,
    private petsService: PetsService,
    private router: Router,
    private depoimentoService: DepoimentoService,
    private adocaoService: AdocaoService,
    private authService: AuthService,
    private animaisApi: AnimaisApiService,
    private dialog: DialogService
  ) {}

  ngOnInit() {
    this.matchingForm = this.fb.group({
      situacao: [''],
      energia: ['', Validators.required],
      'poucas-horas': [false],
      'metade-dia': [false],
      'todo-dia': [false],
      'flexivel': [false]
    });

    this.petsService.loadAllPets();
    this.depoimentoService.loadDepoimentos();

    this.updateVisibleShowcaseCards();

    this.petsService.pets$
      .pipe(takeUntil(this.destroy$))
      .subscribe(pets => {
        this.showcasedPets = pets.filter(pet => this.estaDisponivel(pet));
        this.clampShowcaseIndex();
      });

    this.motionMedia = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (this.motionMedia.matches) {
      this.carouselPaused = true;
    }
    this.motionMedia.addEventListener('change', this.onMotionPreferenceChange);
    this.startCarousel();

    this.depoimentoService.depoimentos$
      .pipe(takeUntil(this.destroy$))
      .subscribe(depoimentos => {
      const depoimentosAprovados = depoimentos
        .filter(d => d.aprovado)
        .map(d => ({
          text: d.depoimento,
          name: d.nome,
          img: d.fotoUrl || 'assets/img/user-placeholder.png',
          info: 'Usuário verificado'
        }));

      const depoimentosEstaticos = this.testimonials.map(t => ({ ...t }));

      this.depoimentos = [...depoimentosEstaticos, ...depoimentosAprovados];
    });
  }

  ngAfterViewInit() {
    this.onHomeScroll();
    window.addEventListener('scroll', this.onHomeScroll, { passive: true });
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
    this.stopCarousel();
    this.motionMedia?.removeEventListener('change', this.onMotionPreferenceChange);
    window.removeEventListener('scroll', this.onHomeScroll);
    document.body.classList.remove('home-scroll');
    document.documentElement.style.removeProperty('--scroll-dark');
  }

  startCarousel() {
    this.stopCarousel();
    if (this.carouselPaused) {
      return;
    }
    this.carouselInterval = setInterval(() => {
      this.nextSlide();
    }, 5000);
  }

  stopCarousel() {
    if (this.carouselInterval) {
      clearInterval(this.carouselInterval);
      this.carouselInterval = null;
    }
  }

  toggleCarousel() {
    this.carouselPaused = !this.carouselPaused;
    if (this.carouselPaused) {
      this.stopCarousel();
      return;
    }
    this.startCarousel();
  }

  nextSlide() {
    this.currentSlideIndex = (this.currentSlideIndex + 1) % this.carouselSlides.length;
  }

  @HostListener('window:resize')
  onWindowResize(): void {
    this.updateVisibleShowcaseCards();
  }

  get showcaseTransform(): string {
    return `translateX(-${this.showcaseIndex * (100 / this.visibleShowcaseCards)}%)`;
  }

  get canShowcasePrev(): boolean {
    return this.showcaseIndex > 0;
  }

  get canShowcaseNext(): boolean {
    return this.showcaseIndex < this.maxShowcaseIndex;
  }

  prevShowcase(): void {
    if (this.canShowcasePrev) {
      this.showcaseIndex -= 1;
    }
  }

  nextShowcase(): void {
    if (this.canShowcaseNext) {
      this.showcaseIndex += 1;
    }
  }

  getPetImage(pet: Pet): string {
    return pet.foto_url || pet.foto || '/img/THUNDERPETS (4) (1).png';
  }

  idadeInformada(pet: Pet): boolean {
    return pet.idade != null && Number(pet.idade) > 0;
  }

  textoInformado(value: string | null | undefined): boolean {
    return !!value && value.trim().length > 0 && value.trim().toLowerCase() !== 'nao-informado';
  }

  textoOuNaoInformado(value: string | null | undefined): string {
    return this.textoInformado(value) ? String(value).trim() : 'Não informado';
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

  rotuloEnergia(energia: string | null | undefined): string {
    switch (String(energia || '').trim().toLowerCase()) {
      case 'baixo':
      case 'baixa':
      case 'calmo-caseiro':
        return 'Baixa';
      case 'medio':
      case 'médio':
      case 'moderado':
        return 'Média';
      case 'alto':
      case 'alta':
      case 'ativo-aventurado':
        return 'Alta';
      default:
        return 'Não informado';
    }
  }

  private get maxShowcaseIndex(): number {
    return Math.max(0, this.showcasedPets.length - this.visibleShowcaseCards);
  }

  private updateVisibleShowcaseCards(): void {
    const width = window.innerWidth;
    this.visibleShowcaseCards = width < 640 ? 1 : width < 960 ? 2 : 3;
    this.clampShowcaseIndex();
  }

  private clampShowcaseIndex(): void {
    this.showcaseIndex = Math.min(this.showcaseIndex, this.maxShowcaseIndex);
  }

  openLoginModal() {
    // Implement modal logic later
    console.log('Abrir modal de login');
  }

  openCadastroModal() {
    // Implement modal logic later
    console.log('Abrir modal de cadastro');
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
        takeUntil(this.destroy$),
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

  openPetDetails(pet: Pet) {
    this.selectedMatch = null;
    this.selectedPet = pet;
    this.showPetModal = true;
    document.body.style.overflow = 'hidden';
  }

  openMatchDetails(item: ItemMatching) {
    this.selectedPet = item.pet || null;
    this.selectedMatch = item;
    this.showPetModal = true;
    document.body.style.overflow = 'hidden';
  }

  closePetModal() {
    this.showPetModal = false;
    this.selectedPet = null;
    this.selectedMatch = null;
    document.body.style.overflow = 'auto';
  }

  // Event listener para fechar modal quando clicar no overlay
  onBackdropClick(event: MouseEvent) {
    if ((event.target as HTMLElement).classList.contains('pet-modal-overlay')) {
      this.closePetModal();
    }
  }

  estaDisponivel(pet: Pet | null | undefined): boolean {
    return petDisponivelParaAdocao(pet);
  }

  adoptPet(pet: Pet) {
    if (!this.estaDisponivel(pet)) {
      return;
    }

    const currentUser = this.authService.getCurrentUserValue();

    if (!currentUser || !currentUser.nome) {
      this.router.navigate(['/auth'], { queryParams: { returnUrl: this.router.url || '/' } });
      return;
    }

    if (currentUser.role !== 'adotante') {
      this.dialog.aviso('Somente um adotante autenticado pode solicitar adoção.');
      return;
    }

    this.adocaoService.solicitarAdocao({
      petId: pet.id,
      motivacao: 'Solicitação de adoção via Página Inicial'
    }).subscribe({
      next: () => {
        this.router.navigate([
          currentUser.role === 'mediador'
            ? '/painel-mediador'
            : '/painel-adotante'
        ]);
      },
      error: () => {
        this.dialog.erro('Erro ao enviar solicitação de adoção. Tente novamente.');
      }
    });

    if (this.showPetModal) {
      this.closePetModal();
    }
  }

  onShowMoreResults() {
    const proximos = this.allMatches
      .filter(item =>
        !this.matchedPets.some(shown => shown.chave === item.chave)
      )
      .slice(0, 3);
    this.matchedPets = [...this.matchedPets, ...proximos];
    this.hasMoreResults = this.matchedPets.length < this.allMatches.length;
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.showPetModal) {
      this.closePetModal();
    }
  }

  getTopScores(pet: Pet): { label: string, value: number }[] {
    const formValue = this.matchingForm.value;
    const situacaoPrincipal = formValue.situacao;
    const energiaPrincipal = formValue.energia;

    const scores: { [key: string]: number } = {
      'Depressão': 40,
      'Ansiedade': 40,
      'Solidão': 40,
    };

    // Aumenta o score da situação principal selecionada
    if (situacaoPrincipal) {
      const situacaoLabel = this.getSituacaoLabel(situacaoPrincipal);
      if (scores.hasOwnProperty(situacaoLabel)) {
        scores[situacaoLabel] = Math.min(95, scores[situacaoLabel] + 50); // Aumenta 50, máximo 95
      }
    }

    // Ajusta scores com base na energia do pet
    if (pet.energia === 'calmo-caseiro') {
      scores['Ansiedade'] = Math.min(95, (scores['Ansiedade'] || 40) + 30);
    } else if (pet.energia === 'ativo-aventurado') {
      scores['Depressão'] = Math.min(95, (scores['Depressão'] || 40) + 30);
    } else {
      scores['Solidão'] = Math.min(95, (scores['Solidão'] || 40) + 20);
    }

    // Converte para o formato de array e ordena
    return Object.entries(scores)
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 3);
  }

  private getSituacaoLabel(situacaoValue: string): string {
    switch (situacaoValue) {
      case 'depressao': return 'Depressão';
      case 'ansiedade': return 'Ansiedade';
      case 'solidao': return 'Solidão';
      default: return '';
    }
  }

  // Método auxiliar para calcular idade formatada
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

  // Método auxiliar para capitalizar primeira letra
  capitalize(text: string): string {
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  // Método para obter o papel do usuário logado
  getUserRole(): string | null {
    try {
      const currentUser = this.authService.getCurrentUserValue();
      return currentUser?.role || null;
    } catch {
      return null;
    }
  }

  // Método para verificar se usuário está logado
  isUserLoggedIn(): boolean {
    const userRole = this.getUserRole();
    return userRole !== null && userRole !== undefined;
  }

  // Método para obter badge de terapia baseado na compatibilidade
  getTherapyBadge(pet: Pet): string {
    // Usar benefícioEmocional para determinar badge, sem compatibilidadeScore emocional
    const beneficio = pet.beneficioEmocional || 'Companheiro';

    if (beneficio && beneficio.includes('terapêutico')) return 'badge-excelente';
    if (beneficio && beneficio.includes('fiel')) return 'badge-bom';
    if (beneficio && beneficio.includes('companheiro')) return 'badge-medio';
    return 'badge-baixo';
  }

  // Método para obter label de terapia baseado na compatibilidade
  getTherapyLabel(pet: Pet): string {
    const beneficio = pet.beneficioEmocional || 'Companheiro';

    if (beneficio && beneficio.includes('terapêutico')) return 'Excelente Match';
    if (beneficio && beneficio.includes('fiel')) return 'Bom Match';
    if (beneficio && beneficio.includes('companheiro')) return 'Match Médio';
    return 'Compatível';
  }

  // Método para solicitar adoção (similar ao adoptPet)
  requestAdoption(item: ItemMatching | Pet) {
    const pet = 'origem' in item ? item.pet : item;

    if (!pet || !this.estaDisponivel(pet)) {
      return;
    }

    this.adoptPet(pet);
  }
}


