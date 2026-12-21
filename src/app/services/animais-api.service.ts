
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, forkJoin } from 'rxjs';
import { environment } from '../../environments/environment';

// =====================================
// INTERFACE DOS ANIMAIS
// =====================================

export interface AnimalAPI {
  idExterno: string;
  tipo: string;
  raca: string;
  imagem: string;
  origem: string;
  temperamento: string;
  expectativaVida: string;
  peso: string;
}

@Injectable({
  providedIn: 'root'
})
export class AnimaisApiService {

  private readonly apiUrl =
    `${environment.apiUrl}/Animais`;

  constructor(private http: HttpClient) {}

  // =====================================
  // LISTAR CACHORROS
  // =====================================

  getCachorros(
    quantidade: number = 15
  ): Observable<AnimalAPI[]> {

    return this.http.get<AnimalAPI[]>(
      `${this.apiUrl}/cachorros`,
      { params: { quantidade } }
    );
  }

  // =====================================
  // LISTAR GATOS
  // =====================================

  getGatos(
    quantidade: number = 15
  ): Observable<AnimalAPI[]> {

    return this.http.get<AnimalAPI[]>(
      `${this.apiUrl}/gatos`,
      { params: { quantidade } }
    );
  }

  // =====================================
  // LISTAR TODOS OS ANIMAIS
  // =====================================

  getTodosAnimais(quantidade: number = 15) {

    return forkJoin({
      cachorros: this.getCachorros(quantidade),
      gatos: this.getGatos(quantidade)
    });
  }

  // =====================================
  // LISTAR NOMES DE RAÇAS
  // =====================================

  getRacas(especie: string): Observable<string[]> {

    return this.http.get<string[]>(
      `${this.apiUrl}/racas`,
      { params: { especie } }
    );
  }

  racasDeContingencia(especie: string): string[] {

    const gato =
      String(especie || '').toLowerCase() === 'gato';

    const origem = gato
      ? this.contingenciaGatos
      : this.contingenciaCachorros;

    return [...origem].sort((a, b) =>
      a.localeCompare(b, 'pt-BR', { sensitivity: 'base' })
    );
  }

  private readonly contingenciaCachorros = [
    'Australian Shepherd',
    'Beagle',
    'Border Collie',
    'Boxer',
    'Bulldog',
    'Chihuahua',
    'Cocker Spaniel',
    'Dachshund',
    'Doberman Pinscher',
    'French Bulldog',
    'German Shepherd',
    'Golden Retriever',
    'Labrador Retriever',
    'Maltese',
    'Poodle',
    'Pug',
    'Rottweiler',
    'Shih Tzu',
    'Siberian Husky',
    'Yorkshire Terrier'
  ];

  private readonly contingenciaGatos = [
    'Abyssinian',
    'American Shorthair',
    'Bengal',
    'Birman',
    'British Shorthair',
    'Exotic Shorthair',
    'Maine Coon',
    'Norwegian Forest Cat',
    'Oriental Shorthair',
    'Persian',
    'Ragdoll',
    'Russian Blue',
    'Savannah',
    'Scottish Fold',
    'Siamese',
    'Sphynx'
  ];
}
