import { auth } from './authService';

const API_URL = 'http://192.168.1.50:3000'; 

const obterToken = async (): Promise<string> => {
  console.log('🔍 [Auth] A verificar o utilizador atual no Firebase...');
  
  return new Promise((resolve, reject) => {
    const usuarioAtual = auth.currentUser;
    
    if (usuarioAtual) {
      console.log('✅ [Auth] Utilizador encontrado instantaneamente:', usuarioAtual.uid);
      usuarioAtual.getIdToken(true)
        .then(token => {
          console.log('✅ [Auth] Token obtido com sucesso!');
          resolve(token);
        })
        .catch(err => {
          console.error('❌ [Auth] Erro ao obter token do utilizador atual:', err);
          reject(new Error('Erro ao obter token de autenticação.'));
        });
      return;
    }

    console.log('⏳ [Auth] Nenhum utilizador imediato. A aguardar listener onAuthStateChanged...');
    const unsubscribe = auth.onAuthStateChanged(async (usuario) => {
      unsubscribe();
      if (!usuario) {
        console.error('❌ [Auth] O listener disparou, mas o utilizador é NULL (não logado).');
        reject(new Error('Usuário não autenticado.'));
      } else {
        console.log('✅ [Auth] Utilizador detetado pelo listener:', usuario.uid);
        try {
          const token = await usuario.getIdToken(true);
          console.log('✅ [Auth] Token obtido com sucesso via listener!');
          resolve(token);
        } catch (e) {
          console.error('❌ [Auth] Erro ao obter token via listener:', e);
          reject(new Error('Erro ao obter token de autenticação.'));
        }
      }
    });
  });
};

export interface ReceitaPayload {
  titulo: string;
  descricao?: string;
  tempo: number;
  porcoes: number;
  dificuldade?: string;
  categoria?: string;
  chef?: string;
  tipoPrato?: string;
  culinaria?: string;
  imagem?: string | null;
  imagens?: string[];
  videoUrl?: string | null;
  calorias?: string;
  proteinas?: string;
  carboidratos?: string;
  gorduras?: string;
  fibra?: string;
  sodio?: string;
  ingredientes: Array<{ name: string; qty: string; unit: string }>;
  passos: Array<{ id: number; text: string }>;
  dicas?: string;
  historia?: string;
  isPublic: boolean;
  colecaoId?: string; // <--- Adicionado para salvar direto numa coleção ao criar
}

export async function criarReceitaUsuario(receita: ReceitaPayload) {
  console.log('🚀 [API] A iniciar criação de receita...', receita.titulo);
  const token = await obterToken();

  console.log('🌐 [API] A enviar pedido POST para:', `${API_URL}/minhas-receitas`);
  const resposta = await fetch(`${API_URL}/minhas-receitas`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(receita),
  });

  const dados = await resposta.json();
  console.log('📥 [API] Resposta recebida do backend:', resposta.status, dados);

  if (!resposta.ok) {
    throw new Error(dados.error || 'Não foi possível salvar a receita.');
  }

  return dados;
}

export async function listarReceitasUsuario() {
  const token = await obterToken();

  const resposta = await fetch(`${API_URL}/minhas-receitas`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const dados = await resposta.json();

  if (!resposta.ok) {
    throw new Error(dados.error || 'Não foi possível carregar as receitas.');
  }

  return dados;
}

// Busca todas as receitas públicas da comunidade (para Home / Buscar)
export async function listarReceitasComunidade() {
  const resposta = await fetch(`${API_URL}/minhas-receitas/comunidade`, {
    method: 'GET',
  });

  const dados = await resposta.json();

  if (!resposta.ok) {
    throw new Error(dados.error || 'Não foi possível carregar as receitas da comunidade.');
  }

  return dados;
}

export async function atualizarReceitaUsuario(id: string, receita: Partial<ReceitaPayload>) {
  const token = await obterToken();

  const resposta = await fetch(`${API_URL}/minhas-receitas/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(receita),
  });

  const dados = await resposta.json();

  if (!resposta.ok) {
    throw new Error(dados.error || 'Não foi possível atualizar a receita.');
  }

  return dados;
}

export async function excluirReceitaUsuario(id: string) {
  const token = await obterToken();

  const resposta = await fetch(`${API_URL}/minhas-receitas/${id}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const dados = await resposta.json();

  if (!resposta.ok) {
    throw new Error(dados.error || 'Não foi possível excluir a receita.');
  }

  return dados;
}