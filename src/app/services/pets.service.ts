
import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../environments/environment';

import {
  BehaviorSubject,
  Observable,
  map,
  tap
} from 'rxjs';

// =====================================
// TIPOS DE ENERGIA
// =====================================

export type EnergiaPet =
  | 'calmo-caseiro'
  | 'moderado'
  | 'ativo-aventurado'
  | 'nao-informado';

export type EnergiaFiltro =
  | EnergiaPet
  | 'baixo'
  | 'medio'
  | 'alto';

// =====================================
// INTERFACE DO PET
// =====================================

export interface Pet {
  id: number;

  nome: string;

  especie: 'cachorro' | 'gato';

  raca: string;

  idade: number | null;

  porte: 'pequeno' | 'medio' | 'grande';

  genero?: string | null;

  energia: EnergiaPet;

  personalidade: string;

  descricao?: string;

  beneficioEmocional?: string;

  caracteristicas_positivas?: string;

  saude: string;

  cuidados: string;

  historia: string;

  casaIdeal: string;

  vacinado?: boolean | null;

  vermifugado?: boolean | null;

  castrado?: boolean | null;

  necessidadesEspeciais?: string | null;

  foto: string;

  foto_url?: string;

  localizacao?: string;

  codigoCatalogo?: string | null;

  status?: string;

  adotado: boolean;

  dataCadastro?: string;

  doadorId?: number;

  nomeDoador?: string;
}

// =====================================
// DTO RECEBIDO DO BACKEND C#
// =====================================

interface PetApi extends Omit<
  Pet,
  'foto' | 'foto_url' | 'energia'
> {
  foto?: string | null;

  foto_url?: string | null;

  fotoUrl?: string | null;

  FotoUrl?: string | null;

  energia: string;
}

// =====================================
// RESPOSTA DO UPLOAD
// =====================================

export interface RespostaUpload {
  success: boolean;

  mensagem: string;

  url: string;

  foto_url: string;
}

// =====================================
// PETS SERVICE
// =====================================

@Injectable({
  providedIn: 'root'
})
export class PetsService {

  private readonly apiUrl =
    `${environment.apiUrl}/Pets`;

  private petsData =
    new BehaviorSubject<Pet[]>([]);

  public pets$ =
    this.petsData.asObservable();

  private erroPetsSubject =
    new BehaviorSubject<string | null>(null);

  public erroPets$ =
    this.erroPetsSubject.asObservable();

  constructor(private http: HttpClient) {
    this.loadAllPets();
  }

  // =====================================
  // CONVERTER ENERGIA PARA O ANGULAR
  // =====================================

  private converterEnergia(
    energia: string
  ): EnergiaPet {

    switch (energia?.trim().toLowerCase()) {

      case 'baixo':
      case 'baixa':
      case 'calmo':
      case 'calmo-caseiro':
        return 'calmo-caseiro';

      case 'medio':
      case 'médio':
      case 'moderado':
        return 'moderado';

      case 'alto':
      case 'alta':
      case 'ativo':
      case 'hiperativo':
      case 'ativo-aventurado':
        return 'ativo-aventurado';

      default:
        return 'nao-informado';

    }

  }

  // =====================================
  // CONVERTER ENERGIA PARA O C#
  // =====================================

  private energiaParaApi(
    energia: string
  ): 'baixo' | 'medio' | 'alto' | null {

    switch (this.converterEnergia(energia)) {

      case 'calmo-caseiro':
        return 'baixo';

      case 'moderado':
        return 'medio';

      case 'ativo-aventurado':
        return 'alto';

      default:
        return null;

    }

  }

  // =====================================
  // NORMALIZAR PET RECEBIDO DA API
  // =====================================

  private converterPet(dados: PetApi): Pet {

    return {

      ...dados,

      idade: dados.idade ?? null,

      genero: dados.genero ?? null,

      energia: this.converterEnergia(
        dados.energia
      ),

      foto:
        dados.foto_url ||
        dados.fotoUrl ||
        dados.FotoUrl ||
        dados.foto ||
        '',

      foto_url:
        dados.foto_url ||
        dados.fotoUrl ||
        dados.FotoUrl ||
        undefined

    };

  }

  // =====================================
  // CONVERTER LISTA DE PETS
  // =====================================

  private converterLista(dados: PetApi[]): Pet[] {

    return dados.map(
      pet => this.converterPet(pet)
    );

  }

  // =====================================
  // PREPARAR DADOS PARA O BACKEND
  // =====================================

  private prepararPayload(
    petData: object
  ): object {

    if (
      'energia' in petData &&
      typeof petData.energia === 'string'
    ) {

      const energia = this.energiaParaApi(
        petData.energia
      );

      if (!energia) {
        return petData;
      }

      return {

        ...petData,

        energia

      };

    }

    return petData;

  }

  // =====================================
  // CONSULTAR ANIMAIS DISPONÍVEIS
  // GET /api/Pets/disponiveis
  // =====================================

  getPetsDisponiveis(): Observable<Pet[]> {

    return this.http
      .get<PetApi[]>(`${this.apiUrl}/disponiveis`)
      .pipe(
        map(dados => this.converterLista(dados))
      );

  }

  // =====================================
  // CARREGAR ANIMAIS DISPONÍVEIS
  // =====================================

  loadAllPets(): void {

    this.getPetsDisponiveis().subscribe({

      next: pets => {

        this.petsData.next(pets);

        this.erroPetsSubject.next(null);

        console.log(
          'Animais disponíveis:',
          pets.length
        );

      },

      error: error => {

        console.error(
          'Erro ao carregar animais:',
          error
        );

        this.petsData.next([]);

        this.erroPetsSubject.next(
          'Não foi possível carregar os animais.'
        );

      }

    });

  }

  // =====================================
  // ATUALIZAR OS DADOS DA API
  // =====================================

  emitChange(): void {

    this.loadAllPets();

  }

  // =====================================
  // TODOS OS ANIMAIS - MEDIADOR
  // GET /api/Pets/todos
  // =====================================

  loadAllPetsTodos(): Observable<Pet[]> {

    return this.http
      .get<PetApi[]>(`${this.apiUrl}/todos`)
      .pipe(
        map(dados => this.converterLista(dados))
      );

  }

  // =====================================
  // MEUS ANIMAIS - DOADOR
  // GET /api/Pets/meus
  // =====================================

  loadMeusPets(): Observable<Pet[]> {

    return this.http
      .get<PetApi[]>(`${this.apiUrl}/meus`)
      .pipe(
        map(dados => this.converterLista(dados))
      );

  }

  // =====================================
  // CONSULTAR ANIMAL PELO ID
  // GET /api/Pets/{id}
  // =====================================

  getPetById(id: number): Observable<Pet> {

    return this.http
      .get<PetApi>(`${this.apiUrl}/${id}`)
      .pipe(
        map(dados => this.converterPet(dados))
      );

  }

  // =====================================
  // CADASTRAR ANIMAL - DOADOR
  // POST /api/Pets
  // =====================================

  createPet(petData: object): Observable<any> {

    const payload =
      this.prepararPayload(petData);

    return this.http
      .post(this.apiUrl, payload)
      .pipe(

        tap(() => {

          this.loadAllPets();

        })

      );

  }

  // =====================================
  // ATUALIZAR ANIMAL - DOADOR
  // PUT /api/Pets/{id}
  // =====================================

  updatePet(
    id: number,
    petData: object
  ): Observable<any> {

    const payload =
      this.prepararPayload(petData);

    return this.http
      .put(`${this.apiUrl}/${id}`, payload)
      .pipe(

        tap(() => {

          this.loadAllPets();

        })

      );

  }

  // =====================================
  // AVALIAR ANIMAL - MEDIADOR
  // PATCH /api/Pets/{id}/avaliar
  // =====================================

  avaliarPet(
    id: number,
    status: 'aprovado' | 'rejeitado'
  ): Observable<any> {

    return this.http
      .patch(

        `${this.apiUrl}/${id}/avaliar`,

        { status }

      )
      .pipe(

        tap(() => {

          this.loadAllPets();

        })

      );

  }

  // =====================================
  // EXCLUIR ANIMAL
  // DELETE /api/Pets/{id}
  // =====================================

  deletePet(id: number): Observable<any> {

    return this.http
      .delete(`${this.apiUrl}/${id}`)
      .pipe(

        tap(() => {

          this.loadAllPets();

        })

      );

  }

  // =====================================
  // CONSULTAR POR ESPÉCIE
  // GET /api/Pets/especie/{especie}
  // =====================================

  getPetsPorEspecie(
    especie: 'cachorro' | 'gato'
  ): Observable<Pet[]> {

    return this.http
      .get<PetApi[]>(
        `${this.apiUrl}/especie/${especie}`
      )
      .pipe(
        map(dados => this.converterLista(dados))
      );

  }

  // =====================================
  // UPLOAD DE FOTO
  // POST /api/Pets/upload
  // =====================================

  uploadFoto(file: File): Observable<RespostaUpload> {

    const formData = new FormData();

    formData.append(
      'foto',
      file,
      file.name
    );

    return this.http.post<RespostaUpload>(

      `${this.apiUrl}/upload`,

      formData

    );

  }

  // =====================================
  // MATCHING DE ANIMAIS
  // GET /api/Pets/matching
  // =====================================

  getMatching(
    energia?: EnergiaFiltro
  ): Observable<Pet[]> {

    let params = new HttpParams();

    if (energia) {

      const nivel = this.energiaParaApi(energia);

      if (nivel) {
        params = params.set('energia', nivel);
      }

    }

    return this.http
      .get<PetApi[]>(

        `${this.apiUrl}/matching`,

        { params }

      )
      .pipe(
        map(dados => this.converterLista(dados))
      );

  }

  // =====================================
  // CONSULTAR CACHORROS
  // =====================================

  getDogs(): Pet[] {

    return this.petsData.value.filter(

      pet =>
        pet.especie === 'cachorro' &&
        !pet.adotado

    );

  }

  // =====================================
  // CONSULTAR GATOS
  // =====================================

  getCats(): Pet[] {

    return this.petsData.value.filter(

      pet =>
        pet.especie === 'gato' &&
        !pet.adotado

    );

  }

}
