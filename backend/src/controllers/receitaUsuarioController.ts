
import { Response } from 'express';
import prisma from '../lib/prisma';

export const criarReceitaUsuario = async (req: any, res: Response) => {
  try {
    const firebaseUid = req.uid;

    if (!firebaseUid) {
      return res.status(401).json({ error: 'Usuário não autenticado.' });
    }

    const {
      titulo,
      descricao,
      tempo,
      porcoes,
      dificuldade,
      categoria,
      chef,
      tipoPrato,
      culinaria,
      imagem,
      imagens,
      videoUrl,
      calorias,
      proteinas,
      carboidratos,
      gorduras,
      fibra,
      sodio,
      ingredientes,
      passos,
      dicas,
      historia,
      isPublic,
      colecaoId,
    } = req.body;

    if (!titulo || !tempo || !porcoes || !ingredientes || !passos) {
      return res.status(400).json({
        error: 'Preencha todos os campos obrigatórios.',
      });
    }

    if (colecaoId) {
      const colecao = await prisma.colecao.findFirst({
        where: {
          id: colecaoId,
          firebaseUid,
        },
      });

      if (!colecao) {
        return res.status(403).json({
          error: 'Coleção não encontrada ou sem permissão.',
        });
      }
    }

    const novaReceita = await prisma.receitaUsuario.create({
      data: {
        firebaseUid,
        titulo,
        descricao: descricao || null,
        tempo: Number(tempo),
        porcoes: Number(porcoes),
        dificuldade: dificuldade || 'Fácil',
        categoria: categoria || null,
        chef: chef || null,
        tipoPrato: tipoPrato || null,
        culinaria: culinaria || null,
        imagem: imagem || null,
        imagens: imagens || [],
        videoUrl: videoUrl || null,
        calorias: calorias || null,
        proteinas: proteinas || null,
        carboidratos: carboidratos || null,
        gorduras: gorduras || null,
        fibra: fibra || null,
        sodio: sodio || null,
        ingredientes,
        passos,
        dicas: dicas || null,
        historia: historia || null,
        isPublic: isPublic ?? true,
        ...(colecaoId && {
          colecoes: {
            create: [
              {
                colecao: {
                  connect: { id: colecaoId },
                },
              },
            ],
          },
        }),
      },
      include: {
        colecoes: {
          include: {
            colecao: true,
          },
        },
      },
    });

    return res.status(201).json(novaReceita);
  } catch (error) {
    console.error('Erro ao criar receita:', error);
    return res.status(500).json({
      error: 'Erro interno ao criar receita.',
    });
  }
};

export const atualizarReceitaUsuario = async (req: any, res: Response) => {
  try {
    const firebaseUid = req.uid;
    const { id } = req.params;

    if (!firebaseUid) {
      return res.status(401).json({ error: 'Usuário não autenticado.' });
    }

    const receita = await prisma.receitaUsuario.findUnique({
      where: { id },
    });

    if (!receita) {
      return res.status(404).json({
        error: 'Receita não encontrada.',
      });
    }

    if (receita.firebaseUid !== firebaseUid) {
      return res.status(403).json({
        error: 'Sem permissão para editar esta receita.',
      });
    }

    const {
      titulo,
      descricao,
      tempo,
      porcoes,
      dificuldade,
      categoria,
      chef,
      tipoPrato,
      culinaria,
      imagem,
      imagens,
      videoUrl,
      calorias,
      proteinas,
      carboidratos,
      gorduras,
      fibra,
      sodio,
      ingredientes,
      passos,
      dicas,
      historia,
      isPublic,
      colecaoId,
    } = req.body;

    // Só altera as coleções quando colecaoId estiver presente no payload.
    const alterarColecao = colecaoId !== undefined;

    if (alterarColecao && colecaoId) {
      const colecao = await prisma.colecao.findFirst({
        where: {
          id: colecaoId,
          firebaseUid,
        },
      });

      if (!colecao) {
        return res.status(403).json({
          error: 'Coleção não encontrada ou sem permissão.',
        });
      }
    }

    const receitaAtualizada = await prisma.$transaction(async (tx) => {
      if (alterarColecao) {
        await tx.receitaColecao.deleteMany({
          where: { receitaId: id },
        });

        if (colecaoId) {
          await tx.receitaColecao.create({
            data: {
              receitaId: id,
              colecaoId,
            },
          });
        }
      }

      return tx.receitaUsuario.update({
        where: { id },
        data: {
          titulo: titulo ?? receita.titulo,
          descricao: descricao !== undefined ? descricao : receita.descricao,
          tempo: tempo ? Number(tempo) : receita.tempo,
          porcoes: porcoes ? Number(porcoes) : receita.porcoes,
          dificuldade: dificuldade ?? receita.dificuldade,
          categoria: categoria !== undefined ? categoria : receita.categoria,
          chef: chef !== undefined ? chef : receita.chef,
          tipoPrato: tipoPrato !== undefined ? tipoPrato : receita.tipoPrato,
          culinaria: culinaria !== undefined ? culinaria : receita.culinaria,
          imagem: imagem !== undefined ? imagem : receita.imagem,
          imagens: imagens !== undefined ? imagens : receita.imagens,
          videoUrl: videoUrl !== undefined ? videoUrl : receita.videoUrl,
          calorias: calorias !== undefined ? calorias : receita.calorias,
          proteinas: proteinas !== undefined ? proteinas : receita.proteinas,
          carboidratos: carboidratos !== undefined ? carboidratos : receita.carboidratos,
          gorduras: gorduras !== undefined ? gorduras : receita.gorduras,
          fibra: fibra !== undefined ? fibra : receita.fibra,
          sodio: sodio !== undefined ? sodio : receita.sodio,
          ingredientes: ingredientes ?? receita.ingredientes,
          passos: passos ?? receita.passos,
          dicas: dicas !== undefined ? dicas : receita.dicas,
          historia: historia !== undefined ? historia : receita.historia,
          isPublic: isPublic !== undefined ? isPublic : receita.isPublic,
        },
        include: {
          colecoes: {
            include: {
              colecao: true,
            },
          },
        },
      });
    });

    return res.json(receitaAtualizada);
  } catch (error) {
    console.error('Erro ao atualizar receita:', error);
    return res.status(500).json({
      error: 'Erro interno ao atualizar receita.',
    });
  }
};

// Lista somente as receitas do usuário autenticado.
export const listarReceitasUsuario = async (req: any, res: Response) => {
  try {
    const firebaseUid = req.uid;

    const receitas = await prisma.receitaUsuario.findMany({
      where: { firebaseUid },
      include: {
        colecoes: {
          include: {
            colecao: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return res.json(receitas);
  } catch (error) {
    console.error('Erro ao listar minhas receitas:', error);
    return res.status(500).json({
      error: 'Erro ao listar receitas.',
    });
  }
};

// Lista somente receitas públicas da comunidade.
export const listarReceitasComunidade = async (_req: any, res: Response) => {
  try {
    const receitasPublicas = await prisma.receitaUsuario.findMany({
      where: { isPublic: true },
      orderBy: { createdAt: 'desc' },
    });

    return res.json(receitasPublicas);
  } catch (error) {
    console.error('Erro ao listar receitas da comunidade:', error);
    return res.status(500).json({
      error: 'Erro ao listar receitas da comunidade.',
    });
  }
};

export const excluirReceitaUsuario = async (req: any, res: Response) => {
  try {
    const firebaseUid = req.uid;
    const { id } = req.params;

    const receita = await prisma.receitaUsuario.findUnique({
      where: { id },
    });

    if (!receita) {
      return res.status(404).json({
        error: 'Receita não encontrada.',
      });
    }

    if (receita.firebaseUid !== firebaseUid) {
      return res.status(403).json({
        error: 'Sem permissão para excluir esta receita.',
      });
    }

    await prisma.receitaUsuario.delete({
      where: { id },
    });

    return res.json({
      message: 'Receita excluída com sucesso.',
    });
  } catch (error) {
    console.error('Erro ao excluir receita:', error);
    return res.status(500).json({
      error: 'Erro ao excluir receita.',
    });
  }
};
