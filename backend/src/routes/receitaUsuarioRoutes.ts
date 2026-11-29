
import { Router } from 'express';
import {
  criarReceitaUsuario,
  atualizarReceitaUsuario,
  listarReceitasUsuario,
  listarReceitasComunidade,
  excluirReceitaUsuario,
} from '../controllers/receitaUsuarioController';

import { verificarAutenticacao } from '../middleware/firebaseAuth';
import { uploadImagem } from '../middleware/uploadImagem';

const router = Router();

// Comunidade
router.get('/comunidade', listarReceitasComunidade);

// Upload de imagens
router.post(
  '/upload-imagem',
  verificarAutenticacao,
  uploadImagem.single('imagem'),
  (req, res) => {
    if (!req.file) {
      return res.status(400).json({
        error: 'Nenhuma imagem foi enviada.',
      });
    }

    const imagemUrl = `${req.protocol}://${req.get('host')}/uploads/${req.file.filename}`;

    return res.status(201).json({
      imagemUrl,
    });
  }
);

// Minhas receitas
router.get('/', verificarAutenticacao, listarReceitasUsuario);
router.post('/', verificarAutenticacao, criarReceitaUsuario);
router.put('/:id', verificarAutenticacao, atualizarReceitaUsuario);
router.delete('/:id', verificarAutenticacao, excluirReceitaUsuario);

export default router;
