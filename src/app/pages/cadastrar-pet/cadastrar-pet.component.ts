
import { Component, OnInit } from '@angular/core';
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

  fotos: string[];
  descricao: string;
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

export class CadastrarPetComponent implements OnInit {

  currentStep = 1;
  totalSteps = 3;

  usuarioAtual: any = null;

  selectedImages = '';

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

  private leituraFotoId = 0;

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
    private authService: AuthService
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

      alert('Somente doadores podem cadastrar animais.');

      this.router.navigate([
        this.authService.getPanelRoute(usuario.role)
      ]);

      return;

    }

    this.usuarioAtual = usuario;

    const params = this.route.snapshot.queryParamMap;

    this.isEditMode = params.get('edit') === 'true';

    const id = Number(params.get('id'));

    this.editingPetId =
      Number.isInteger(id) && id > 0
        ? id
        : null;

    if (this.isEditMode) {

      if (!this.editingPetId) {

        alert('Animal inválido.');

        this.voltarAoPainel();

        return;

      }

      void this.loadPetForEditing();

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

      genero: [
        {
          value: '',
          disabled: true
        }
      ],

      // Etapa 2 - Saúde e personalidade

      temperamento: [[]],

      vacinado: [false],

      vermifugado: [false],

      castrado: [false],

      necessidades_especiais: [''],

      energia: [
        'medio',
        Validators.required
      ],

      // Etapa 3 - Foto e descrição

      fotos: [[]],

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
      return;
    }

    const formatosPermitidos = [
      'image/jpeg',
      'image/png',
      'image/webp'
    ];

    if (!formatosPermitidos.includes(file.type)) {

      alert('Selecione uma imagem JPG, PNG ou WEBP.');

      input.value = '';

      return;

    }

    const tamanhoMaximo = 5 * 1024 * 1024;

    if (file.size > tamanhoMaximo) {

      alert('A imagem deve possuir no máximo 5 MB.');

      input.value = '';

      return;

    }

    const leituraAtual = ++this.leituraFotoId;

    this.isReadingPhoto = true;

    const reader = new FileReader();

    reader.onload = () => {

      if (leituraAtual !== this.leituraFotoId) {
        return;
      }

      if (typeof reader.result !== 'string') {

        this.isReadingPhoto = false;

        return;

      }

      // O File será enviado para a API.
      // O Base64 é utilizado apenas na prévia.

      this.arquivoFoto = file;

      this.selectedImages = reader.result;

      this.petForm.get('fotos')?.setValue([
        this.selectedImages
      ]);

      this.isReadingPhoto = false;

    };

    reader.onerror = () => {

      if (leituraAtual !== this.leituraFotoId) {
        return;
      }

      this.isReadingPhoto = false;

      alert('Não foi possível abrir a imagem.');

    };

    reader.readAsDataURL(file);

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

    this.selectedImages = '';

    this.petForm.get('fotos')?.setValue([]);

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

      alert('Faça login como doador.');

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

      alert('Preencha corretamente todas as etapas.');

      return;

    }

    if (
      this.isEditMode &&
      (
        !this.editingPetId ||
        !this.petOriginal
      )
    ) {

      alert('Não foi possível identificar o animal.');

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

        this.selectedImages = fotoUrl;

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

      const payload = {

        nome: dados.nome.trim(),

        especie: dados.especie,

        raca: dados.raca.trim(),

        idade: this.idadeEmMeses(),

        porte: dados.porte,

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
          this.petOriginal?.saude || '',

        cuidados:
          this.petOriginal?.cuidados || '',

        historia:
          this.petOriginal?.historia || '',

        casaIdeal:
          this.petOriginal?.casaIdeal || ''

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

        alert(
          'Animal atualizado! O cadastro será avaliado novamente pelo mediador.'
        );

      } else {

        // Cadastrar novo animal.

        await firstValueFrom(

          this.petService.createPet(payload)

        );

        alert(
          'Animal cadastrado com sucesso! Aguarde a aprovação do mediador.'
        );

      }

      this.voltarAoPainel();

    } catch (error) {

      console.error(
        'Erro ao salvar animal:',
        error
      );

      alert(this.tratarErro(error));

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

      this.selectedImages = this.fotoExistente;

      this.petForm.patchValue({

        nome: pet.nome,

        especie: pet.especie,

        raca: pet.raca,

        idade: pet.idade,

        unidade_idade: 'meses',

        porte: pet.porte,

        energia,

        temperamento: temperamentos,

        vacinado: pet.vacinado === true,

        vermifugado: pet.vermifugado === true,

        castrado: pet.castrado === true,

        necessidades_especiais:
          pet.necessidadesEspeciais || '',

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

    } catch (error) {

      console.error(
        'Erro ao carregar animal:',
        error
      );

      alert(this.tratarErro(error));

      this.voltarAoPainel();

    } finally {

      this.isLoadingPet = false;

    }

  }

  // =====================================
  // TRATAMENTO DE ERROS
  // =====================================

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

  getProgressPercentage(): number {

    return (this.currentStep / this.totalSteps) * 100;

  }

  voltarAoPainel(): void {

    this.router.navigate(['/meu-painel']);

  }

  cancelCadastro(): void {

    if (this.isSaving) {
      return;
    }

    if (confirm('Deseja cancelar o cadastro?')) {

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
