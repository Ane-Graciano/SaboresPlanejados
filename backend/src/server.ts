import express from 'express';
import receitaRoutes from './routes/receitaRoutes';
import prisma from './lib/prisma';
import preferenciasAlimentaresRoutes from './routes/preferenciasAlimentaresRoutes';
import receitaUsuarioRoutes from './routes/receitaUsuarioRoutes';
import colecaoRoutes from './routes/colecaoRoutes'; 
import path from 'path';

const app = express();

const PORT = 3000;

app.use(express.json());
app.use(
  '/uploads',
  express.static(path.resolve(process.cwd(), 'uploads'))
);

app.get('/', (req, res) => {
  res.json({
    mensagem: 'API do Sabores Planejados funcionando!',
  });
});

app.use('/receitas', receitaRoutes);
app.use('/preferencias-alimentares', preferenciasAlimentaresRoutes);
app.use('/minhas-receitas', receitaUsuarioRoutes);
app.use('/colecoes', colecaoRoutes); // <--- 2. Registrar endpoint de coleções

const iniciarServidor = async () => {
  try {
    await prisma.$connect();

    console.log('Conexão com MySQL estabelecida!');

    app.listen(PORT, () => {
      console.log(`Servidor rodando em http://localhost:${PORT}`);
    });
  } catch (erro) {
    console.error('Erro ao conectar com o MySQL:', erro);

    await prisma.$disconnect();

    process.exit(1);
  }
};

iniciarServidor();