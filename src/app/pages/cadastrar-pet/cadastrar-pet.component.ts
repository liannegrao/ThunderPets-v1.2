
import { Component, HostListener, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';

import {
  FormBuilder,
  FormGroup,
  Validators,
  ReactiveFormsModule
} from '@angular/forms';

import { Router, ActivatedRoute } from '@angular/router';

import { HttpErrorResponse } from '@angular/common/http';

import { firstValueFrom } from 'rxjs';

import { PetsService, Pet } from '../../services/pets.service';

import { AuthService } from '../../services/auth.service';

import { AnimaisApiService } from '../../services/animais-api.service';

import { DialogService } from '../../services/dialog.service';

// =====================================
// INTERFACE DO FORMULÁRIO
// =====================================

export interface PetData {
  nome: string;
  especie: string;
  raca: string;
  idade: number | null;
  unidade_idade: 'meses' | 'anos';
  porte: 'pequeno' | 'medio' | 'grande';
  genero?: string;

  temperamento: string[];
  vacinado: boolean;
  vermifugado: boolean;
  castrado: boolean;
  necessidades_especiais: string;
  energia: 'baixo' | 'medio' | 'alto';
  saude: string;
  cuidados: string;

  fotos: string[];
  descricao: string;
  historia: string;
  casaIdeal: string;
  caracteristicas_positivas: string;
  localizacao: string;
  contato?: string;
}

// =====================================
// COMPONENTE
// =====================================

@Component({
  selector: 'app-cadastrar-pet',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule
  ],
  templateUrl: './cadastrar-pet.component.html',
  styleUrl: './cadastrar-pet.component.css'
})

export class CadastrarPetComponent implements OnInit, OnDestroy {

  currentStep = 1;
  totalSteps = 3;

  usuarioAtual: any = null;

  selectedImages = '';

  nomeArquivoFoto = '';

  isEditMode = false;

  editingPetId: number | null = null;

  isSaving = false;

  isLoadingPet = false;

  isReadingPhoto = false;

  pet: any = {};

  petForm: FormGroup;

  private petOriginal: Pet | null = null;

  private arquivoFoto: File | null = null;

  private fotoExistente = '';

  private previewLocal = '';

  private leituraFotoId = 0;

  private readonly tiposFoto = [
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp'
  ];

  private readonly extensoesFoto = [
    '.jpg',
    '.jpeg',
    '.png',
    '.webp'
  ];

  private readonly limiteFoto = 5 * 1024 * 1024;

  readonly racaSrd = 'Sem raça definida (SRD)';

  readonly racaOutra = 'Outra raça';

  racaBusca = '';

  racaOutraNome = '';

  outraRacaAtiva = false;

  listaRacasAberta = false;

  racasCarregando = false;

  racasFallback = false;

  opcoesRaca: string[] = [];

  racasVisiveis: string[] = [];

  indiceRacaAtivo = 0;

  racaConfirmada = '';

  private racaOriginalEdicao = '';

  private pedidoRacas = 0;

  private aplicandoPet = false;

  private cacheRacas: {
    cachorro: string[] | null;
    gato: string[] | null;
  } = {
    cachorro: null,
    gato: null
  };

  // =====================================
  // OPÇÕES DO FORMULÁRIO
  // =====================================

  temperamentosDisponiveis: string[] = [
    'Dócil',
    'Brincalhão',
    'Carinhoso',
    'Sociável',
    'Calmo',
    'Ativo',
    'Fiel',
    'Inteligente',
    'Obediente',
    'Energético'
  ];

  portesDisponiveis = [

    {
      value: 'pequeno',
      label: 'Pequeno (até 10kg)',
      icon: '🐕'
    },

    {
      value: 'medio',
      label: 'Médio (10-25kg)',
      icon: '🐕‍🦺'
    },

    {
      value: 'grande',
      label: 'Grande (acima de 25kg)',
      icon: '🐶'
    }

  ];

  especiesDisponiveis = [

    {
      value: 'cachorro',
      label: 'Cachorro',
      icon: '🐶'
    },

    {
      value: 'gato',
      label: 'Gato',
      icon: '🐱'
    }

  ];

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private petService: PetsService,
    private authService: AuthService,
    private animaisApi: AnimaisApiService,
    private dialog: DialogService
  ) {

    this.petForm = this.createPetForm();

  }

  // =====================================
  // INICIALIZAÇÃO
  // =====================================

  ngOnInit(): void {

    const usuario = this.authService.currentUser;

    if (
      !this.authService.isAuthenticated() ||
      !usuario
    ) {

      this.router.navigate(['/auth'], {
        queryParams: {
          returnUrl: '/cadastrar-pet'
        }
      });

      return;

    }

    if (usuario.role !== 'doador') {

      this.dialog.aviso('Somente doadores podem cadastrar animais.');

      this.router.navigate([
        this.authService.getPanelRoute(usuario.role)
      ]);

      return;

    }

    this.usuarioAtual = usuario;

    this.petForm.get('contato')?.setValue(
      usuario.telefone || ''
    );

    const params = this.route.snapshot.queryParamMap;

    this.isEditMode = params.get('edit') === 'true';

    const id = Number(params.get('id'));

    this.editingPetId =
      Number.isInteger(id) && id > 0
        ? id
        : null;

    if (this.isEditMode) {

      if (!this.editingPetId) {

        this.dialog.erro('Animal inválido.');

        this.voltarAoPainel();

        return;

      }

      void this.loadPetForEditing();

    }

    this.petForm.get('especie')?.valueChanges.subscribe(
      especie => {

        if (this.aplicandoPet) {
          return;
        }

        this.limparRaca();

        void this.carregarRacas(
          String(especie || 'cachorro')
        );

      }
    );

    if (!this.isEditMode) {

      void this.carregarRacas(
        String(
          this.petForm.get('especie')?.value ||
          'cachorro'
        )
      );

    }

  }

  // =====================================
  // CRIAR FORMULÁRIO
  // =====================================

  createPetForm(): FormGroup {

    return this.fb.group({

      // Etapa 1 - Informações básicas

      nome: [
        '',
        [
          Validators.required,
          Validators.minLength(2),
          Validators.maxLength(120)
        ]
      ],

      especie: [
        'cachorro',
        Validators.required
      ],

      raca: [
        '',
        [
          Validators.required,
          Validators.maxLength(100)
        ]
      ],

      idade: [
        null,
        [
          Validators.min(0),
          Validators.max(600)
        ]
      ],

      unidade_idade: [
        'meses',
        Validators.required
      ],

      porte: [
        'medio',
        Validators.required
      ],

      genero: [''],

      // Etapa 2 - Saúde e personalidade

      temperamento: [[]],

      vacinado: [false],

      vermifugado: [false],

      castrado: [false],

      necessidades_especiais: [''],

      saude: [''],

      cuidados: [''],

      energia: [
        'medio',
        Validators.required
      ],

      // Etapa 3 - Foto e descrição

      fotos: [[]],

      historia: [''],

      casaIdeal: [''],

      descricao: [
        '',
        [
          Validators.required,
          Validators.minLength(20)
        ]
      ],

      caracteristicas_positivas: [''],

      localizacao: [
        '',
        [
          Validators.required,
          Validators.maxLength(255)
        ]
      ],

      contato: [
        {
          value: '',
          disabled: true
        }
      ]

    });

  }

  // =====================================
  // NAVEGAÇÃO ENTRE ETAPAS
  // =====================================

  nextStep(): void {

    if (
      this.canProceed() &&
      this.currentStep < this.totalSteps
    ) {

      this.currentStep++;

    }

  }

  prevStep(): void {

    if (
      !this.isSaving &&
      this.currentStep > 1
    ) {

      this.currentStep--;

    }

  }

  goToStep(step: number): void {

    if (
      this.isSaving ||
      this.isLoadingPet
    ) {
      return;
    }

    if (step < 1 || step > this.totalSteps) {
      return;
    }

    if (step > 1 && !this.isStep1Valid()) {
      return;
    }

    if (step > 2 && !this.isStep2Valid()) {
      return;
    }

    this.currentStep = step;

  }

  // =====================================
  // VALIDAR ETAPAS
  // =====================================

  canProceed(): boolean {

    if (
      this.isSaving ||
      this.isLoadingPet ||
      this.isReadingPhoto
    ) {

      return false;

    }

    switch (this.currentStep) {

      case 1:
        return this.isStep1Valid();

      case 2:
        return this.isStep2Valid();

      case 3:
        return this.isStep3Valid();

      default:
        return false;

    }

  }

  isStep1Valid(): boolean {

    const campos = [
      'nome',
      'especie',
      'raca',
      'idade',
      'unidade_idade',
      'porte'
    ];

    const idade = this.idadeEmMeses();

    const nome = String(
      this.petForm.get('nome')?.value || ''
    ).trim();

    const raca = String(
      this.petForm.get('raca')?.value || ''
    ).trim();

    const especie =
      this.petForm.get('especie')?.value;

    return campos.every(
      campo => this.petForm.get(campo)?.valid === true
    ) &&
    nome.length >= 2 &&
    raca.length > 0 &&
    ['cachorro', 'gato'].includes(especie) &&
    (
      idade === null ||
      (
        Number.isInteger(idade) &&
        idade >= 0 &&
        idade <= 600
      )
    );

  }

  isStep2Valid(): boolean {

    const energia =
      this.petForm.get('energia')?.value;

    return ['baixo', 'medio', 'alto'].includes(energia);

  }

  isStep3Valid(): boolean {

    const descricao = String(
      this.petForm.get('descricao')?.value || ''
    ).trim();

    const localizacao = String(
      this.petForm.get('localizacao')?.value || ''
    ).trim();

    const possuiFoto = Boolean(
      this.selectedImages &&
      (
        this.arquivoFoto ||
        this.fotoExistente
      )
    );

    return (
      !this.isReadingPhoto &&
      this.petForm.get('descricao')?.valid === true &&
      this.petForm.get('localizacao')?.valid === true &&
      descricao.length >= 20 &&
      localizacao.length > 0 &&
      possuiFoto
    );

  }

  // =====================================
  // CONVERTER IDADE PARA MESES
  // =====================================

  private idadeEmMeses(): number | null {

    const valor = this.petForm.get('idade')?.value;

    const unidade =
      this.petForm.get('unidade_idade')?.value;

    if (
      valor === null ||
      valor === undefined ||
      valor === ''
    ) {

      return null;

    }

    const idade = Number(valor);

    if (!Number.isFinite(idade)) {
      return NaN;
    }

    return unidade === 'anos'
      ? idade * 12
      : idade;

  }

  // =====================================
  // TEMPERAMENTO
  // =====================================

  toggleTemperamento(temperamento: string): void {

    const atuais: string[] =
      this.petForm.get('temperamento')?.value || [];

    const novos = atuais.includes(temperamento)

      ? atuais.filter(item => item !== temperamento)

      : [...atuais, temperamento];

    this.petForm.get('temperamento')?.setValue(novos);

  }

  isTemperamentoSelected(temperamento: string): boolean {

    const atuais: string[] =
      this.petForm.get('temperamento')?.value || [];

    return atuais.includes(temperamento);

  }

  selecionarGenero(valor: 'macho' | 'femea' | null): void {

    const campo = this.petForm.get('genero');

    if (!campo) {
      return;
    }

    campo.setValue(valor || '');
    campo.markAsTouched();

  }

  private normalizarGenero(
    valor: string | null | undefined
  ): 'macho' | 'femea' | null {

    const chave = String(valor || '')
      .trim()
      .toLocaleLowerCase('pt-BR')
      .normalize('NFD')
      .replace(/\p{M}/gu, '');

    if (chave === 'macho' || chave === 'm' || chave === 'masculino') {
      return 'macho';
    }

    if (chave === 'femea' || chave === 'f' || chave === 'feminino') {
      return 'femea';
    }

    return null;

  }

  // =====================================
  // SELECIONAR FOTO
  // =====================================

  onFileSelected(event: Event): void {

    if (this.isSaving || this.isLoadingPet) {
      return;
    }

    const input = event.target as HTMLInputElement;

    const file = input.files?.[0];

    if (!file) {
      this.mostrarPreviewAtual();
      return;
    }

    const validacao = this.validarArquivoFoto(file);

    if (!validacao.ok) {

      input.value = '';

      this.mostrarPreviewAtual();

      this.dialog.aviso(validacao.mensagem);

      return;

    }

    this.leituraFotoId++;
    this.isReadingPhoto = false;
    this.arquivoFoto = file;
    this.nomeArquivoFoto = file.name;
    this.limparPreviewLocal();
    this.previewLocal = URL.createObjectURL(file);
    this.selectedImages = this.previewLocal;

    this.petForm.get('fotos')?.setValue([
      file.name
    ]);

    input.value = '';

  }

  // =====================================
  // REMOVER FOTO
  // =====================================

  removeImage(): void {

    if (this.isSaving) {
      return;
    }

    this.leituraFotoId++;

    this.isReadingPhoto = false;

    this.arquivoFoto = null;

    this.fotoExistente = '';

    this.nomeArquivoFoto = '';

    this.limparPreviewLocal();

    this.selectedImages = '';

    this.petForm.get('fotos')?.setValue([]);

  }

  ngOnDestroy(): void {

    this.limparPreviewLocal();

  }

  // =====================================
  // SALVAR ANIMAL
  // =====================================

  async onSubmit(): Promise<void> {

    if (
      this.isSaving ||
      this.isLoadingPet ||
      this.isReadingPhoto
    ) {
      return;
    }

    const usuario = this.authService.currentUser;

    if (
      !this.authService.isAuthenticated() ||
      usuario?.role !== 'doador'
    ) {

      this.dialog.aviso('Faça login como doador.');

      this.router.navigate(['/auth']);

      return;

    }

    if (
      !this.isStep1Valid() ||
      !this.isStep2Valid() ||
      !this.isStep3Valid() ||
      this.petForm.invalid
    ) {

      this.petForm.markAllAsTouched();

      this.dialog.aviso('Preencha corretamente todas as etapas.');

      return;

    }

    if (
      this.isEditMode &&
      (
        !this.editingPetId ||
        !this.petOriginal
      )
    ) {

      this.dialog.erro('Não foi possível identificar o animal.');

      return;

    }

    this.isSaving = true;

    try {

      const dados =
        this.petForm.getRawValue() as PetData;

      let fotoUrl = this.fotoExistente;

      // Enviar a imagem para o C# antes
      // de cadastrar o animal.

      if (this.arquivoFoto) {

        const upload = await firstValueFrom(

          this.petService.uploadFoto(
            this.arquivoFoto
          )

        );

        if (
          !upload.success ||
          !(upload.foto_url || upload.url)
        ) {

          throw new Error(
            'Não foi possível salvar a imagem.'
          );

        }

        fotoUrl = upload.foto_url || upload.url;

        this.fotoExistente = fotoUrl;

        this.limparPreviewLocal();

        this.selectedImages = fotoUrl;

        this.nomeArquivoFoto = 'Foto atual';

        this.arquivoFoto = null;

        this.petForm.get('fotos')?.setValue([
          fotoUrl
        ]);

      }

      if (this.authService.currentUser !== usuario) {

        throw new Error(
          'A sessão foi alterada. Faça login novamente.'
        );

      }

      if (
        !fotoUrl ||
        this.fotoEhPlaceholder(fotoUrl)
      ) {

        throw new Error(
          'Selecione uma foto do animal. O logotipo do site não pode ser salvo como foto.'
        );

      }

      // Campos correspondentes ao DTO do C#.

      const racaResolvida = this.resolverRaca();

      if (!racaResolvida) {

        throw new Error(
          this.outraRacaAtiva
            ? 'Informe o nome da raça.'
            : 'Selecione a raça.'
        );

      }

      const racaSalvar =
        this.preservarRacaOriginal(racaResolvida);

      this.petForm.get('raca')?.setValue(racaSalvar);

      const payload = {

        nome: dados.nome.trim(),

        especie: dados.especie,

        raca: racaSalvar,

        idade: this.idadeEmMeses(),

        porte: dados.porte,

        genero: this.normalizarGenero(dados.genero),

        energia: dados.energia,

        personalidade:
          (dados.temperamento || []).join(', '),

        descricao:
          dados.descricao.trim(),

        caracteristicas_positivas:
          dados.caracteristicas_positivas || '',

        vacinado:
          dados.vacinado
            ? true
            : this.petOriginal?.vacinado === false
              ? false
              : null,

        vermifugado:
          dados.vermifugado
            ? true
            : this.petOriginal?.vermifugado === false
              ? false
              : null,

        castrado:
          dados.castrado
            ? true
            : this.petOriginal?.castrado === false
              ? false
              : null,

        necessidadesEspeciais:
          dados.necessidades_especiais?.trim() || null,

        localizacao:
          dados.localizacao.trim(),

        foto_url: fotoUrl,

        beneficioEmocional:
          this.petOriginal?.beneficioEmocional || '',

        saude:
          dados.saude?.trim() || null,

        cuidados:
          this.petOriginal?.codigoCatalogo
            ? (this.petOriginal.cuidados || '')
            : (dados.cuidados?.trim() || null),

        historia:
          dados.historia?.trim() || null,

        casaIdeal:
          dados.casaIdeal?.trim() || null

      };

      // Atualizar animal existente.

      if (
        this.isEditMode &&
        this.editingPetId
      ) {

        await firstValueFrom(

          this.petService.updatePet(
            this.editingPetId,
            payload
          )

        );

        await this.dialog.informar({
          titulo: 'Cadastro atualizado',
          mensagem:
            'As alterações foram salvas e aguardam nova aprovação do mediador.',
          confirmar: 'Voltar ao painel',
          variante: 'sucesso'
        });

      } else {

        // Cadastrar novo animal.

        await firstValueFrom(

          this.petService.createPet(payload)

        );

        await this.dialog.informar({
          titulo: 'Cadastro concluído',
          mensagem:
            'O registro do animal foi concluído e agora aguarda a aprovação do mediador.',
          confirmar: 'Voltar ao painel',
          variante: 'sucesso'
        });

      }

      this.voltarAoPainel();

    } catch (error) {

      console.error(
        'Erro ao salvar animal:',
        error
      );

      this.dialog.erro(this.tratarErro(error));

    } finally {

      this.isSaving = false;

    }

  }

  // =====================================
  // CARREGAR ANIMAL PARA EDIÇÃO
  // =====================================

  async loadPetForEditing(): Promise<void> {

    if (
      !this.editingPetId ||
      this.isLoadingPet
    ) {

      return;

    }

    this.isLoadingPet = true;

    try {

      const pets = await firstValueFrom(

        this.petService.loadMeusPets()

      );

      const pet = pets.find(
        item => item.id === this.editingPetId
      );

      if (!pet) {

        throw new Error(
          'Animal não encontrado ou sem permissão de edição.'
        );

      }

      if (
        pet.adotado ||
        pet.status === 'adotado'
      ) {

        throw new Error(
          'Animais adotados não podem ser editados.'
        );

      }

      this.petOriginal = pet;

      this.pet = pet;

      this.aplicandoPet = true;

      this.racaOriginalEdicao =
        String(pet.raca || '').trim();

      // Converter energia do Angular para o formulário.

      let energia: 'baixo' | 'medio' | 'alto' = 'medio';

      switch (String(pet.energia)) {

        case 'baixo':
        case 'calmo-caseiro':

          energia = 'baixo';

          break;

        case 'medio':
        case 'médio':
        case 'moderado':

          energia = 'medio';

          break;

        case 'alto':
        case 'ativo-aventurado':

          energia = 'alto';

          break;

      }

      const temperamentos =

        (pet.personalidade || '')

          .split(',')

          .map(item => item.trim())

          .filter(Boolean);

      const fotoSalva =
        pet.foto_url ||
        pet.foto ||
        '';

      // O caminho do logotipo foi gravado no lugar da foto.
      // Trata como ausência de imagem para exigir um upload real.
      this.fotoExistente = this.fotoEhPlaceholder(fotoSalva)
        ? ''
        : fotoSalva;

      this.limparPreviewLocal();

      this.arquivoFoto = null;

      this.selectedImages = this.fotoExistente;

      this.nomeArquivoFoto = this.fotoExistente
        ? 'Foto atual'
        : '';

      this.petForm.patchValue({

        nome: pet.nome,

        especie: pet.especie,

        raca: pet.raca,

        idade: pet.idade,

        unidade_idade: 'meses',

        porte: pet.porte,

        genero: this.normalizarGenero(pet.genero) || '',

        energia,

        temperamento: temperamentos,

        vacinado: pet.vacinado === true,

        vermifugado: pet.vermifugado === true,

        castrado: pet.castrado === true,

        necessidades_especiais:
          pet.necessidadesEspeciais || '',

        saude:
          pet.saude || '',

        cuidados:
          pet.codigoCatalogo
            ? ''
            : (pet.cuidados || ''),

        historia:
          pet.historia || '',

        casaIdeal:
          pet.casaIdeal || '',

        descricao:
          pet.descricao || '',

        caracteristicas_positivas:
          pet.caracteristicas_positivas || '',

        localizacao:
          pet.localizacao || '',

        fotos:
          this.fotoExistente
            ? [this.fotoExistente]
            : []

      });

      if (pet.codigoCatalogo) {
        this.petForm.get('cuidados')?.disable();
      } else {
        this.petForm.get('cuidados')?.enable();
      }

      await this.carregarRacas(
        String(pet.especie || 'cachorro')
      );

      this.aplicarRacaSalva(pet.raca);

      this.aplicandoPet = false;

    } catch (error) {

      this.aplicandoPet = false;

      console.error(
        'Erro ao carregar animal:',
        error
      );

      this.dialog.erro(this.tratarErro(error));

      this.voltarAoPainel();

    } finally {

      this.isLoadingPet = false;

    }

  }

  // =====================================
  // TRATAMENTO DE ERROS
  // =====================================

  private extensaoArquivo(nome: string): string {

    const texto = String(nome || '');
    const ponto = texto.lastIndexOf('.');

    return ponto >= 0
      ? texto.slice(ponto).toLowerCase()
      : '';

  }

  private validarArquivoFoto(
    arquivo: File
  ): { ok: boolean; mensagem: string } {

    const tipo = String(arquivo.type || '').toLowerCase();
    const extensao = this.extensaoArquivo(arquivo.name);
    const tipoAceito = !tipo || this.tiposFoto.includes(tipo);
    const extensaoAceita = this.extensoesFoto.includes(extensao);

    if (!tipoAceito || !extensaoAceita) {
      return {
        ok: false,
        mensagem: 'Selecione uma imagem JPG, PNG ou WEBP.'
      };
    }

    if (arquivo.size > this.limiteFoto) {
      return {
        ok: false,
        mensagem: 'A foto deve ter até 5 MB.'
      };
    }

    return { ok: true, mensagem: '' };

  }

  private limparPreviewLocal(): void {

    if (!this.previewLocal) {
      return;
    }

    URL.revokeObjectURL(this.previewLocal);
    this.previewLocal = '';

  }

  private mostrarPreviewAtual(): void {

    if (this.previewLocal) {
      this.selectedImages = this.previewLocal;
      return;
    }

    this.selectedImages = this.fotoExistente;
    this.nomeArquivoFoto = this.fotoExistente
      ? (this.nomeArquivoFoto || 'Foto atual')
      : '';

  }

  private fotoEhPlaceholder(
    url: string | null | undefined
  ): boolean {

    let valor = String(url || '').trim();

    if (!valor) {
      return false;
    }

    try {
      valor = decodeURIComponent(valor);
    } catch {
      // Mantém o texto original se a URL estiver malformada.
    }

    return valor
      .toLowerCase()
      .includes('thunderpets (4) (1).png');

  }

  private tratarErro(error: unknown): string {

    if (error instanceof HttpErrorResponse) {

      if (error.status === 0) {

        return 'Não foi possível conectar à PetsAPI.';

      }

      if (error.status === 401) {

        return 'Sua sessão expirou. Faça login novamente.';

      }

      if (error.status === 403) {

        return 'Você não possui permissão para esta operação.';

      }

      if (error.status === 409) {

        return 'O registro foi alterado. Atualize a página e tente novamente.';

      }

      if (error.error?.errors) {

        return Object.values(error.error.errors)

          .flat()

          .map(String)

          .join('\n');

      }

      if (error.error?.mensagem) {

        return error.error.mensagem;

      }

      if (error.error?.error) {

        return error.error.error;

      }

    }

    if (error instanceof Error) {

      return error.message;

    }

    return 'Não foi possível concluir a operação.';

  }

  // =====================================
  // FUNÇÕES UTILIZADAS PELO HTML
  // =====================================

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {

    const alvo = event.target as HTMLElement | null;

    if (!alvo?.closest('.combo-raca')) {
      this.fecharListaRacas();
    }

  }

  abrirListaRacas(): void {

    this.listaRacasAberta = true;

    this.atualizarRacasVisiveis(
      this.filtroAoAbrir()
    );

  }

  onRacaBusca(event: Event): void {

    const valor =
      (event.target as HTMLInputElement).value;

    this.racaBusca = valor;

    this.petForm.get('raca')?.markAsTouched();

    this.listaRacasAberta = true;

    this.atualizarRacasVisiveis(valor.trim());

  }

  onRacaTecla(event: KeyboardEvent): void {

    if (event.key === 'ArrowDown') {

      event.preventDefault();

      if (!this.listaRacasAberta) {
        this.abrirListaRacas();
      } else {
        this.moverRaca(1);
      }

      return;

    }

    if (event.key === 'ArrowUp') {

      event.preventDefault();

      if (!this.listaRacasAberta) {
        this.abrirListaRacas();
      } else {
        this.moverRaca(-1);
      }

      return;

    }

    if (
      event.key === 'Enter' &&
      this.listaRacasAberta
    ) {

      event.preventDefault();

      const nome =
        this.racasVisiveis[this.indiceRacaAtivo];

      if (nome) {
        this.confirmarRaca(nome, true);
      }

      return;

    }

    if (event.key === 'Escape') {

      event.preventDefault();

      this.racaBusca = this.racaConfirmada;

      this.fecharListaRacas();

    }

  }

  onRacaBlur(): void {

    window.setTimeout(() => {

      const exato = this.buscarRacaExata(this.racaBusca);

      this.fecharListaRacas();

      if (exato) {
        this.confirmarRaca(exato, false);
        return;
      }

      this.racaBusca = this.racaConfirmada;

    }, 0);

  }

  onOutraRaca(event: Event): void {

    this.racaOutraNome =
      (event.target as HTMLInputElement).value;

    if (this.racaConfirmada === this.racaOutra) {

      this.petForm.get('raca')?.setValue(
        this.racaOutraNome.trim()
      );

      this.petForm.get('raca')?.markAsTouched();

    }

  }

  confirmarRaca(
    nome: string,
    focarOutra = false
  ): void {

    if (!nome) {

      this.limparRaca();

      return;

    }

    if (nome === this.racaOutra) {

      this.racaConfirmada = this.racaOutra;

      this.racaBusca = this.racaOutra;

      this.outraRacaAtiva = true;

      this.petForm.get('raca')?.setValue(
        this.racaOutraNome.trim()
      );

      this.fecharListaRacas();

      if (focarOutra) {

        window.setTimeout(() => {
          document.getElementById('racaOutra')?.focus();
        }, 0);

      }

      return;

    }

    this.racaConfirmada = nome;

    this.racaBusca = nome;

    this.outraRacaAtiva = false;

    this.racaOutraNome = '';

    this.petForm.get('raca')?.setValue(nome);

    this.petForm.get('raca')?.markAsTouched();

    this.fecharListaRacas();

  }

  private async carregarRacas(
    especie: string
  ): Promise<void> {

    const pedido = ++this.pedidoRacas;

    const chave =
      String(especie || '').toLowerCase() === 'gato'
        ? 'gato'
        : 'cachorro';

    this.racasCarregando = true;

    try {

      if (!this.cacheRacas[chave]) {

        const resposta = await firstValueFrom(
          this.animaisApi.getRacas(chave)
        );

        if (pedido !== this.pedidoRacas) {
          return;
        }

        const nomes = this.extrairNomesRacas(resposta);

        if (!nomes.length) {
          throw new Error('Lista de raças vazia.');
        }

        this.cacheRacas[chave] =
          this.montarListaRacas(nomes);

      }

      if (pedido !== this.pedidoRacas) {
        return;
      }

      this.definirOpcoesRaca(
        this.cacheRacas[chave] || [],
        false
      );

    } catch {

      if (pedido !== this.pedidoRacas) {
        return;
      }

      this.definirOpcoesRaca(
        this.montarListaRacas(
          this.animaisApi.racasDeContingencia(chave)
        ),
        true
      );

    } finally {

      if (pedido === this.pedidoRacas) {
        this.racasCarregando = false;
      }

    }

  }

  private definirOpcoesRaca(
    lista: string[],
    fallback: boolean
  ): void {

    this.opcoesRaca = lista;

    this.racasFallback = fallback;

    if (this.listaRacasAberta) {
      this.atualizarRacasVisiveis(this.filtroAoAbrir());
    }

  }

  private aplicarRacaSalva(
    raca: string | null | undefined
  ): void {

    const nome = String(raca || '').trim();

    if (
      !nome ||
      this.normalizarRaca(nome) === 'nao informado'
    ) {

      this.limparRaca();

      return;

    }

    if (this.ehSrd(nome)) {

      this.confirmarRaca(this.racaSrd);

      this.petForm.get('raca')?.setValue(nome);

      return;

    }

    const exato = this.opcoesRaca.find(item =>
      item !== this.racaOutra &&
      this.normalizarRaca(item) ===
        this.normalizarRaca(nome)
    );

    if (exato) {

      this.confirmarRaca(exato);

      this.petForm.get('raca')?.setValue(nome);

      return;

    }

    this.opcoesRaca = this.montarListaRacas([
      ...this.opcoesRaca,
      nome
    ]);

    this.confirmarRaca(nome);

    this.petForm.get('raca')?.setValue(nome);

  }

  private resolverRaca(): string {

    const digitado = this.racaBusca.trim();

    const exato = this.buscarRacaExata(digitado);

    if (exato && exato !== this.racaOutra) {
      return exato;
    }

    const outra =
      exato === this.racaOutra ||
      (
        this.racaConfirmada === this.racaOutra &&
        this.normalizarRaca(digitado) ===
          this.normalizarRaca(this.racaOutra)
      );

    if (!outra) {
      return '';
    }

    const nome = this.racaOutraNome.trim();

    if (
      !nome ||
      this.normalizarRaca(nome) ===
        this.normalizarRaca(this.racaOutra)
    ) {
      return '';
    }

    return nome;

  }

  private preservarRacaOriginal(
    raca: string
  ): string {

    const original = this.racaOriginalEdicao.trim();

    if (
      original &&
      this.racaEquivalente(raca, original)
    ) {
      return original;
    }

    return raca;

  }

  private limparRaca(): void {

    this.racaConfirmada = '';

    this.racaBusca = '';

    this.racaOutraNome = '';

    this.outraRacaAtiva = false;

    this.petForm.get('raca')?.setValue('');

    this.fecharListaRacas();

  }

  private montarListaRacas(nomes: string[]): string[] {

    const vistos = new Set<string>();

    const racas: string[] = [];

    nomes.forEach(nome => {

      const limpo = String(nome || '').trim();

      const chave = this.normalizarRaca(limpo);

      if (
        !limpo ||
        chave === this.normalizarRaca(this.racaSrd) ||
        chave === this.normalizarRaca(this.racaOutra) ||
        vistos.has(chave)
      ) {
        return;
      }

      vistos.add(chave);

      racas.push(limpo);

    });

    racas.sort((a, b) =>
      a.localeCompare(b, 'pt-BR', { sensitivity: 'base' })
    );

    return [this.racaSrd, this.racaOutra, ...racas];

  }

  private extrairNomesRacas(lista: unknown): string[] {

    const origem = Array.isArray(lista)
      ? lista
      : Array.isArray((lista as { racas?: unknown })?.racas)
        ? (lista as { racas: unknown[] }).racas
        : [];

    return origem.map(item => {

      if (typeof item === 'string') {
        return item;
      }

      if (item && typeof item === 'object') {

        const registro = item as {
          nome?: string;
          name?: string;
          raca?: string;
        };

        return registro.nome ||
          registro.name ||
          registro.raca ||
          '';

      }

      return '';

    });

  }

  private atualizarRacasVisiveis(filtro: string): void {

    const consulta = this.normalizarRaca(filtro);

    const racas = this.opcoesRaca.filter(item =>
      item !== this.racaSrd &&
      item !== this.racaOutra
    );

    const encontradas = consulta
      ? racas.filter(item =>
          this.normalizarRaca(item).includes(consulta)
        )
      : racas;

    const especiais = [this.racaSrd, this.racaOutra]
      .filter(item =>
        this.opcoesRaca.includes(item) &&
        (
          !consulta ||
          this.normalizarRaca(item).includes(consulta)
        )
      );

    if (
      consulta &&
      !encontradas.length &&
      this.opcoesRaca.includes(this.racaOutra) &&
      !especiais.includes(this.racaOutra)
    ) {
      especiais.push(this.racaOutra);
    }

    this.racasVisiveis = [...especiais, ...encontradas];

    const selecionado = this.racasVisiveis.findIndex(item =>
      this.racaConfirmada &&
      this.normalizarRaca(item) ===
        this.normalizarRaca(this.racaConfirmada)
    );

    this.indiceRacaAtivo =
      selecionado >= 0 ? selecionado : 0;

  }

  private buscarRacaExata(texto: string): string {

    const chave = this.normalizarRaca(texto);

    if (!chave) {
      return '';
    }

    return this.opcoesRaca.find(item =>
      this.normalizarRaca(item) === chave
    ) || '';

  }

  private filtroAoAbrir(): string {

    const texto = this.racaBusca.trim();

    if (!texto) {
      return '';
    }

    if (
      this.racaConfirmada &&
      this.normalizarRaca(texto) ===
        this.normalizarRaca(this.racaConfirmada)
    ) {
      return '';
    }

    return texto;

  }

  private moverRaca(delta: number): void {

    if (!this.racasVisiveis.length) {
      return;
    }

    this.indiceRacaAtivo = Math.max(
      0,
      Math.min(
        this.racasVisiveis.length - 1,
        this.indiceRacaAtivo + delta
      )
    );

  }

  private fecharListaRacas(): void {

    this.listaRacasAberta = false;

  }

  private ehSrd(nome: string): boolean {

    const chave = this.normalizarRaca(nome);

    return chave === this.normalizarRaca(this.racaSrd) ||
      chave === 'srd' ||
      chave === 'sem raca definida' ||
      chave === 'sem raca definida (srd)';

  }

  private racaEquivalente(
    a: string,
    b: string
  ): boolean {

    if (this.ehSrd(a) && this.ehSrd(b)) {
      return true;
    }

    return this.normalizarRaca(a) ===
      this.normalizarRaca(b);

  }

  private normalizarRaca(texto: string): string {

    return String(texto || '')
      .trim()
      .toLocaleLowerCase('pt-BR')
      .normalize('NFD')
      .replace(/\p{M}/gu, '');

  }

  getProgressPercentage(): number {

    return (this.currentStep / this.totalSteps) * 100;

  }

  voltarAoPainel(): void {

    this.router.navigate(['/meu-painel']);

  }

  async cancelCadastro(): Promise<void> {

    if (this.isSaving) {
      return;
    }

    const confirmado = await this.dialog.confirmar({
      titulo: 'Cancelar cadastro',
      mensagem: 'Deseja cancelar o cadastro?',
      confirmar: 'Cancelar cadastro',
      cancelar: 'Continuar preenchendo'
    });

    if (confirmado) {

      this.voltarAoPainel();

    }

  }

  getFieldError(field: string): string {

    const control = this.petForm.get(field);

    if (!control || !control.errors) {
      return '';
    }

    if (control.hasError('required')) {

      return 'Campo obrigatório.';

    }

    if (control.hasError('minlength')) {

      return `Mínimo de ${control.errors['minlength'].requiredLength} caracteres.`;

    }

    if (control.hasError('maxlength')) {

      return `Máximo de ${control.errors['maxlength'].requiredLength} caracteres.`;

    }

    if (control.hasError('min')) {

      return 'Valor abaixo do permitido.';

    }

    if (control.hasError('max')) {

      return 'Valor acima do permitido.';

    }

    if (control.hasError('pattern')) {

      return 'Formato inválido.';

    }

    return '';

  }

  getIdadeLabel(): string {

    const idade =
      this.petForm.get('idade')?.value;

    const unidade =
      this.petForm.get('unidade_idade')?.value;

    if (
      idade === null ||
      idade === undefined ||
      idade === ''
    ) {

      return 'Não informada';

    }

    if (unidade === 'anos') {

      return `${idade} ${idade === 1 ? 'ano' : 'anos'}`;

    }

    return `${idade} ${idade === 1 ? 'mês' : 'meses'}`;

  }

  getPorteIcon(): string {

    const porte =
      this.petForm.get('porte')?.value;

    return this.portesDisponiveis.find(
      item => item.value === porte
    )?.icon || '🐾';

  }

  getEspecieIcon(): string {

    const especie =
      this.petForm.get('especie')?.value;

    return this.especiesDisponiveis.find(
      item => item.value === especie
    )?.icon || '🐾';

  }

}
