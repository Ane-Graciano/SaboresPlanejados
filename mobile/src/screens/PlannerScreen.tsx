
import React, { useState, useEffect, } from 'react';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity, Alert, Modal, TextInput, Share, ActivityIndicator, } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';

import { usePlanner } from '../context/PlannerContext';
import { SeletorDias } from '../components/SeletorDias';
import { CardSlotRefeicao } from '../components/CardSlotRefeicao';
import AllergyAlertBanner from '../components/AllergyAlertBanner';

import { TipoRefeicao } from '../types/planner';
import { useShoppingList } from '../context/ShoppingListContext';

import { buscarPreferenciasAlimentares } from '../services/preferenciasAlimentaresService';
import { buscarReceitaPorId } from '../services/receitaApiService';
import {
  checkRestrictions,
  IngredienteIncompativel,
} from '../utils/restrictionUtils';
import {
  agendarLembreteSemanal,
  desativarLembreteSemanal,
  listarLembretes,
  type LembreteAgendado,
} from '../services/notificationService';
import { gerarECompartilharPdf } from '../services/pdfService';

const todosOsDiasCompletos = [
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
  "Domingo"
];

const rotulosRefeicoes: {
  key: TipoRefeicao;
  rotulo: string;
  emoji: string;
}[] = [
    { key: "cafeDaManha", rotulo: "Café da manhã", emoji: "☀️" },
    { key: "almoco", rotulo: "Almoço", emoji: "🌤️" },
    { key: "jantar", rotulo: "Jantar", emoji: "🌙" },
  ];

type ThemeType = 'light' | 'dark';

interface PlannerScreenProps {
  navigation: any;
  theme?: ThemeType;
  toggleTheme?: () => void;
}

export default function PlannerScreen({
  navigation,
  theme = 'dark',
}: PlannerScreenProps) {
  const isDark = theme === 'dark';
  const [gerandoPdf, setGerandoPdf] = useState(false);
  const [mostrarAjuda, setMostrarAjuda] = useState(false);

  const [lembreteSemanal, setLembreteSemanal] =
    useState<LembreteAgendado | null>(null);

  const [mostrarModalLembrete, setMostrarModalLembrete] =
    useState(false);

  const [diaLembrete, setDiaLembrete] = useState(2);
  const [horaLembrete, setHoraLembrete] = useState('09:00');
  const [salvandoLembrete, setSalvandoLembrete] = useState(false);

  const diasSemanaLembrete = [
    { valor: 1, nome: 'Domingo' },
    { valor: 2, nome: 'Segunda-feira' },
    { valor: 3, nome: 'Terça-feira' },
    { valor: 4, nome: 'Quarta-feira' },
    { valor: 5, nome: 'Quinta-feira' },
    { valor: 6, nome: 'Sexta-feira' },
    { valor: 7, nome: 'Sábado' },
  ];
  const [restricoesUsuario, setRestricoesUsuario] = useState<string[]>([]);

  // Incompatibilidades identificadas, organizadas pelo ID da receita.
  const [alertasPorReceita, setAlertasPorReceita] = useState<
    Record<string, IngredienteIncompativel[]>
  >({});

  const handleCompartilharPlanejamento = async () => {
    try {
      if (!plano || Object.keys(plano).length === 0) {
        Alert.alert(
          'Planejamento vazio',
          'Adicione refeições ao planejamento antes de compartilhá-lo.',
        );
        return;
      }

      const diasSemana = [
        'Segunda-feira',
        'Terça-feira',
        'Quarta-feira',
        'Quinta-feira',
        'Sexta-feira',
        'Sábado',
        'Domingo',
      ];

      const refeicoesPorDia = diasSemana
        .map((dia, indice) => {
          const dadosDia = plano[indice];

          if (!dadosDia) {
            return '';
          }

          const refeicoes = [
            {
              rotulo: 'Café da manhã',
              refeicao: dadosDia.cafeDaManha,
            },
            {
              rotulo: 'Almoço',
              refeicao: dadosDia.almoco,
            },
            {
              rotulo: 'Jantar',
              refeicao: dadosDia.jantar,
            },
          ];

          const conteudoRefeicoes = refeicoes
            .filter(({ refeicao }) => refeicao !== null)
            .map(({ rotulo, refeicao }) => {
              const nome = refeicao?.nome || refeicao?.titulo || 'Receita';

              return `• ${rotulo}: ${nome} (${refeicao?.porcoes} porções)`;
            });

          const extras = (dadosDia.extras || []).map((refeicao) => {
            const nome = refeicao.nome || refeicao.titulo || 'Receita extra';

            return `• Extra: ${nome} (${refeicao.porcoes} porções)`;
          });

          const todasRefeicoes = [
            ...conteudoRefeicoes,
            ...extras,
          ];

          if (todasRefeicoes.length === 0) {
            return '';
          }

          return `${dia}\n${todasRefeicoes.join('\n')}`;
        })
        .filter(Boolean);

      if (refeicoesPorDia.length === 0) {
        Alert.alert(
          'Planejamento vazio',
          'Não existem refeições cadastradas para compartilhar.',
        );
        return;
      }

      const mensagem = [
        '🍽️ MEU PLANEJAMENTO SEMANAL',
        '',
        ...refeicoesPorDia.flatMap((dia) => [dia, '']),
        'Compartilhado pelo aplicativo Sabores Planejados.',
      ].join('\n');

      await Share.share({
        title: 'Planejamento semanal',
        message: mensagem,
      });
    } catch (error) {
      console.error('Erro ao compartilhar planejamento:', error);

      Alert.alert(
        'Erro',
        'Não foi possível compartilhar o planejamento semanal.',
      );
    }
  };


  const handleExportarPlanejamentoPdf = async () => {
    try {
      if (gerandoPdf) return;

      const diasSemana = [
        'Segunda-feira',
        'Terça-feira',
        'Quarta-feira',
        'Quinta-feira',
        'Sexta-feira',
        'Sábado',
        'Domingo',
      ];

      const escaparHtml = (valor: string | number | undefined) =>
        String(valor ?? '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#039;');

      const secoesDias = diasSemana
        .map((dia, indice) => {
          const dadosDia = plano[indice];

          if (!dadosDia) return '';

          const refeicoes = [
            {
              rotulo: 'Café da manhã',
              refeicao: dadosDia.cafeDaManha,
            },
            {
              rotulo: 'Almoço',
              refeicao: dadosDia.almoco,
            },
            {
              rotulo: 'Jantar',
              refeicao: dadosDia.jantar,
            },
            ...(dadosDia.extras || []).map((refeicao, index) => ({
              rotulo: refeicao.categoria || `Extra ${index + 1}`,
              refeicao,
            })),
          ];

          const refeicoesHtml = refeicoes
            .filter(({ refeicao }) => refeicao !== null)
            .map(({ rotulo, refeicao }) => {
              if (!refeicao) return '';

              const nome =
                refeicao.nome || refeicao.titulo || 'Receita sem nome';

              return `
              <div class="refeicao">
                <div class="refeicao-tipo">${escaparHtml(rotulo)}</div>
                <div class="refeicao-nome">${escaparHtml(nome)}</div>
                <div class="refeicao-detalhe">
                  ${escaparHtml(refeicao.porcoes)} porções
                  ${refeicao.tempo ? ` · ${escaparHtml(refeicao.tempo)}` : ''}
                </div>
              </div>
            `;
            })
            .join('');

          if (!refeicoesHtml) return '';

          return `
          <section class="dia">
            <h2>${escaparHtml(dia)}</h2>
            ${refeicoesHtml}
          </section>
        `;
        })
        .filter(Boolean)
        .join('');

      if (!secoesDias) {
        Alert.alert(
          'Planejamento vazio',
          'Adicione refeições ao planejamento antes de exportar o PDF.',
        );
        return;
      }

      const dataGeracao = new Date().toLocaleDateString('pt-BR');

      const html = `
      <!DOCTYPE html>
      <html lang="pt-BR">
        <head>
          <meta charset="UTF-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <style>
            * {
              box-sizing: border-box;
            }

            body {
              font-family: Arial, sans-serif;
              color: #2C2016;
              padding: 28px;
              background: #FFFFFF;
            }

            header {
              text-align: center;
              border-bottom: 3px solid #6C8E63;
              padding-bottom: 18px;
              margin-bottom: 24px;
            }

            h1 {
              color: #2E4A2E;
              font-size: 25px;
              margin: 0 0 8px;
            }

            .subtitulo {
              color: #8C7A6B;
              font-size: 12px;
            }

            .dia {
              margin-bottom: 22px;
              page-break-inside: avoid;
            }

            h2 {
              background: #E8F0E5;
              color: #2E4A2E;
              padding: 10px 12px;
              border-radius: 6px;
              font-size: 17px;
              margin-bottom: 10px;
            }

            .refeicao {
              border: 1px solid #DDD4C8;
              border-radius: 7px;
              padding: 11px;
              margin-bottom: 8px;
            }

            .refeicao-tipo {
              color: #6C8E63;
              font-size: 11px;
              font-weight: bold;
              text-transform: uppercase;
              margin-bottom: 5px;
            }

            .refeicao-nome {
              font-size: 14px;
              font-weight: bold;
              margin-bottom: 5px;
            }

            .refeicao-detalhe {
              color: #8C7A6B;
              font-size: 11px;
            }

            footer {
              border-top: 1px solid #DDD4C8;
              padding-top: 12px;
              margin-top: 28px;
              text-align: center;
              color: #8C7A6B;
              font-size: 10px;
            }
          </style>
        </head>
        <body>
          <header>
            <h1>Meu planejamento semanal</h1>
            <div class="subtitulo">
              Sabores Planejados · Gerado em ${escaparHtml(dataGeracao)}
            </div>
          </header>

          ${secoesDias}

          <footer>
            Planejamento gerado pelo aplicativo Sabores Planejados.
          </footer>
        </body>
      </html>
    `;

      setGerandoPdf(true);

      const dataInicio = new Date(segundaFeiraDaSemana);
      const dataFim = new Date(segundaFeiraDaSemana);

      dataFim.setDate(dataFim.getDate() + 6);

      const formatarDataArquivo = (data: Date) =>
        [
          String(data.getDate()).padStart(2, '0'),
          String(data.getMonth() + 1).padStart(2, '0'),
          data.getFullYear(),
        ].join('-');

      const nomeArquivo = `Planejamento_Semanal_${formatarDataArquivo(
        dataInicio,
      )}_a_${formatarDataArquivo(dataFim)}`;

      await gerarECompartilharPdf(
        html,
        'Compartilhar planejamento semanal',
        nomeArquivo,
      );
    } catch (error) {
      console.error('Erro ao exportar planejamento em PDF:', error);

      Alert.alert(
        'Erro ao gerar PDF',
        error instanceof Error
          ? error.message
          : 'Não foi possível gerar o PDF do planejamento.',
      );
    } finally {
      setGerandoPdf(false);
    }
  };


  const {
    plano,
    diaSelecionado,
    totalDias,
    setDiaSelecionado,
    setTotalDias,
    removerRefeicao,
    atualizarPorcoes,
    iniciarAdicaoRefeicao,
    desfazer,
    refazer,
    podeDesfazer,
    podeRefazer,
    descricaoUltimaAcao
  } = usePlanner();

  const { gerarDoPlanejamentoSemanal } = useShoppingList();

  // Carrega as restrições alimentares do backend.
  useEffect(() => {
    let ativo = true;

    const carregarRestricoes = async () => {
      try {
        const preferencias = await buscarPreferenciasAlimentares();

        if (ativo) {
          setRestricoesUsuario(
            Array.isArray(preferencias.restricoes)
              ? preferencias.restricoes
              : []
          );
        }
      } catch (error) {
        console.error(
          'Não foi possível carregar as restrições alimentares:',
          error
        );
      }
    };

    carregarRestricoes();

    return () => {
      ativo = false;
    };
  }, []);

  useEffect(() => {
    let ativo = true;

    const carregarLembreteSemanal = async () => {
      try {
        const lembretes = await listarLembretes();

        const encontrado = lembretes.find(
          (item) => item.tipo === 'planejamento',
        );

        if (!ativo) return;

        setLembreteSemanal(encontrado || null);

        if (encontrado) {
          setDiaLembrete(encontrado.diaSemana || 2);

          setHoraLembrete(
            `${String(encontrado.hora ?? 9).padStart(2, '0')}:${String(
              encontrado.minuto ?? 0,
            ).padStart(2, '0')}`,
          );
        }
      } catch (error) {
        console.error('Erro ao carregar lembrete semanal:', error);
      }
    };

    carregarLembreteSemanal();

    return () => {
      ativo = false;
    };
  }, []);

  // Consulta as receitas planejadas e verifica seus ingredientes.
  useEffect(() => {
    let ativo = true;

    const verificarReceitasPlanejadas = async () => {
      if (restricoesUsuario.length === 0) {
        setAlertasPorReceita({});
        return;
      }

      const idsReceitas = new Set<string>();

      Object.values(plano || {}).forEach((dia) => {
        if (!dia) return;

        const refeicoes = [
          dia.cafeDaManha,
          dia.almoco,
          dia.jantar,
          ...(dia.extras || []),
        ];

        refeicoes.forEach((refeicao) => {
          if (refeicao?.id) {
            idsReceitas.add(String(refeicao.id));
          }
        });
      });

      if (idsReceitas.size === 0) {
        setAlertasPorReceita({});
        return;
      }

      const resultados = await Promise.all(
        Array.from(idsReceitas).map(
          async (id): Promise<[string, IngredienteIncompativel[]]> => {
            try {
              const receita = await buscarReceitaPorId(id);

              if (!receita || !Array.isArray(receita.ingredientes)) {
                return [id, []];
              }

              const incompatibilidades = checkRestrictions(
                receita.ingredientes,
                restricoesUsuario
              );

              return [id, incompatibilidades];
            } catch (error) {
              console.error(
                `Não foi possível verificar a receita ${id}:`,
                error
              );

              // Uma falha individual não impede a verificação
              // das demais receitas planejadas.
              return [id, []];
            }
          }
        )
      );

      if (ativo) {
        setAlertasPorReceita(Object.fromEntries(resultados));
      }
    };

    verificarReceitasPlanejadas();

    return () => {
      ativo = false;
    };
  }, [plano, restricoesUsuario]);

  const hoje = new Date();
  const diaSemanaHoje = hoje.getDay();
  const hojeIndex = diaSemanaHoje === 0 ? 6 : diaSemanaHoje - 1;

  useEffect(() => {
    if (diaSelecionado === undefined || diaSelecionado === null) {
      setDiaSelecionado(hojeIndex >= 0 && hojeIndex < 7 ? hojeIndex : 0);
    }
  }, []);

  const distanciaAteSegunda = diaSemanaHoje === 0 ? -6 : 1 - diaSemanaHoje;
  const segundaFeiraDaSemana = new Date(hoje);
  segundaFeiraDaSemana.setDate(hoje.getDate() + distanciaAteSegunda);

  const indiceSeguro = (diaSelecionado >= 0 && diaSelecionado < todosOsDiasCompletos.length)
    ? diaSelecionado
    : 0;

  // TRAVA DE DIA PASSADO.
  const ehDiaPassado = indiceSeguro < hojeIndex;

  const dataSelecionada = new Date(segundaFeiraDaSemana);
  dataSelecionada.setDate(segundaFeiraDaSemana.getDate() + indiceSeguro);

  const nomeDiaFormatado = todosOsDiasCompletos[indiceSeguro] || "Segunda";
  const numeroDia = dataSelecionada.getDate();
  const nomeMesFormatado = dataSelecionada.toLocaleDateString('pt-BR', {
    month: 'long'
  });

  const themeBg = isDark ? '#15251C' : '#FFFFFF';
  const themeText = isDark ? '#FAF6F0' : '#2C2016';
  const themeMuted = isDark ? '#A09386' : '#8C7A6B';
  const themeBorder = isDark ? '#233A2C' : '#DDD4C8';
  const cardBg = isDark ? '#1F3326' : '#F7F3EE';

  const dadosDia = (plano && plano[indiceSeguro])
    ? plano[indiceSeguro]
    : {
      cafeDaManha: null,
      almoco: null,
      jantar: null,
      extras: []
    };

  const preenchidosFixos = [
    dadosDia.cafeDaManha,
    dadosDia.almoco,
    dadosDia.jantar
  ].filter(Boolean).length;

  const quantidadePreenchida =
    preenchidosFixos + (dadosDia.extras?.length || 0);

  // Reúne os alertas somente das refeições do dia selecionado.
  const ingredientesIncompativeisDia: IngredienteIncompativel[] = [
    ...(dadosDia.cafeDaManha?.id
      ? alertasPorReceita[String(dadosDia.cafeDaManha.id)] || []
      : []),

    ...(dadosDia.almoco?.id
      ? alertasPorReceita[String(dadosDia.almoco.id)] || []
      : []),

    ...(dadosDia.jantar?.id
      ? alertasPorReceita[String(dadosDia.jantar.id)] || []
      : []),

    ...(dadosDia.extras || []).flatMap((refeicao) =>
      alertasPorReceita[String(refeicao.id)] || []
    ),
  ];

  const abrirConfiguracaoLembrete = (): void => {
    if (lembreteSemanal) {
      setDiaLembrete(lembreteSemanal.diaSemana || 2);

      setHoraLembrete(
        `${String(lembreteSemanal.hora ?? 9).padStart(2, '0')}:${String(
          lembreteSemanal.minuto ?? 0,
        ).padStart(2, '0')}`,
      );
    }

    setMostrarModalLembrete(true);
  };

  const salvarConfiguracaoLembrete = async (): Promise<void> => {
    const correspondencia = horaLembrete.match(/^(\d{2}):(\d{2})$/);

    if (!correspondencia) {
      Alert.alert(
        'Horário inválido',
        'Informe o horário no formato HH:MM.',
      );
      return;
    }

    const hora = Number(correspondencia[1]);
    const minuto = Number(correspondencia[2]);

    if (hora > 23 || minuto > 59) {
      Alert.alert(
        'Horário inválido',
        'Informe uma hora entre 00:00 e 23:59.',
      );
      return;
    }

    try {
      setSalvandoLembrete(true);

      await agendarLembreteSemanal({
        diaSemana: diaLembrete,
        hora,
        minuto,
      });

      const lembretes = await listarLembretes();

      const atualizado = lembretes.find(
        (item) => item.tipo === 'planejamento',
      );

      setLembreteSemanal(atualizado || null);
      setMostrarModalLembrete(false);

      Alert.alert(
        'Lembrete ativado!',
        `Você receberá um lembrete toda ${diasSemanaLembrete.find(
          (dia) => dia.valor === diaLembrete,
        )?.nome} às ${horaLembrete}.`,
      );
    } catch (error) {
      console.error('Erro ao salvar lembrete semanal:', error);

      Alert.alert(
        'Não foi possível ativar',
        error instanceof Error
          ? error.message
          : 'Ocorreu um erro ao configurar o lembrete.',
      );
    } finally {
      setSalvandoLembrete(false);
    }
  };

  const removerConfiguracaoLembrete = async (): Promise<void> => {
    try {
      setSalvandoLembrete(true);

      await desativarLembreteSemanal();

      setLembreteSemanal(null);
      setMostrarModalLembrete(false);

      Alert.alert(
        'Lembrete desativado',
        'Você não receberá mais lembretes semanais de planejamento.',
      );
    } catch (error) {
      console.error('Erro ao desativar lembrete:', error);

      Alert.alert(
        'Erro',
        'Não foi possível desativar o lembrete.',
      );
    } finally {
      setSalvandoLembrete(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: themeBg }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.conteudoRolagem}
      >

        <View style={styles.linhaCabecalho}>
          <View style={styles.tituloCabecalho}>
            <Text style={[styles.subtituloData, { color: themeMuted }]}>
              Planejamento Familiar
            </Text>

            <Text style={[styles.titulo, { color: themeText }]}>
              Meu planejamento
            </Text>
          </View>

          <View style={styles.acoesCabecalho}>
            <TouchableOpacity
              style={[
                styles.botaoAjuda,
                {
                  backgroundColor: cardBg,
                  borderColor: themeBorder,
                },
              ]}
              onPress={() => setMostrarAjuda(true)}
              accessibilityRole="button"
              accessibilityLabel="Ajuda sobre o planejamento"
            >
              <Feather name="help-circle" size={19} color={themeText} />
            </TouchableOpacity>

            <View style={styles.grupoHistorico}>
              <TouchableOpacity
                disabled={!podeDesfazer}
                onPress={desfazer}
                style={[
                  styles.botaoHistorico,
                  {
                    opacity: podeDesfazer ? 1 : 0.4,
                    borderColor: themeBorder,
                    backgroundColor: cardBg,
                  },
                ]}
              >
                <Feather name="rotate-ccw" size={16} color={themeText} />
              </TouchableOpacity>

              <TouchableOpacity
                disabled={!podeRefazer}
                onPress={refazer}
                style={[
                  styles.botaoHistorico,
                  {
                    opacity: podeRefazer ? 1 : 0.4,
                    borderColor: themeBorder,
                    backgroundColor: cardBg,
                  },
                ]}
              >
                <Feather name="rotate-cw" size={16} color={themeText} />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        <TouchableOpacity
          style={[
            styles.cartaoLembrete,
            {
              backgroundColor: cardBg,
              borderColor: themeBorder,
            },
          ]}
          activeOpacity={0.8}
          onPress={abrirConfiguracaoLembrete}
        >
          <View style={styles.iconeLembrete}>
            <Feather
              name="bell"
              size={20}
              color="#2E6A45"
            />
          </View>

          <View style={styles.conteudoLembrete}>
            <Text style={[styles.tituloLembrete, { color: themeText }]}>
              Lembrete semanal
            </Text>

            <Text style={[styles.descricaoLembrete, { color: themeMuted }]}>
              {lembreteSemanal
                ? `Ativo: ${diasSemanaLembrete.find(
                  (dia) => dia.valor === lembreteSemanal.diaSemana,
                )?.nome || 'Dia configurado'} às ${String(
                  lembreteSemanal.hora ?? 9,
                ).padStart(2, '0')}:${String(
                  lembreteSemanal.minuto ?? 0,
                ).padStart(2, '0')}`
                : 'Receba um aviso para organizar suas refeições'}
            </Text>
          </View>

          <View
            style={[
              styles.statusLembrete,
              {
                backgroundColor: lembreteSemanal ? '#DCEBDD' : themeBorder,
              },
            ]}
          >
            <Text
              style={{
                color: lembreteSemanal ? '#285D39' : themeMuted,
                fontSize: 10,
                fontWeight: '700',
              }}
            >
              {lembreteSemanal ? 'ATIVO' : 'OFF'}
            </Text>
          </View>

          <Feather name="chevron-right" size={18} color={themeMuted} />
        </TouchableOpacity>

        <View style={styles.seletorIntervalo}>
          <Text style={[styles.rotuloIntervalo, { color: themeMuted }]}>
            Visualizar:
          </Text>

          {[3, 5, 7].map((num) => (
            <TouchableOpacity
              key={num}
              onPress={() => {
                setTotalDias(num);

                if (diaSelecionado >= num) {
                  setDiaSelecionado(0);
                }
              }}
              style={[
                styles.chipIntervalo,
                {
                  backgroundColor: totalDias === num ? '#2E4A2E' : cardBg,
                  borderColor: totalDias === num ? 'transparent' : themeBorder
                }
              ]}
            >
              <Text
                style={{
                  color: totalDias === num ? '#FAF6F0' : themeText,
                  fontSize: 11.5,
                  fontWeight: 'bold'
                }}
              >
                {num === 30 ? '30 dias' : `${num} dias`}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.containerProgresso}>
          <View style={styles.rotulosProgresso}>
            <Text style={[styles.textoProgresso, { color: themeMuted }]}>
              {quantidadePreenchida} refeição(ões) planejada(s)
            </Text>
          </View>
        </View>

        <SeletorDias
          diaSelecionado={indiceSeguro}
          totalDias={totalDias}
          onSelecionarDia={setDiaSelecionado}
          isDark={isDark}
          textoMuted={themeMuted}
        />

        <Text style={[styles.tituloDiaSelecionado, { color: themeText }]}>
          {nomeDiaFormatado}, {numeroDia} de {nomeMesFormatado}
        </Text>

        <View style={styles.listaRefeicoes}>
          {rotulosRefeicoes.map(({ key, rotulo, emoji }) => {
            const chaveFixa = key as 'cafeDaManha' | 'almoco' | 'jantar';

            return (
              <CardSlotRefeicao
                key={key}
                tipoRefeicao={key}
                rotulo={rotulo}
                emoji={emoji}
                refeicao={dadosDia[chaveFixa]}
                onRemover={ehDiaPassado ? () => { } : () => removerRefeicao(indiceSeguro, key)}
                onAtualizarPorcoes={ehDiaPassado ? () => { } : (novasPorcoes) => atualizarPorcoes(indiceSeguro, key, novasPorcoes)}
                onAdicionarPressionado={ehDiaPassado ? () => { } : () => {
                  iniciarAdicaoRefeicao(indiceSeguro, key);
                  navigation.navigate('Buscar', { modoSelecao: true });
                }}
                onPressDetalhes={() => {
                  const refeicaoAtual = dadosDia[chaveFixa];

                  if (refeicaoAtual && refeicaoAtual.id) {
                    navigation.navigate('Detalhes', {
                      receitaId: String(refeicaoAtual.id),
                      porcoesInicial: refeicaoAtual.porcoes,
                      modoSelecao: true,
                    });
                  }
                }}
                isDark={isDark}
              />
            );
          })}

          {(dadosDia.extras || []).map((refeicaoExtra, index) => (
            <CardSlotRefeicao
              key={`extra-${refeicaoExtra.id}-${index}`}
              tipoRefeicao={'extra' as TipoRefeicao}
              rotulo={refeicaoExtra.categoria || `Extra ${index + 1}`}
              emoji="🍏"
              refeicao={refeicaoExtra}
              onRemover={ehDiaPassado ? () => { } : () => removerRefeicao(indiceSeguro, index)}
              onAtualizarPorcoes={ehDiaPassado ? () => { } : (novasPorcoes) => atualizarPorcoes(indiceSeguro, index, novasPorcoes)}
              onAdicionarPressionado={() => { }}
              onPressDetalhes={() => {
                navigation.navigate('Detalhes', {
                  receitaId: String(refeicaoExtra.id),
                  porcoesInicial: refeicaoExtra.porcoes,
                  modoSelecao: true,
                });
              }}
              isDark={isDark}
            />
          ))}

          {/* Alertas das receitas do dia selecionado. */}
          <AllergyAlertBanner
            ingredientesIncompativeis={ingredientesIncompativeisDia}
          />

          {!ehDiaPassado ? (
            <TouchableOpacity
              style={styles.botaoAdicionarGeral}
              activeOpacity={0.8}
              onPress={() => {
                iniciarAdicaoRefeicao(indiceSeguro, 'extra');
                navigation.navigate('Buscar', { modoSelecao: true });
              }}
            >
              <Feather name="plus" size={18} color="#FAF6F0" />
              <Text style={styles.textoBotaoAdicionar}>
                Adicionar receita
              </Text>
            </TouchableOpacity>
          ) : (
            <View
              style={[
                styles.avisoHistorico,
                { backgroundColor: cardBg, borderColor: themeBorder }
              ]}
            >
              <Feather name="clock" size={14} color={themeMuted} />
              <Text style={[styles.textoAvisoHistorico, { color: themeMuted }]}>
                Visualizando histórico. Alterações não são permitidas em dias passados.
              </Text>
            </View>
          )}

          <TouchableOpacity
            style={styles.botaoGerarCompras}
            activeOpacity={0.85}
            onPress={() => {
              gerarDoPlanejamentoSemanal(plano);
              navigation?.navigate('MainTabs', { screen: 'Shopping' });
            }}
          >
            <Feather name="zap" size={16} color="#FAF6F0" />
            <Text style={styles.textoBotaoGerarCompras}>
              Gerar compras da semana
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.compartilharButton}
            onPress={handleCompartilharPlanejamento}
          >
            <Feather name="share-2" size={18} color="#FFFFFF" />
            <Text style={styles.compartilharButtonText}>
              Compartilhar planejamento
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.botaoExportarPdf,
              { opacity: gerandoPdf ? 0.6 : 1 },
            ]}
            onPress={handleExportarPlanejamentoPdf}
            disabled={gerandoPdf}
          >
            {gerandoPdf ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Feather name="file-text" size={18} color="#FFFFFF" />
            )}

            <Text style={styles.textoBotaoExportarPdf}>
              {gerandoPdf ? 'Gerando PDF...' : 'Exportar planejamento em PDF'}
            </Text>
          </TouchableOpacity>
        </View>

        {descricaoUltimaAcao && (
          <View
            style={[
              styles.caixaAviso,
              { backgroundColor: cardBg, borderColor: themeBorder, borderWidth: 1 },
            ]}
          >
            <Text style={[styles.textoAviso, { color: themeText }]}>
              {descricaoUltimaAcao}
            </Text>
          </View>
        )}

      </ScrollView>
      <Modal
        visible={mostrarModalLembrete}
        transparent
        animationType="fade"
        onRequestClose={() => setMostrarModalLembrete(false)}
      >
        <View style={styles.overlayLembrete}>
          <View
            style={[
              styles.modalLembrete,
              { backgroundColor: themeBg },
            ]}
          >
            <View style={styles.cabecalhoModalLembrete}>
              <Text style={[styles.tituloModalLembrete, { color: themeText }]}>
                Lembrete semanal
              </Text>

              <TouchableOpacity
                onPress={() => setMostrarModalLembrete(false)}
              >
                <Feather name="x" size={22} color={themeMuted} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.textoModalLembrete, { color: themeMuted }]}>
              Escolha quando deseja ser lembrado de planejar suas refeições.
            </Text>

            <Text style={[styles.rotuloModalLembrete, { color: themeText }]}>
              Dia da semana
            </Text>

            <View style={styles.listaDiasLembrete}>
              {diasSemanaLembrete.map((dia) => (
                <TouchableOpacity
                  key={dia.valor}
                  style={[
                    styles.opcaoDiaLembrete,
                    {
                      backgroundColor:
                        diaLembrete === dia.valor ? '#2E4A2E' : cardBg,
                      borderColor:
                        diaLembrete === dia.valor ? '#2E4A2E' : themeBorder,
                    },
                  ]}
                  onPress={() => setDiaLembrete(dia.valor)}
                >
                  <Text
                    style={{
                      color: diaLembrete === dia.valor ? '#FAF6F0' : themeText,
                      fontSize: 13,
                      fontWeight: '600',
                    }}
                  >
                    {dia.nome}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={[styles.rotuloModalLembrete, { color: themeText }]}>
              Horário
            </Text>

            <TextInput
              style={[
                styles.inputHoraLembrete,
                {
                  color: themeText,
                  borderColor: themeBorder,
                  backgroundColor: cardBg,
                },
              ]}
              value={horaLembrete}
              onChangeText={setHoraLembrete}
              placeholder="09:00"
              placeholderTextColor={themeMuted}
              keyboardType="numeric"
              maxLength={5}
            />

            <TouchableOpacity
              style={[
                styles.botaoSalvarLembrete,
                { opacity: salvandoLembrete ? 0.6 : 1 },
              ]}
              onPress={salvarConfiguracaoLembrete}
              disabled={salvandoLembrete}
            >
              <Text style={styles.textoBotaoSalvarLembrete}>
                {salvandoLembrete ? 'Salvando...' : 'Salvar lembrete'}
              </Text>
            </TouchableOpacity>

            {lembreteSemanal && (
              <TouchableOpacity
                style={styles.botaoDesativarLembrete}
                onPress={removerConfiguracaoLembrete}
                disabled={salvandoLembrete}
              >
                <Text style={styles.textoBotaoDesativarLembrete}>
                  Desativar lembrete
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </Modal>
      <Modal
        visible={mostrarAjuda}
        transparent
        animationType="fade"
        onRequestClose={() => setMostrarAjuda(false)}
      >
        <View style={styles.helpOverlay}>
          <View
            style={[
              styles.helpModal,
              { backgroundColor: themeBg },
            ]}
          >
            <View style={styles.helpHeader}>
              <View style={styles.helpTitleContainer}>
                <Feather
                  name="help-circle"
                  size={23}
                  color={themeText}
                />

                <Text style={[styles.helpTitle, { color: themeText }]}>
                  Como usar o planejamento?
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => setMostrarAjuda(false)}
                accessibilityRole="button"
                accessibilityLabel="Fechar ajuda"
              >
                <Feather name="x" size={23} color={themeMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.helpScroll}
              showsVerticalScrollIndicator={false}
            >
              {[
                {
                  icon: 'calendar',
                  title: 'Escolher os dias',
                  description:
                    'Utilize o seletor de dias para navegar pela semana. Você também pode escolher visualizar 3, 5 ou 7 dias.',
                },
                {
                  icon: 'coffee',
                  title: 'Adicionar refeições',
                  description:
                    'Toque em Adicionar receita para escolher uma receita e incluí-la no café da manhã, almoço, jantar ou em uma refeição extra.',
                },
                {
                  icon: 'edit-3',
                  title: 'Editar refeições',
                  description:
                    'Utilize os cartões das refeições para consultar detalhes, ajustar porções ou remover receitas do planejamento.',
                },
                {
                  icon: 'clock',
                  title: 'Dias anteriores',
                  description:
                    'Você pode consultar o histórico dos dias anteriores, mas não pode realizar alterações neles.',
                },
                {
                  icon: 'rotate-ccw',
                  title: 'Desfazer e refazer',
                  description:
                    'Use as setas no cabeçalho para desfazer uma alteração ou refazer uma ação desfeita.',
                },
                {
                  icon: 'bell',
                  title: 'Lembrete semanal',
                  description:
                    'Configure um dia e horário para receber uma notificação que ajude a lembrar de organizar suas refeições.',
                },
                {
                  icon: 'alert-circle',
                  title: 'Restrições alimentares',
                  description:
                    'Os avisos indicam ingredientes incompatíveis com as restrições alimentares cadastradas nas suas preferências.',
                },
                {
                  icon: 'shopping-cart',
                  title: 'Gerar compras da semana',
                  description:
                    'Crie uma lista de compras com os ingredientes das receitas planejadas para a semana.',
                },
                {
                  icon: 'share-2',
                  title: 'Compartilhar planejamento',
                  description:
                    'Compartilhe o resumo das refeições planejadas com outras pessoas.',
                },
                {
                  icon: 'file-text',
                  title: 'Exportar PDF',
                  description:
                    'Gere um documento PDF com as refeições organizadas por dia, incluindo porções e tempo de preparo quando disponíveis.',
                },
              ].map((item, index) => (
                <View key={index} style={styles.helpItem}>
                  <View
                    style={[
                      styles.helpIcon,
                      { backgroundColor: cardBg },
                    ]}
                  >
                    <Feather
                      name={item.icon as any}
                      size={19}
                      color={themeText}
                    />
                  </View>

                  <View style={styles.helpItemContent}>
                    <Text
                      style={[
                        styles.helpItemTitle,
                        { color: themeText },
                      ]}
                    >
                      {item.title}
                    </Text>

                    <Text
                      style={[
                        styles.helpItemDescription,
                        { color: themeMuted },
                      ]}
                    >
                      {item.description}
                    </Text>
                  </View>
                </View>
              ))}
            </ScrollView>

            <TouchableOpacity
              style={styles.helpCloseButton}
              onPress={() => setMostrarAjuda(false)}
              activeOpacity={0.85}
            >
              <Text style={styles.helpCloseButtonText}>
                Entendi
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  conteudoRolagem: { paddingHorizontal: 20, paddingBottom: 40 },
  linhaCabecalho: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12
  },
  subtituloData: { fontSize: 13, fontWeight: '500' },
  titulo: { fontSize: 24, fontWeight: 'bold' },
  grupoHistorico: { flexDirection: 'row', gap: 8 },
  botaoHistorico: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  seletorIntervalo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginVertical: 12
  },
  rotuloIntervalo: { fontSize: 12, fontWeight: '600' },
  chipIntervalo: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1
  },
  containerProgresso: { marginVertical: 10 },
  rotulosProgresso: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6
  },
  textoProgresso: { fontSize: 12, fontWeight: '600' },
  tituloDiaSelecionado: { fontSize: 17, fontWeight: '600', marginBottom: 14 },
  listaRefeicoes: { gap: 4 },
  botaoAdicionarGeral: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#2E4A2E',
    borderRadius: 16,
    paddingVertical: 14,
    marginTop: 12,
  },
  textoBotaoAdicionar: {
    color: '#FAF6F0',
    fontSize: 15,
    fontWeight: 'bold',
  },
  avisoHistorico: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    marginTop: 12,
  },
  textoAvisoHistorico: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  botaoGerarCompras: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#3E6A8A',
    borderRadius: 16,
    paddingVertical: 14,
    marginTop: 10,
  },
  textoBotaoGerarCompras: {
    color: '#FAF6F0',
    fontSize: 15,
    fontWeight: 'bold',
  },
  caixaAviso: {
    marginTop: 20,
    backgroundColor: '#2C2016',
    padding: 10,
    borderRadius: 10,
    alignSelf: 'center'
  },
  textoAviso: {
    color: '#FAF6F0',
    fontSize: 12,
    fontWeight: '600'
  },
  cartaoLembrete: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    marginTop: 18,
    marginBottom: 8,
    gap: 10,
  },

  iconeLembrete: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#E3EDE4',
    alignItems: 'center',
    justifyContent: 'center',
  },

  conteudoLembrete: {
    flex: 1,
  },

  tituloLembrete: {
    fontSize: 14,
    fontWeight: '700',
  },

  descricaoLembrete: {
    fontSize: 11,
    marginTop: 4,
  },

  statusLembrete: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
  },

  overlayLembrete: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    padding: 22,
  },

  modalLembrete: {
    borderRadius: 20,
    padding: 20,
    maxHeight: '85%',
  },

  cabecalhoModalLembrete: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  tituloModalLembrete: {
    fontSize: 19,
    fontWeight: '700',
  },

  textoModalLembrete: {
    fontSize: 13,
    lineHeight: 19,
    marginTop: 10,
    marginBottom: 18,
  },

  rotuloModalLembrete: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 10,
    marginTop: 8,
  },

  listaDiasLembrete: {
    gap: 7,
    marginBottom: 12,
  },

  opcaoDiaLembrete: {
    paddingVertical: 10,
    paddingHorizontal: 13,
    borderRadius: 10,
    borderWidth: 1,
  },

  inputHoraLembrete: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    marginBottom: 18,
  },

  botaoSalvarLembrete: {
    backgroundColor: '#2E4A2E',
    borderRadius: 13,
    paddingVertical: 14,
    alignItems: 'center',
  },

  textoBotaoSalvarLembrete: {
    color: '#FAF6F0',
    fontSize: 14,
    fontWeight: '700',
  },

  botaoDesativarLembrete: {
    paddingVertical: 13,
    alignItems: 'center',
  },

  textoBotaoDesativarLembrete: {
    color: '#C46B3E',
    fontSize: 13,
    fontWeight: '700',
  },
  compartilharButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#6C8E63',
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderRadius: 10,
    marginTop: 10,
    gap: 8,
  },

  compartilharButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  botaoExportarPdf: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#8A6748',
    borderRadius: 16,
    paddingVertical: 14,
    marginTop: 10,
  },

  textoBotaoExportarPdf: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: 'bold',
  },
  tituloCabecalho: {
    flex: 1,
  },

  acoesCabecalho: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  botaoAjuda: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  helpOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },

  helpModal: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '85%',
    borderRadius: 22,
    padding: 20,
  },

  helpHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },

  helpTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    flex: 1,
  },

  helpTitle: {
    fontSize: 17,
    fontWeight: '700',
  },

  helpScroll: {
    flexGrow: 0,
  },

  helpItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 19,
  },

  helpIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },

  helpItemContent: {
    flex: 1,
  },

  helpItemTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 4,
  },

  helpItemDescription: {
    fontSize: 12.5,
    lineHeight: 19,
  },

  helpCloseButton: {
    backgroundColor: '#2E4A2E',
    borderRadius: 13,
    alignItems: 'center',
    paddingVertical: 13,
    marginTop: 8,
  },

  helpCloseButtonText: {
    color: '#FAF6F0',
    fontSize: 14,
    fontWeight: '700',
  },
});
