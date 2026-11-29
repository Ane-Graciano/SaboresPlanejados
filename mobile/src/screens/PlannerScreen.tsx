
import React, { useState, useEffect, } from 'react';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity, Alert, Modal, TextInput } from 'react-native';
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

export default function PlannerScreen({ navigation }: any) {
  const [isDark, setIsDark] = useState(false);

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
          <View>
            <Text style={[styles.subtituloData, { color: themeMuted }]}>
              Planejamento Familiar
            </Text>
            <Text style={[styles.titulo, { color: themeText }]}>
              Meu planejamento
            </Text>
          </View>

          <View style={styles.grupoHistorico}>
            <TouchableOpacity
              disabled={!podeDesfazer}
              onPress={desfazer}
              style={[
                styles.botaoHistorico,
                {
                  opacity: podeDesfazer ? 1 : 0.4,
                  borderColor: themeBorder,
                  backgroundColor: cardBg
                }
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
                  backgroundColor: cardBg
                }
              ]}
            >
              <Feather name="rotate-cw" size={16} color={themeText} />
            </TouchableOpacity>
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
        </View>

        {descricaoUltimaAcao && (
          <View style={styles.caixaAviso}>
            <Text style={styles.textoAviso}>{descricaoUltimaAcao}</Text>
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
});
