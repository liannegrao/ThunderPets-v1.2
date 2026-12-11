import {
  Component,
  OnInit,
  Input,
  DestroyRef,
  inject
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import {
  AnimaisApiService,
  AnimalAPI
} from '../../services/animais-api.service';
import {
  classificarPeso,
  estimarEnergia,
  normalizarEnergiaFiltro,
  normalizarPorteFiltro,
  rotuloEnergia,
  traduzirTemperamento
} from '../../services/matching.helpers';

@Component({
  selector: 'app-catalogo-animais',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './catalogo-animais.component.html',
  styleUrl: './catalogo-animais.component.css'
})
export class CatalogoAnimaisComponent implements OnInit {

  private animaisApi = inject(AnimaisApiService);
  private destroyRef = inject(DestroyRef);

  @Input() integrado = false;
  @Input() especie = '';
  @Input() porte = '';
  @Input() energia = '';

  cachorros: AnimalAPI[] = [];
  gatos: AnimalAPI[] = [];

  filtro: 'todos' | 'cachorro' | 'gato' = 'todos';

  carregando = false;
  erro = '';
  animalSelecionado: AnimalAPI | null = null;

  ngOnInit(): void {
    this.carregarAnimais();
  }

  carregarAnimais(): void {
    if (this.carregando) return;

    this.carregando = true;
    this.erro = '';

    this.animaisApi.getTodosAnimais(15)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: resultado => {
          this.cachorros = resultado.cachorros;
          this.gatos = resultado.gatos;
          this.carregando = false;
        },
        error: erro => {
          console.error('Erro no catalogo:', erro);
          this.erro = 'Não foi possível carregar os animais.';
          this.carregando = false;
        }
      });
  }

  get animais(): AnimalAPI[] {
    return [...this.cachorros, ...this.gatos];
  }

  get animaisFiltrados(): AnimalAPI[] {
    const filtroAtual = this.integrado
      ? this.especie
      : this.filtro;

    let lista = this.animais;

    if (filtroAtual === 'cachorro') {
      lista = this.cachorros;
    } else if (filtroAtual === 'gato') {
      lista = this.gatos;
    } else if (filtroAtual === 'outros') {
      lista = [];
    }

    const porte = normalizarPorteFiltro(this.porte);
    const energia = normalizarEnergiaFiltro(this.energia);

    return lista.filter(animal => {
      if (porte) {
        const classe = classificarPeso(animal.peso);
        if (classe !== porte) {
          return false;
        }
      }

      if (energia) {
        const estimada = estimarEnergia(animal.temperamento);
        if (estimada !== energia) {
          return false;
        }
      }

      return true;
    });
  }

  energiaEstimada(animal: AnimalAPI): string {
    const nivel = estimarEnergia(animal.temperamento);
    return nivel ? rotuloEnergia(nivel) : '';
  }

  selecionarFiltro(
    filtro: 'todos' | 'cachorro' | 'gato'
  ): void {
    this.filtro = filtro;
  }

  temperamento(animal: AnimalAPI): string {
    return traduzirTemperamento(animal.temperamento);
  }

  fonte(animal: AnimalAPI): string {
    return animal.tipo?.toLowerCase().includes('gato')
      ? 'The Cat API'
      : 'The Dog API';
  }

  abrirDetalhes(animal: AnimalAPI): void {
    this.animalSelecionado = animal;
  }

  fecharDetalhes(): void {
    this.animalSelecionado = null;
  }

  corrigirImagem(event: Event): void {
    const img = event.target as HTMLImageElement;

    if (!img.dataset['fallback']) {
      img.dataset['fallback'] = 'true';
      img.src = '/img/THUNDERPETS (4) (1).png';
    }
  }
}
