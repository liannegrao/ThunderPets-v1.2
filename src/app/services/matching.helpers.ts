import { Pet } from './pets.service';
import { AnimalAPI } from './animais-api.service';

export type OrigemMatching = 'cadastro' | 'ilustrativo';

export interface ItemMatching {
  origem: OrigemMatching;
  chave: string;
  id: number | null;
  nome: string;
  raca: string;
  especie: string;
  foto: string;
  descricao: string;
  disponivel: boolean;
  origemRaca?: string;
  expectativaVida?: string;
  peso?: string;
  fonte?: string;
  pet?: Pet;
}

export function petDisponivelParaAdocao(
  pet: Pet | null | undefined
): boolean {
  if (!pet || !Number.isInteger(pet.id) || pet.id <= 0) {
    return false;
  }

  if (pet.adotado) {
    return false;
  }

  const status = (pet.status || '').trim().toLowerCase();
  return status === 'aprovado' || status === 'disponivel';
}

const FRASES_TEMPERAMENTO: Array<[RegExp, string]> = [
  [/eager to please/gi, 'ansioso para agradar'],
  [/easy[- ]going/gi, 'tranquilo'],
  [/sweet[- ]tempered/gi, 'dócil'],
  [/even[- ]tempered/gi, 'equilibrado'],
  [/work[- ]focused/gi, 'dedicado ao trabalho'],
  [/people[- ]oriented/gi, 'voltado para pessoas'],
  [/good[- ]natured/gi, 'bondoso']
];

const PALAVRAS_TEMPERAMENTO: Record<string, string> = {
  active: 'ativo',
  adaptable: 'adaptável',
  adventurous: 'aventureiro',
  affectionate: 'carinhoso',
  agile: 'ágil',
  alert: 'alerta',
  athletic: 'atlético',
  bold: 'ousado',
  calm: 'calmo',
  cheerful: 'alegre',
  clever: 'esperto',
  companionable: 'companheiro',
  confident: 'confiante',
  courageous: 'corajoso',
  curious: 'curioso',
  demanding: 'exigente',
  dependent: 'apegado',
  devoted: 'dedicado',
  dignified: 'digno',
  docile: 'dócil',
  eager: 'entusiasmado',
  energetic: 'enérgico',
  faithful: 'fiel',
  fearless: 'destemido',
  friendly: 'amigável',
  gentle: 'gentil',
  happy: 'feliz',
  hardy: 'resistente',
  independent: 'independente',
  intelligent: 'inteligente',
  interactive: 'interativo',
  kind: 'bondoso',
  lively: 'vivaz',
  loving: 'amoroso',
  loyal: 'leal',
  mischievous: 'travesso',
  obedient: 'obediente',
  outgoing: 'extrovertido',
  patient: 'paciente',
  playful: 'brincalhão',
  protective: 'protetor',
  quiet: 'quieto',
  reserved: 'reservado',
  sedate: 'calmo',
  sensible: 'sensato',
  social: 'sociável',
  spirited: 'vivaz',
  stubborn: 'teimoso',
  sweet: 'doce',
  tenacious: 'persistente',
  territorial: 'territorial',
  trainable: 'adestrável',
  versatile: 'versátil',
  vocal: 'vocal',
  watchful: 'vigilante',
  willful: 'voluntarioso'
};

export function traduzirTemperamento(
  texto: string | null | undefined
): string {
  const original = (texto || '').trim();
  if (!original) {
    return 'Temperamento não informado';
  }

  let atual = original;
  for (const [padrao, traducao] of FRASES_TEMPERAMENTO) {
    atual = atual.replace(padrao, traducao);
  }

  return atual
    .split(',')
    .map(parte => {
      const limpa = parte.trim();
      if (!limpa) {
        return '';
      }
      const traduzida =
        PALAVRAS_TEMPERAMENTO[limpa.toLowerCase()] || limpa;
      return traduzida.charAt(0).toUpperCase() + traduzida.slice(1);
    })
    .filter(Boolean)
    .join(', ');
}

export function itemFromPet(pet: Pet): ItemMatching {
  return {
    origem: 'cadastro',
    chave: `pet-${pet.id}`,
    id: pet.id,
    nome: pet.nome,
    raca: pet.raca,
    especie: pet.especie,
    foto:
      pet.foto_url ||
      pet.foto ||
      '/img/THUNDERPETS (4) (1).png',
    descricao:
      pet.personalidade ||
      pet.descricao ||
      'Descrição não informada',
    disponivel: petDisponivelParaAdocao(pet),
    pet
  };
}

export function itemFromAnimal(
  animal: AnimalAPI
): ItemMatching {
  const especie = animal.tipo
    ?.toLowerCase()
    .includes('gato')
    ? 'gato'
    : 'cachorro';

  return {
    origem: 'ilustrativo',
    chave: `ext-${animal.idExterno}`,
    id: null,
    nome: animal.raca || 'Raça não informada',
    raca: animal.raca || 'Não informada',
    especie,
    foto:
      animal.imagem ||
      '/img/THUNDERPETS (4) (1).png',
    descricao: traduzirTemperamento(animal.temperamento),
    disponivel: false,
    origemRaca: animal.origem,
    expectativaVida: animal.expectativaVida,
    peso: animal.peso,
    fonte:
      especie === 'gato'
        ? 'The Cat API'
        : 'The Dog API'
  };
}

export function filtrarIlustrativos(
  animais: AnimalAPI[],
  energia: string
): AnimalAPI[] {
  const comTemperamento = animais.filter(
    animal => !!animal.temperamento?.trim()
  );

  const filtrados = comTemperamento.filter(animal =>
    temperamentoCompativel(animal.temperamento, energia)
  );

  const lista =
    filtrados.length >= 3
      ? filtrados
      : comTemperamento.length > 0
        ? comTemperamento
        : animais;

  return lista.slice(0, 12);
}

export type NivelEnergia =
  | 'calmo-caseiro'
  | 'moderado'
  | 'ativo-aventurado';

export type PorteAnimal = 'pequeno' | 'medio' | 'grande';

export function normalizarEnergiaFiltro(
  valor: string | null | undefined
): NivelEnergia | '' {
  switch ((valor || '').trim().toLowerCase()) {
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
      return '';
  }
}

export function normalizarPorteFiltro(
  valor: string | null | undefined
): PorteAnimal | '' {
  switch ((valor || '').trim().toLowerCase()) {
    case 'pequeno':
      return 'pequeno';
    case 'medio':
    case 'médio':
      return 'medio';
    case 'grande':
      return 'grande';
    default:
      return '';
  }
}

export function classificarPeso(
  peso: string | null | undefined
): PorteAnimal | null {
  const texto = (peso || '').trim();

  if (!texto || /n[aã]o informado/i.test(texto)) {
    return null;
  }

  const numeros = [...texto.matchAll(/(\d+(?:[.,]\d+)?)/g)]
    .map(item => Number(item[1].replace(',', '.')))
    .filter(numero => Number.isFinite(numero));

  if (numeros.length === 0) {
    return null;
  }

  const minimo = Math.min(...numeros);
  const maximo = Math.max(...numeros);

  if (maximo <= 10) {
    return 'pequeno';
  }

  if (minimo > 10 && maximo <= 25) {
    return 'medio';
  }

  if (minimo > 25) {
    return 'grande';
  }

  return null;
}

export function estimarEnergia(
  temperamento: string | null | undefined
): NivelEnergia | null {
  const texto = (temperamento || '').toLowerCase();

  if (!texto || /n[aã]o informado/.test(texto)) {
    return null;
  }

  const calmo =
    /calm|gentle|docile|quiet|easy[- ]going|patient|sedate/.test(texto);
  const alto =
    /energetic|active|playful|lively|agile|adventurous|athletic/.test(texto);

  if (calmo && !alto) {
    return 'calmo-caseiro';
  }

  if (alto && !calmo) {
    return 'ativo-aventurado';
  }

  return null;
}

export function rotuloEnergia(nivel: NivelEnergia | ''): string {
  switch (nivel) {
    case 'calmo-caseiro':
      return 'Calmo/Caseiro';
    case 'moderado':
      return 'Moderado/Ativo';
    case 'ativo-aventurado':
      return 'Alta energia';
    default:
      return '';
  }
}

export function rotuloEnergiaPet(
  valor: string | null | undefined
): string {
  const nivel = normalizarEnergiaFiltro(valor);
  return nivel ? rotuloEnergia(nivel) : 'Não informado';
}

function temperamentoCompativel(
  temperamento: string,
  energia: string
): boolean {
  const t = (temperamento || '').toLowerCase();
  const nivel = (energia || '').toLowerCase();

  if (!t) {
    return false;
  }

  const calmo =
    /calm|gentle|docile|quiet|easy.?going|patient|affectionate|loyal/.test(t);
  const alto =
    /energetic|active|playful|lively|agile|curious|outgoing/.test(t);

  if (
    nivel.includes('calmo') ||
    nivel === 'baixo'
  ) {
    return calmo;
  }

  if (
    nivel.includes('ativo') ||
    nivel === 'alto'
  ) {
    return alto;
  }

  return true;
}
