
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { randomUUID } from 'crypto';

const diretorioUploads = path.resolve(process.cwd(), 'uploads');

if (!fs.existsSync(diretorioUploads)) {
  fs.mkdirSync(diretorioUploads, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => {
    callback(null, diretorioUploads);
  },

  filename: (_req, file, callback) => {
    const extensoesPermitidas: Record<string, string> = {
      'image/jpeg': '.jpg',
      'image/png': '.png',
      'image/webp': '.webp',
    };

    const extensao = extensoesPermitidas[file.mimetype];

    callback(null, `${randomUUID()}${extensao}`);
  },
});

export const uploadImagem = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_req, file, callback) => {
    const tiposPermitidos = [
      'image/jpeg',
      'image/png',
      'image/webp',
    ];

    if (!tiposPermitidos.includes(file.mimetype)) {
      return callback(
        new Error('Formato inválido. Envie JPG, PNG ou WEBP.')
      );
    }

    callback(null, true);
  },
});
