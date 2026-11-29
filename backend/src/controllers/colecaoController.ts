
import { Response } from 'express';
import prisma from '../lib/prisma';

export const listarColecoes = async (req: any, res: Response) => {
  try {
    const firebaseUid = req.uid;

    const colecoes = await prisma.colecao.findMany({
      where: { firebaseUid },
      include: {
        receitas: {
          include: { receita: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return res.json(colecoes);
  } catch (error) {
    console.error('Erro ao listar coleções:', error);
    return res.status(500).json({ error: 'Erro ao listar coleções.' });
  }
};

export const criarColecao = async (req: any, res: Response) => {
  try {
    const firebaseUid = req.uid;
    const { nome, icone } = req.body;

    if (typeof nome !== 'string' || !nome.trim()) {
      return res.status(400).json({
        error: 'O nome da coleção é obrigatório.',
      });
    }

    const novaColecao = await prisma.colecao.create({
      data: {
        firebaseUid,
        nome: nome.trim(),
        icone: icone || '📁',
      },
    });

    return res.status(201).json(novaColecao);
  } catch (error) {
    console.error('Erro ao criar coleção:', error);
    return res.status(500).json({ error: 'Erro ao criar coleção.' });
  }
};

export const atualizarColecao = async (req: any, res: Response) => {
  try {
    const firebaseUid = req.uid;
    const { colecaoId } = req.params;
    const { nome, icone } = req.body;

    if (typeof nome !== 'string' || !nome.trim()) {
      return res.status(400).json({
        error: 'O nome da coleção é obrigatório.',
      });
    }

    const colecao = await prisma.colecao.findFirst({
      where: {
        id: colecaoId,
        firebaseUid,
      },
    });

    if (!colecao) {
      return res.status(404).json({
        error: 'Coleção não encontrada.',
      });
    }

    const colecaoAtualizada = await prisma.colecao.update({
      where: { id: colecaoId },
      data: {
        nome: nome.trim(),
        ...(icone !== undefined ? { icone } : {}),
      },
    });

    return res.json(colecaoAtualizada);
  } catch (error) {
    console.error('Erro ao atualizar coleção:', error);
    return res.status(500).json({
      error: 'Erro ao atualizar coleção.',
    });
  }
};

export const excluirColecao = async (req: any, res: Response) => {
  try {
    const firebaseUid = req.uid;
    const { colecaoId } = req.params;

    const colecao = await prisma.colecao.findFirst({
      where: {
        id: colecaoId,
        firebaseUid,
      },
    });

    if (!colecao) {
      return res.status(404).json({
        error: 'Coleção não encontrada.',
      });
    }

    // A exclusão remove os vínculos da coleção,
    // mas não exclui as receitas cadastradas.
    await prisma.colecao.delete({
      where: { id: colecaoId },
    });

    return res.json({
      message: 'Coleção excluída com sucesso.',
    });
  } catch (error) {
    console.error('Erro ao excluir coleção:', error);
    return res.status(500).json({
      error: 'Erro ao excluir coleção.',
    });
  }
};

export const adicionarReceitaColecao = async (req: any, res: Response) => {
  try {
    const firebaseUid = req.uid;
    const { colecaoId } = req.params;
    const { receitaId } = req.body;

    const colecao = await prisma.colecao.findUnique({
      where: { id: colecaoId },
    });

    if (!colecao || colecao.firebaseUid !== firebaseUid) {
      return res.status(403).json({
        error: 'Coleção não encontrada ou sem permissão.',
      });
    }

    const vinculo = await prisma.receitaColecao.create({
      data: { colecaoId, receitaId },
    });

    return res.status(201).json(vinculo);
  } catch (error) {
    console.error('Erro ao vincular receita:', error);
    return res.status(500).json({
      error: 'Erro ao adicionar receita à coleção.',
    });
  }
};

export const removerReceitaColecao = async (req: any, res: Response) => {
  try {
    const firebaseUid = req.uid;
    const { colecaoId, receitaId } = req.params;

    const colecao = await prisma.colecao.findUnique({
      where: { id: colecaoId },
    });

    if (!colecao || colecao.firebaseUid !== firebaseUid) {
      return res.status(403).json({
        error: 'Coleção não encontrada ou sem permissão.',
      });
    }

    await prisma.receitaColecao.delete({
      where: {
        receitaId_colecaoId: { receitaId, colecaoId },
      },
    });

    return res.json({
      message: 'Receita removida da coleção.',
    });
  } catch (error) {
    console.error('Erro ao remover receita da coleção:', error);
    return res.status(500).json({
      error: 'Erro ao remover receita da coleção.',
    });
  }
};
