
import { auth } from './authService';

const API_URL = 'http://192.168.1.50:3000';

const obterToken = async () => {
  const usuario = auth.currentUser;

  if (!usuario) {
    throw new Error('Utilizador não autenticado.');
  }

  return await usuario.getIdToken();
};

export async function listarColecoesUsuario() {
  const token = await obterToken();

  const resposta = await fetch(`${API_URL}/colecoes`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!resposta.ok) {
    throw new Error('Erro ao carregar coleções.');
  }

  return await resposta.json();
}

export async function criarColecaoUsuario(
  nome: string,
  icone?: string,
) {
  const token = await obterToken();

  const resposta = await fetch(`${API_URL}/colecoes`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ nome, icone }),
  });

  if (!resposta.ok) {
    throw new Error('Erro ao criar coleção.');
  }

  return await resposta.json();
}

export async function atualizarColecaoUsuario(
  colecaoId: string,
  nome: string,
  icone?: string,
) {
  const token = await obterToken();

  const resposta = await fetch(`${API_URL}/colecoes/${colecaoId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ nome, icone }),
  });

  if (!resposta.ok) {
    const erro = await resposta.json().catch(() => null);

    throw new Error(
      erro?.error || 'Erro ao atualizar coleção.',
    );
  }

  return await resposta.json();
}

export async function excluirColecaoUsuario(colecaoId: string) {
  const token = await obterToken();

  const resposta = await fetch(`${API_URL}/colecoes/${colecaoId}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!resposta.ok) {
    const erro = await resposta.json().catch(() => null);

    throw new Error(
      erro?.error || 'Erro ao excluir coleção.',
    );
  }

  return await resposta.json();
}

export async function adicionarReceitaNaColecao(
  colecaoId: string,
  receitaId: string,
) {
  const token = await obterToken();

  const resposta = await fetch(
    `${API_URL}/colecoes/${colecaoId}/receitas`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ receitaId }),
    },
  );

  if (!resposta.ok) {
    throw new Error('Erro ao adicionar receita à coleção.');
  }

  return await resposta.json();
}

export async function removerReceitaDaColecao(
  colecaoId: string,
  receitaId: string,
) {
  const token = await obterToken();

  const resposta = await fetch(
    `${API_URL}/colecoes/${colecaoId}/receitas/${receitaId}`,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  );

  if (!resposta.ok) {
    throw new Error('Erro ao remover receita da coleção.');
  }

  return await resposta.json();
}
