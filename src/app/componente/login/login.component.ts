
import {
  Component,
  EventEmitter,
  HostListener,
  Input,
  OnInit,
  Output
} from '@angular/core';

import { CommonModule } from '@angular/common';

import {
  ReactiveFormsModule,
  FormBuilder,
  FormGroup,
  Validators
} from '@angular/forms';

import { Router } from '@angular/router';

import {
  AuthService,
  Usuario
} from '../../services/auth.service';

import {
  PoliticaPrivacidadeComponent
} from '../../politica-privacidade/politica-privacidade.component';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    PoliticaPrivacidadeComponent
  ],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css'
})

export class LoginComponent implements OnInit {

  @Input() startInCadastro = false;

  @Output() closed = new EventEmitter<void>();

  isCadastroMode = false;
  isLoading = false;
  isSubmitted = false;

  errorMessage = '';
  successMessage = '';

  loginForm: FormGroup;
  cadastroForm: FormGroup;

  showPoliticaPrivacidade = false;

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private router: Router
  ) {
    this.loginForm = this.createLoginForm();

    this.cadastroForm = this.createCadastroForm();

    this.configurarCodigoConvite();
  }

  // =====================================
  // INICIALIZAÇÃO
  // =====================================

  ngOnInit(): void {

    if (typeof window === 'undefined') {
      this.isCadastroMode = this.startInCadastro;
      return;
    }

    const urlParams =
      new URLSearchParams(window.location.search);

    const tab = urlParams.get('tab');

    this.isCadastroMode =
      this.startInCadastro || tab === 'cadastro';
  }

  // =====================================
  // FORMULÁRIO DE LOGIN
  // =====================================

  private createLoginForm(): FormGroup {

    return this.fb.group({

      email: [
        '',
        [
          Validators.required,
          Validators.email
        ]
      ],

      password: [
        '',
        Validators.required
      ],

      rememberMe: [false]

    });
  }

  // =====================================
  // FORMULÁRIO DE CADASTRO
  // =====================================

  private createCadastroForm(): FormGroup {

    return this.fb.group({

      nome: [
        '',
        [
          Validators.required,
          Validators.minLength(2),
          Validators.maxLength(120)
        ]
      ],

      email: [
        '',
        [
          Validators.required,
          Validators.email,
          Validators.maxLength(255)
        ]
      ],

      password: [
        '',
        [
          Validators.required,
          Validators.minLength(8),
          Validators.maxLength(128)
        ]
      ],

      tipo: [
        'adotante',
        Validators.required
      ],

      lgpd: [
        false,
        Validators.requiredTrue
      ],

      codigoConvite: ['']

    });
  }

  // =====================================
  // CÓDIGO DE CONVITE DO MEDIADOR
  // =====================================

  private configurarCodigoConvite(): void {

    this.cadastroForm
      .get('tipo')
      ?.valueChanges.subscribe(tipo => {

        const codigo =
          this.cadastroForm.get('codigoConvite');

        if (tipo === 'mediador') {

          codigo?.setValidators([
            Validators.required,
            Validators.maxLength(256)
          ]);

        } else {

          codigo?.clearValidators();

          codigo?.setValue('', {
            emitEvent: false
          });
        }

        codigo?.updateValueAndValidity({
          emitEvent: false
        });
      });
  }

  // =====================================
  // ALTERNAR LOGIN E CADASTRO
  // =====================================

  toggleMode(mode: 'login' | 'cadastro'): void {

    if (this.isLoading) return;

    this.isCadastroMode = mode === 'cadastro';

    this.errorMessage = '';
    this.successMessage = '';
    this.isSubmitted = false;
  }

  // =====================================
  // MENSAGENS DE FEEDBACK
  // =====================================

  private showMessage(
    message: string,
    type: 'success' | 'error'
  ): void {

    this.hideMessages();

    if (type === 'success') {
      this.successMessage = message;
    } else {
      this.errorMessage = message;
    }
  }

  private hideMessages(): void {

    this.errorMessage = '';
    this.successMessage = '';
  }

  // =====================================
  // LOGIN - PETSAPI
  // =====================================

  async onLogin(): Promise<void> {

    if (this.isLoading) return;

    this.isSubmitted = true;

    this.hideMessages();

    if (this.loginForm.invalid) {

      this.loginForm.markAllAsTouched();

      return;
    }

    this.isLoading = true;

    try {

      const { email, password, rememberMe } =
        this.loginForm.value;

      const result =
        await this.authService.login({

          email: email.trim(),

          password,

          rememberMe: rememberMe === true
        });

      if (result.success) {

        this.showMessage(
          'Login realizado com sucesso.',
          'success'
        );

        this.goToPanel(
          this.authService.currentUser?.role
        );

      } else {

        this.showMessage(
          result.error || 'Erro no login.',
          'error'
        );
      }

    } catch {

      this.showMessage(
        'Não foi possível realizar o login.',
        'error'
      );

    } finally {

      this.isLoading = false;
    }
  }

  // =====================================
  // CADASTRO - MYSQL
  // =====================================

  async onCadastro(): Promise<void> {

    if (this.isLoading) return;

    this.isSubmitted = true;

    this.hideMessages();

    const {
      nome,
      email,
      password,
      tipo,
      lgpd,
      codigoConvite
    } = this.cadastroForm.value;

    // Verificar política de privacidade
    if (!lgpd) {

      this.showMessage(
        'Você deve concordar com a Política de Privacidade.',
        'error'
      );

      this.cadastroForm.markAllAsTouched();

      return;
    }

    // Verificar código do mediador
    if (
      tipo === 'mediador' &&
      !codigoConvite?.trim()
    ) {

      this.showMessage(
        'Informe o código de convite do mediador.',
        'error'
      );

      this.cadastroForm.markAllAsTouched();

      return;
    }

    // Verificar os outros campos
    if (this.cadastroForm.invalid) {

      this.cadastroForm.markAllAsTouched();

      return;
    }

    this.isLoading = true;

    try {

      const role = this.resolveRole(tipo);

      const result =
        await this.authService.register({

          nome: nome.trim(),

          email: email.trim(),

          password,

          role,

          lgpd,

          codigoConvite:
            role === 'mediador'
              ? codigoConvite.trim()
              : undefined
        });

      if (result.success) {

        this.showMessage(
          'Conta criada com sucesso.',
          'success'
        );

        // O AuthService já realiza o login.
        // Utilizar o perfil retornado pelo backend.

        this.goToPanel(
          this.authService.currentUser?.role
        );

      } else {

        this.showMessage(
          result.error || 'Erro no cadastro.',
          'error'
        );
      }

    } catch {

      this.showMessage(
        'Não foi possível realizar o cadastro.',
        'error'
      );

    } finally {

      this.isLoading = false;
    }
  }

  // =====================================
  // ERROS DO FORMULÁRIO DE LOGIN
  // =====================================

  get loginFormErrors() {

    return {

      email:
        this.loginForm.get('email')?.errors,

      password:
        this.loginForm.get('password')?.errors

    };
  }

  // =====================================
  // ERROS DO FORMULÁRIO DE CADASTRO
  // =====================================

  get cadastroFormErrors() {

    return {

      nome:
        this.cadastroForm.get('nome')?.errors,

      email:
        this.cadastroForm.get('email')?.errors,

      password:
        this.cadastroForm.get('password')?.errors,

      tipo:
        this.cadastroForm.get('tipo')?.errors,

      lgpd:
        this.cadastroForm.get('lgpd')?.errors,

      codigoConvite:
        this.cadastroForm
          .get('codigoConvite')?.errors

    };
  }

  // =====================================
  // POLÍTICA DE PRIVACIDADE
  // =====================================

  openPoliticaPrivacidade(): void {

    this.showPoliticaPrivacidade = true;
  }

  onPoliticaPrivacidadeClosed(): void {

    this.showPoliticaPrivacidade = false;
  }

  // =====================================
  // FECHAR MODAL COM ESC
  // =====================================

  @HostListener('document:keydown.escape')
  onEscape(): void {

    if (this.showPoliticaPrivacidade) {

      this.showPoliticaPrivacidade = false;

      return;
    }

    this.closeModal();
  }

  closeModal(): void {

    if (this.isLoading) return;

    this.closed.emit();

    if (this.router.url.startsWith('/auth')) {

      this.router.navigate(['/']);
    }
  }

  // =====================================
  // IDENTIFICAR PERFIL DO CADASTRO
  // =====================================

  private resolveRole(
    tipo: string
  ): 'adotante' | 'doador' | 'mediador' {

    if (
      tipo === 'doador' ||
      tipo === 'mediador'
    ) {

      return tipo;
    }

    return 'adotante';
  }

  // =====================================
  // REDIRECIONAR PARA O PAINEL
  // =====================================

  private goToPanel(
    role?: Usuario['role'] | null
  ): void {

    if (!role) {

      this.showMessage(
        'Não foi possível identificar seu perfil.',
        'error'
      );

      return;
    }

    this.closed.emit();

    const returnUrl = this.safeReturnUrl();

    if (returnUrl) {

      this.router.navigateByUrl(returnUrl);

      return;
    }

    this.router.navigate([
      this.authService.getPanelRoute(role)
    ]);
  }

  // =====================================
  // VALIDAR URL DE RETORNO
  // =====================================

  private safeReturnUrl(): string | null {

    if (typeof window === 'undefined') {
      return null;
    }

    const raw = new URLSearchParams(
      window.location.search
    ).get('returnUrl');

    if (
      !raw ||
      !raw.startsWith('/') ||
      raw.startsWith('//') ||
      raw.includes('\\') ||
      raw.startsWith('/auth')
    ) {

      return null;
    }

    return raw;
  }
}
