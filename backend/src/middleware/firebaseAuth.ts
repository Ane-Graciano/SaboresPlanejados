import { Request, Response, NextFunction } from 'express';
import { adminAuth } from '../lib/firebaseAdmin';

export interface AuthenticatedRequest extends Request {
  uid?: string;
}

export const verificarAutenticacao = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  console.log('🚨 [PASSO 1] Entrou no middleware de autenticação!');
  try {
    const authorization = req.headers.authorization;
    console.log('🚨 [PASSO 2] Header Authorization recebido:', authorization ? 'Sim (Existe)' : 'Não (Vazio)');

    if (!authorization || !authorization.startsWith('Bearer ')) {
      console.log('🚨 [PASSO 3A] Falhou: Header inválido ou ausente.');
      return res.status(401).json({
        error: 'Token de autenticação não informado.',
      });
    }

    const token = authorization.split(' ')[1];
    console.log('🚨 [PASSO 3B] Token extraído com sucesso. Primeiros caracteres:', token.substring(0, 15) + '...');

    console.log('🚨 [PASSO 4] A tentar verificar o token com adminAuth.verifyIdToken...');
    const decodedToken = await adminAuth.verifyIdToken(token);
    
    console.log('🚨 [PASSO 5] SUCESSO! Token verificado. UID do utilizador:', decodedToken.uid);
    req.uid = decodedToken.uid;

    next();
  } catch (error: any) {
    console.error('❌ [CATCH CAPTURADO] Ocorreu um erro no bloco try:');
    console.error('❌ Código do erro:', error.code);
    console.error('❌ Mensagem do erro:', error.message);

    return res.status(401).json({
      error: 'Usuário não autenticado.',
      detalhes: error.message,
    });
  }
};