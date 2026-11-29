
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { File } from 'expo-file-system';

export async function gerarECompartilharPdf(
  html: string,
  titulo: string,
  nomeArquivo?: string,
): Promise<void> {
  const compartilhamentoDisponivel = await Sharing.isAvailableAsync();

  if (!compartilhamentoDisponivel) {
    throw new Error(
      'O compartilhamento de arquivos não está disponível neste dispositivo.',
    );
  }

  const arquivo = await Print.printToFileAsync({
    html,
    base64: false,
  });

  if (!arquivo.uri) {
    throw new Error('Não foi possível gerar o arquivo PDF.');
  }

  const arquivoPdf = new File(arquivo.uri);

  if (nomeArquivo) {
    const nomeSeguro = nomeArquivo
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '');

    arquivoPdf.rename(`${nomeSeguro || 'documento'}.pdf`);
  }

  await Sharing.shareAsync(arquivoPdf.uri, {
    mimeType: 'application/pdf',
    dialogTitle: titulo,
  });
}
