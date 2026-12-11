
import { Injectable } from '@angular/core';
import {
  HttpClient,
  HttpHeaders,
  HttpErrorResponse
} from '@angular/common/http';

import {
  BehaviorSubject,
  firstValueFrom
} from 'rxjs';

import { environment } from '../../environments/environment';

// =====================================
// INTERFACES
// =====================================

export interface Usuario {
  id?: number;
  email: string;
  nome: string;

  role: 'mediador' | 'voluntario' |
        'doador' | 'adotante' | 'comum';

  createdAt: string;
  telefone?: string | null;
  foto?: string | null;
  ativo?: boolean;
}

export interface LoginCredentials {
  email: string;
  password: string;
  rememberMe?: boolean;
}

export interface RegisterCredentials {
  email: string;
  password: string;
  nome: string;
  role: Usuario['role'];
  telefone?: string;
  lgpd?: boolean;
  codigoConvite?: string;
}

interface AuthResponse {
  success: boolean;
  error?: string;
  token?: string;
  expiracao?: string;
  usuario?: Usuario;
}

interface ResultadoAuth {
  success: boolean;
  error?: string;
}

interface Sessao {
  usuario: Usuario;
  token: string;
  expiracao: string;
}

// =====================================
// AUTH SERVICE
// =====================================

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  private readonly API_URL = environment.apiUrl;

  private readonly LOGGED_USER_KEY =
    'thunderpets_logged_user';

  private readonly TOKEN_KEY =
    'thunderpets_token';

  private readonly EXPIRACAO_KEY =
    'thunderpets_expiracao';

  private sessao: Sessao | null = null;

  private usuarios: Usuario[] = [];

  private currentUserSubject =
    new BehaviorSubject<Usuario | null>(null);

  public currentUser$ =
    this.currentUserSubject.asObservable();

  constructor(private http: HttpClient) {
    this.loadUserFromStorage();
  }

  // =====================================
  // USUÁRIO ATUAL
  // =====================================

  get currentUser(): Usuario | null {
    return this.currentUserSubject.value;
  }

  // Obter usuário atual síncrono (para uso em componentes)
  getCurrentUserValue(): Usuario | null {
    return this.currentUserSubject.value;
  }

  // =====================================
  // OBTER TOKEN JWT
  // =====================================

  getToken(): string | null {
    if (!this.sessao) {
      return null;
    }

    const expiracao =
      Date.parse(this.sessao.expiracao);

    if (!Number.isFinite(expiracao) ||
        expiracao <= Date.now()) {

      this.logout();
      return null;
    }

    return this.sessao.token;
  }

  // =====================================
  // VERIFICAR AUTENTICAÇÃO
  // =====================================

  isAuthenticated(): boolean {
    return this.getToken() !== null &&
           this.currentUser !== null;
  }

  // =====================================
  // REDIRECIONAR PARA OS PAINÉIS
  // =====================================

  getPanelRoute(
    role?: Usuario['role'] | null
  ): string {

    if (role === 'mediador') {
      return '/painel-mediador';
    }

    if (role === 'doador') {
      return '/meu-painel';
    }

    return '/painel-adotante';
  }

  // =====================================
  // LOGIN - API C#
  // =====================================

  async login(
    credentials: LoginCredentials
  ): Promise<ResultadoAuth> {

    try {
      const resposta = await firstValueFrom(
        this.http.post<AuthResponse>(
          `${this.API_URL}/Auth/login`,
          {
            email: credentials.email,
            password: credentials.password
          }
        )
      );

      if (!resposta.success ||
          !resposta.token ||
          !resposta.usuario ||
          !resposta.expiracao) {

        return {
          success: false,
          error: resposta.error ||
            'Não foi possível realizar o login.'
        };
      }

      this.setCurrentUser(
        this.normalizarUsuario(resposta.usuario),
        resposta.token,
        resposta.expiracao,
        credentials.rememberMe === true
      );

      return { success: true };

    } catch (erro) {

      return {
        success: false,
        error: this.tratarErro(erro)
      };
    }
  }

  // =====================================
  // CADASTRO - MYSQL
  // =====================================

  async register(
    data: RegisterCredentials
  ): Promise<ResultadoAuth> {

    try {
      const resposta = await firstValueFrom(
        this.http.post<AuthResponse>(
          `${this.API_URL}/Auth/cadastro`,
          {
            nome: data.nome,
            email: data.email,
            password: data.password,
            role: data.role,
            telefone: data.telefone || null,
            lgpd: data.lgpd === true,
            codigoConvite:
              data.codigoConvite?.trim() || null
          }
        )
      );

      if (!resposta.success) {
        return {
          success: false,
          error: resposta.error ||
            'Não foi possível realizar o cadastro.'
        };
      }

      // Realizar login após o cadastro
      const login = await this.login({
        email: data.email,
        password: data.password,
        rememberMe: false
      });

      if (!login.success) {
        return {
          success: false,
          error:
            'Conta criada. Faça login para continuar.'
        };
      }

      return login;

    } catch (erro) {

      return {
        success: false,
        error: this.tratarErro(erro)
      };
    }
  }

  // =====================================
  // SALVAR SESSÃO DO USUÁRIO
  // =====================================

  private setCurrentUser(
    usuario: Usuario,
    token: string,
    expiracao: string,
    persistent: boolean
  ): void {

    this.logout();

    const usuarioNormalizado =
      this.normalizarUsuario(usuario);

    this.sessao = {
      usuario: usuarioNormalizado,
      token,
      expiracao
    };

    const storage = persistent
      ? localStorage
      : sessionStorage;

    storage.setItem(
      this.LOGGED_USER_KEY,
      JSON.stringify(usuarioNormalizado)
    );

    storage.setItem(this.TOKEN_KEY, token);

    storage.setItem(
      this.EXPIRACAO_KEY,
      expiracao
    );

    this.currentUserSubject.next(usuarioNormalizado);
  }

  // =====================================
  // RECUPERAR SESSÃO
  // =====================================

  private loadUserFromStorage(): void {

    if (typeof window === 'undefined') {
      return;
    }

    const storages = [
      localStorage,
      sessionStorage
    ];

    for (const storage of storages) {

      const usuario =
        storage.getItem(this.LOGGED_USER_KEY);

      const token =
        storage.getItem(this.TOKEN_KEY);

      const expiracao =
        storage.getItem(this.EXPIRACAO_KEY);

      if (usuario && token && expiracao) {

        try {
          const data = Date.parse(expiracao);

          if (Number.isFinite(data) &&
              data > Date.now()) {

            const usuarioSalvo =
              this.normalizarUsuario(
                JSON.parse(usuario)
              );

            this.sessao = {
              usuario: usuarioSalvo,
              token,
              expiracao
            };

            this.currentUserSubject.next(
              usuarioSalvo
            );

            return;
          }

        } catch {
          // Sessão inválida
        }
      }

      storage.removeItem(this.LOGGED_USER_KEY);
      storage.removeItem(this.TOKEN_KEY);
      storage.removeItem(this.EXPIRACAO_KEY);
    }
  }

  // =====================================
  // LOGOUT
  // =====================================

  logout(): void {

    if (typeof window !== 'undefined') {

      for (const storage of [
        localStorage,
        sessionStorage
      ]) {
        storage.removeItem(this.LOGGED_USER_KEY);
        storage.removeItem(this.TOKEN_KEY);
        storage.removeItem(this.EXPIRACAO_KEY);
      }
    }

    this.sessao = null;
    this.usuarios = [];

    this.currentUserSubject.next(null);
  }

  // =====================================
  // HEADER COM TOKEN JWT
  // =====================================

  private headersAutorizados(): HttpHeaders {

    const token = this.getToken();

    if (!token) {
      throw new Error(
        'Sua sessão expirou. Faça login novamente.'
      );
    }

    return new HttpHeaders({
      Authorization: `Bearer ${token}`
    });
  }

  // =====================================
  // LISTAR USUÁRIOS - MEDIADOR
  // =====================================

  async carregarUsuarios(): Promise<Usuario[]> {

    const resposta = await firstValueFrom(
      this.http.get<unknown[]>(
        `${this.API_URL}/Usuarios`,
        {
          headers: this.headersAutorizados()
        }
      )
    );

    this.usuarios = (resposta || []).map(
      usuario => this.normalizarUsuario(usuario)
    );

    return this.usuarios;
  }

  // Mantido para compatibilidade com
  // os componentes existentes
  getAllUsers(): Usuario[] {
    return [...this.usuarios];
  }

  // =====================================
  // ATUALIZAR PRÓPRIO PERFIL
  // =====================================

  async obterMeuPerfil(): Promise<Usuario | null> {
    try {
      const usuario = await firstValueFrom(
        this.http.get<unknown>(
          `${this.API_URL}/Usuarios/me`,
          {
            headers: this.headersAutorizados()
          }
        )
      );

      const normalizado =
        this.normalizarUsuario(usuario);

      this.atualizarUsuarioNaSessao(normalizado);

      return normalizado;

    } catch {
      return this.currentUser;
    }
  }

  async atualizarMeuPerfil(dados: {
    nome: string;
    email: string;
    telefone?: string | null;
  }): Promise<ResultadoAuth> {

    try {
      const usuario = await firstValueFrom(
        this.http.put<unknown>(
          `${this.API_URL}/Usuarios/me`,
          {
            nome: dados.nome,
            email: dados.email,
            telefone: dados.telefone || null
          },
          {
            headers: this.headersAutorizados()
          }
        )
      );

      this.atualizarUsuarioNaSessao(
        this.normalizarUsuario(usuario)
      );

      return { success: true };

    } catch (erro) {

      return {
        success: false,
        error: this.tratarErro(erro)
      };
    }
  }

  // =====================================
  // DESATIVAR USUÁRIO - MEDIADOR
  // =====================================

  async excluirUsuario(
    id: number
  ): Promise<ResultadoAuth> {

    try {
      if (!Number.isInteger(id) || id <= 0) {
        return {
          success: false,
          error: 'Não foi possível identificar o usuário.'
        };
      }

      await firstValueFrom(
        this.http.delete(
          `${this.API_URL}/Usuarios/${id}`,
          {
            headers: this.headersAutorizados()
          }
        )
      );

      this.usuarios = this.usuarios.map(u =>
        u.id === id
          ? { ...u, ativo: false }
          : u
      );

      return { success: true };

    } catch (erro) {

      return {
        success: false,
        error: this.tratarErro(erro)
      };
    }
  }

  // =====================================
  // NORMALIZAR USUÁRIO DA API
  // =====================================

  private atualizarUsuarioNaSessao(
    usuario: Usuario
  ): void {

    if (this.sessao) {
      this.sessao = {
        ...this.sessao,
        usuario
      };
    }

    if (typeof window !== 'undefined') {
      for (const storage of [
        localStorage,
        sessionStorage
      ]) {
        if (storage.getItem(this.TOKEN_KEY)) {
          storage.setItem(
            this.LOGGED_USER_KEY,
            JSON.stringify(usuario)
          );
        }
      }
    }

    this.currentUserSubject.next(usuario);
  }

  private normalizarRole(
    valor: unknown
  ): Usuario['role'] {

    const role = String(valor ?? '')
      .trim()
      .toLowerCase();

    if (
      role === 'mediador' ||
      role === 'doador' ||
      role === 'adotante' ||
      role === 'voluntario' ||
      role === 'comum'
    ) {
      return role;
    }

    return 'adotante';
  }

  normalizarUsuario(
    dados: unknown
  ): Usuario {

    const raw = (dados ?? {}) as Record<string, unknown>;

    const idBruto = raw['id'] ?? raw['Id'];
    const id = Number(idBruto);

    const ativoBruto = raw['ativo'] ?? raw['Ativo'];
    const ativo = typeof ativoBruto === 'boolean'
      ? ativoBruto
      : ativoBruto == null
        ? true
        : Boolean(ativoBruto);

    return {
      id: Number.isFinite(id) && id > 0
        ? id
        : undefined,
      email: String(
        raw['email'] ?? raw['Email'] ?? ''
      ).trim(),
      nome: String(
        raw['nome'] ?? raw['Nome'] ?? ''
      ).trim(),
      role: this.normalizarRole(
        raw['role'] ?? raw['perfil'] ?? raw['Perfil']
      ),
      createdAt: String(
        raw['createdAt'] ??
        raw['dataCadastro'] ??
        raw['DataCadastro'] ??
        ''
      ),
      telefone: (raw['telefone'] ??
        raw['Telefone'] ??
        null) as string | null,
      foto: (raw['foto'] ??
        raw['fotoUrl'] ??
        raw['FotoUrl'] ??
        null) as string | null,
      ativo
    };
  }

  // =====================================
  // TRATAMENTO DE ERROS
  // =====================================

  private tratarErro(erro: unknown): string {

    if (erro instanceof HttpErrorResponse) {

      if (erro.status === 0) {
        return 'Não foi possível conectar à PetsAPI.';
      }

      if (erro.error?.error) {
        return erro.error.error;
      }

      if (erro.error?.mensagem) {
        return erro.error.mensagem;
      }

      if (erro.error?.errors) {

        const mensagens = Object.values(
          erro.error.errors
        ).flat().map(String);

        return mensagens.join(' ');
      }

      if (erro.status === 401) {
        return 'Credenciais inválidas ou sessão expirada.';
      }

      if (erro.status === 403) {
        return 'Você não possui permissão.';
      }
    }

    if (erro instanceof Error) {
      return erro.message;
    }

    return 'Ocorreu um erro. Tente novamente.';
  }
}
