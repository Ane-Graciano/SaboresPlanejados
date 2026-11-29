
import { Router } from 'express';
import {
  listarColecoes,
  criarColecao,
  atualizarColecao,
  excluirColecao,
  adicionarReceitaColecao,
  removerReceitaColecao,
} from '../controllers/colecaoController';
import { verificarAutenticacao } from '../middleware/firebaseAuth';

const router = Router();

router.get('/', verificarAutenticacao, listarColecoes);
router.post('/', verificarAutenticacao, criarColecao);

router.patch('/:colecaoId', verificarAutenticacao, atualizarColecao);
router.delete('/:colecaoId', verificarAutenticacao, excluirColecao);

router.post('/:colecaoId/receitas', verificarAutenticacao, adicionarReceitaColecao);
router.delete('/:colecaoId/receitas/:receitaId', verificarAutenticacao, removerReceitaColecao);

export default router;
