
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
}
