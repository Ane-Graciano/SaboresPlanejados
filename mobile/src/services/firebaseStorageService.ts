
import * as FileSystem from 'expo-file-system/legacy';
import { auth } from './authService';

const API_URL = 'http://192.168.1.50:3000';

export async function enviarImagemReceita(uri: string): Promise<string> {
  // Imagens que já possuem endereço permanente não precisam de novo upload.
  if (uri.startsWith('https://') || uri.startsWith('http://')) {
    return uri;
  }

  const usuario = auth.currentUser;

  if (!usuario) {
    throw new Error('Você precisa estar autenticado para enviar uma imagem.');
  }

  try {
    const token = await usuario.getIdToken();

    const extensao =
      uri.split('?')[0].split('.').pop()?.toLowerCase() || 'jpg';

    const tiposImagem: Record<string, string> = {
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      png: 'image/png',
      webp: 'image/webp',
    };

    const mimeType = tiposImagem[extensao];

    if (!mimeType) {
      throw new Error('Formato não suportado. Utilize JPG, PNG ou WEBP.');
    }

    // Confirma que o arquivo ainda existe no dispositivo.
    const arquivo = await FileSystem.getInfoAsync(uri);

    if (!arquivo.exists) {
      throw new Error('A imagem não foi encontrada no dispositivo.');
    }

    const resposta = await FileSystem.uploadAsync(
      `${API_URL}/minhas-receitas/upload-imagem`,
      uri,
      {
        httpMethod: 'POST',
        uploadType: FileSystem.FileSystemUploadType.MULTIPART,
        fieldName: 'imagem',
        mimeType,
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    console.log('Resposta do upload:', resposta.status, resposta.body);

    if (resposta.status < 200 || resposta.status >= 300) {
      let mensagem = 'Não foi possível enviar a imagem ao servidor.';

      try {
        const dados = JSON.parse(resposta.body);
        mensagem = dados.error || mensagem;
      } catch {
        // Mantém a mensagem padrão caso a resposta não seja JSON.
      }

      throw new Error(`HTTP ${resposta.status}: ${mensagem}`);
    }

    const dados = JSON.parse(resposta.body);

    if (!dados.imagemUrl) {
      throw new Error('O servidor não retornou o endereço da imagem.');
    }

    console.log('Imagem enviada com sucesso:', dados.imagemUrl);

    return dados.imagemUrl;
  } catch (erro) {
    console.error('Erro ao enviar imagem para o backend:', erro);
    throw erro;
  }
}
