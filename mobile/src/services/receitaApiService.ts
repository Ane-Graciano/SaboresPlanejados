
import { Receita, Ingrediente } from '../model/receita';
import {
  listarReceitasComunidade,
  listarReceitasUsuario,
} from './receitaUsuarioService';

const API_URL = 'http://192.168.1.50:3000';

export interface FiltrosReceita {
  busca?: string;
  ingrediente?: string;
  chef?: string;
  tipoPrato?: string;
  culinaria?: string;
  tempoMax?: number;
}

export type OrdenarPor = 'tempo' | 'popularidade' | 'data';
export type Ordem = 'asc' | 'desc';

export interface OrdenacaoReceita {
  ordenarPor?: OrdenarPor;
  ordem?: Ordem;
}

type ReceitaUsuarioAPI = {
  id: string;
  titulo: string;
  descricao?: string | null;
  tempo: number;
  porcoes: number;
  dificuldade?: string | null;
  categoria?: string | null;
  chef?: string | null;
  tipoPrato?: string | null;
  culinaria?: string | null;
  imagem?: string | null;
  imagens?: string[];
  ingredientes?: Array<{
    name?: string;
    qty?: string | number;
    unit?: string;
    nome?: string;
    qtd?: string | number;
    unidade?: string;
  }>;
  passos?: Array<string | { id?: number; text?: string; texto?: string }>;
  dicas?: string | string[] | null;
  historia?: string | null;
  calorias?: string | null;
  proteinas?: string | null;
  carboidratos?: string | null;
  gorduras?: string | null;
  fibra?: string | null;
  sodio?: string | null;
  isPublic?: boolean;
  createdAt?: string;
};

const converterIngrediente = (
  ingrediente: NonNullable<ReceitaUsuarioAPI['ingredientes']>[number],
): Ingrediente => ({
  nome: ingrediente.nome || ingrediente.name || '',
  qtd: ingrediente.qtd ?? ingrediente.qty ?? '',
  unidade: ingrediente.unidade || ingrediente.unit || '',
});

export const converterReceitaUsuario = (
  receita: ReceitaUsuarioAPI,
): Receita => {
  const passos = (receita.passos || [])
    .map((passo) => {
      if (typeof passo === 'string') {
        return passo;
      }

      return passo.text || passo.texto || '';
    })
    .filter(Boolean);

  const dicas = Array.isArray(receita.dicas)
    ? receita.dicas
    : receita.dicas
      ? [receita.dicas]
      : [];

  return {
    id: String(receita.id),
    titulo: receita.titulo || 'Receita sem título',
    descricao: receita.descricao || '',
    tempo: `${receita.tempo || 0} min`,
    porcoes: receita.porcoes || 2,
    dificuldade: receita.dificuldade || 'Não informada',
    categoriaId: receita.categoria || '',
    chef: receita.chef || 'Comunidade',
    tipoPrato: receita.tipoPrato || '',
    culinaria: receita.culinaria || '',
    imagem: receita.imagem || '',
    imagens: receita.imagens || [],
    ingredientes: (receita.ingredientes || []).map(converterIngrediente),
    passos,
    dicas,
    historia: receita.historia || undefined,
    isSaudavel: false,
    avaliacao: undefined,
    avaliacoesCount: undefined,
    ...(receita.calorias != null && { calorias: receita.calorias }),
    ...(receita.proteinas != null && { proteinas: receita.proteinas }),
    ...(receita.carboidratos != null && { carboidratos: receita.carboidratos }),
    ...(receita.gorduras != null && { gorduras: receita.gorduras }),
    ...(receita.fibra != null && { fibra: receita.fibra }),
    ...(receita.sodio != null && { sodio: receita.sodio }),
  } as Receita;
};

export const buscarTodasReceitas = async (): Promise<Receita[]> => {
  const resposta = await fetch(`${API_URL}/receitas`);

  if (!resposta.ok) {
    throw new Error('Não foi possível carregar as receitas do catálogo.');
  }

  const receitasCatalogo: Receita[] = await resposta.json();

  let receitasComunidade: Receita[] = [];

  try {
    const respostaComunidade = await listarReceitasComunidade();

    receitasComunidade = (respostaComunidade as ReceitaUsuarioAPI[])
      .filter((receita) => receita.isPublic === true)
      .map(converterReceitaUsuario);
  } catch (error) {
    console.log('Erro ao carregar receitas da comunidade:', error);
  }

  const idsCatalogo = new Set(
    receitasCatalogo.map((receita) => String(receita.id)),
  );

  const comunidadeSemDuplicatas = receitasComunidade.filter(
    (receita) => !idsCatalogo.has(String(receita.id)),
  );

  return [...comunidadeSemDuplicatas, ...receitasCatalogo];
};


export const buscarReceitaPorId = async (
  id: string,
): Promise<Receita | null> => {
  // 1. Primeiro procura no catálogo geral.
  const resposta = await fetch(
    `${API_URL}/receitas/${encodeURIComponent(id)}`,
  );

  if (resposta.ok) {
    return resposta.json();
  }

  if (resposta.status !== 404) {
    throw new Error('Não foi possível carregar a receita.');
  }

  // 2. Se não encontrar, procura nas receitas públicas da comunidade.
  try {
    const receitasComunidade =
      (await listarReceitasComunidade()) as ReceitaUsuarioAPI[];

    const receitaComunidade = receitasComunidade.find(
      (receita) => String(receita.id) === String(id),
    );

    if (receitaComunidade) {
      return converterReceitaUsuario(receitaComunidade);
    }
  } catch (error) {
    console.log(
      'Erro ao procurar receita na comunidade:',
      error,
    );
  }

  // 3. Por último, procura nas receitas do próprio usuário.
  try {
    const receitasUsuario =
      (await listarReceitasUsuario()) as ReceitaUsuarioAPI[];

    const receitaUsuario = receitasUsuario.find(
      (receita) => String(receita.id) === String(id),
    );

    if (receitaUsuario) {
      return converterReceitaUsuario(receitaUsuario);
    }
  } catch (error) {
    console.log(
      'Erro ao procurar receita do usuário:',
      error,
    );
  }

  return null;
};


export const buscarReceitasEmDestaque = async (): Promise<Receita[]> => {
  const resposta = await fetch(`${API_URL}/receitas/destaque`);

  if (!resposta.ok) {
    throw new Error('Não foi possível carregar as receitas em destaque.');
  }

  return resposta.json();
};

export const buscarReceitasSazonais = async (): Promise<{
  estacao: string;
  receitas: Receita[];
}> => {
  const resposta = await fetch(`${API_URL}/receitas/sazonais`);

  if (!resposta.ok) {
    throw new Error('Não foi possível carregar as receitas sazonais.');
  }

  return resposta.json();
};

export const buscarReceitasPorTema = async (): Promise<{
  tema: string | null;
  receitas: Receita[];
}> => {
  const resposta = await fetch(`${API_URL}/receitas/temas`);

  if (!resposta.ok) {
    throw new Error('Não foi possível carregar as receitas por tema.');
  }

  return resposta.json();
};

export const buscarReceitas = async (
  filtros: FiltrosReceita = {},
  ordenacao: OrdenacaoReceita = {},
): Promise<Receita[]> => {
  const params = new URLSearchParams();

  if (filtros.busca) params.append('busca', filtros.busca);
  if (filtros.ingrediente) params.append('ingrediente', filtros.ingrediente);
  if (filtros.chef) params.append('chef', filtros.chef);
  if (filtros.tipoPrato) params.append('tipoPrato', filtros.tipoPrato);
  if (filtros.culinaria) params.append('culinaria', filtros.culinaria);

  if (filtros.tempoMax !== undefined) {
    params.append('tempoMax', String(filtros.tempoMax));
  }

  if (ordenacao.ordenarPor) {
    params.append('ordenarPor', ordenacao.ordenarPor);
  }

  if (ordenacao.ordem) {
    params.append('ordem', ordenacao.ordem);
  }

  const resposta = await fetch(`${API_URL}/receitas?${params.toString()}`);

  if (!resposta.ok) {
    throw new Error('Não foi possível buscar as receitas.');
  }

  const receitasCatalogo: Receita[] = await resposta.json();

  let receitasComunidade: Receita[] = [];

  try {
    const dados = await listarReceitasComunidade();

    receitasComunidade = (dados as ReceitaUsuarioAPI[])
      .filter((receita) => receita.isPublic === true)
      .map(converterReceitaUsuario);
  } catch (error) {
    console.log('Erro ao buscar receitas da comunidade:', error);
  }

  const busca = filtros.busca?.toLowerCase().trim();

  const comunidadeFiltrada = receitasComunidade.filter((receita) => {
    if (busca && !receita.titulo.toLowerCase().includes(busca)) {
      return false;
    }

    if (
      filtros.ingrediente &&
      !receita.ingredientes.some((ingrediente) =>
        ingrediente.nome.toLowerCase().includes(filtros.ingrediente!.toLowerCase()),
      )
    ) {
      return false;
    }

    if (
      filtros.chef &&
      !receita.chef.toLowerCase().includes(filtros.chef.toLowerCase())
    ) {
      return false;
    }

    if (
      filtros.tipoPrato &&
      receita.tipoPrato !== filtros.tipoPrato
    ) {
      return false;
    }

    if (
      filtros.culinaria &&
      receita.culinaria !== filtros.culinaria
    ) {
      return false;
    }

    if (filtros.tempoMax !== undefined) {
      const tempo = Number.parseInt(receita.tempo, 10);

      if (!tempo || tempo > filtros.tempoMax) {
        return false;
      }
    }

    return true;
  });

  const resultado = [...comunidadeFiltrada, ...receitasCatalogo];

  if (ordenacao.ordenarPor === 'tempo') {
    resultado.sort((a, b) => {
      const diferenca =
        Number.parseInt(a.tempo, 10) - Number.parseInt(b.tempo, 10);

      return ordenacao.ordem === 'desc' ? -diferenca : diferenca;
    });
  }

  return resultado;
};
