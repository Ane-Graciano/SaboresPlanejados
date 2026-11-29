import { Ingrediente } from '../model/receita';

function simplificarFracao(
  numerador: number,
  denominador: number,
): string {
  const mdc = (a: number, b: number): number => {
    while (b !== 0) {
      const resto = a % b;
      a = b;
      b = resto;
    }

    return Math.abs(a);
  };

  const divisor = mdc(numerador, denominador);

  return `${numerador / divisor}/${denominador / divisor}`;
}

function formatarQuantidade(valor: number): string {
  if (Number.isInteger(valor)) {
    return String(valor);
  }

  const fracoes = [
    { valor: 0.125, texto: '1/8' },
    { valor: 0.25, texto: '1/4' },
    { valor: 0.333, texto: '1/3' },
    { valor: 0.375, texto: '3/8' },
    { valor: 0.5, texto: '1/2' },
    { valor: 0.625, texto: '5/8' },
    { valor: 0.667, texto: '2/3' },
    { valor: 0.75, texto: '3/4' },
    { valor: 0.875, texto: '7/8' },
  ];

  const parteInteira = Math.floor(valor);
  const parteDecimal = valor - parteInteira;

  const fracao = fracoes.find(
    (item) => Math.abs(item.valor - parteDecimal) < 0.03,
  );

  if (fracao) {
    if (parteInteira === 0) {
      return fracao.texto;
    }

    return `${parteInteira} ${fracao.texto}`;
  }

  const denominador = 8;
  const numerador = Math.round(valor * denominador);

  return simplificarFracao(numerador, denominador);
}

export function calcularQuantidadeIngrediente(
  qtd: Ingrediente['qtd'],
  porcoesBase: number,
  porcoesAtuais: number,
): string {
  if (qtd === undefined || qtd === '') {
    return '';
  }

  let valorNumerico: number;

  if (typeof qtd === 'string') {
    const texto = qtd.trim();

    const fracao = texto.match(/^(\d+)\s*\/\s*(\d+)$/);

    if (fracao) {
      const numerador = Number(fracao[1]);
      const denominador = Number(fracao[2]);

      if (denominador === 0) {
        return qtd;
      }

      valorNumerico = numerador / denominador;
    } else {
      valorNumerico = Number(texto.replace(',', '.'));
    }

    if (!Number.isFinite(valorNumerico)) {
      return qtd;
    }
  } else {
    valorNumerico = qtd;
  }

  const base = porcoesBase > 0 ? porcoesBase : 1;

  const valorCalculado =
    (valorNumerico / base) * porcoesAtuais;

  return formatarQuantidade(valorCalculado);
}