import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Alert,
  Modal,
  TextInput,
  Share,
} from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { Ionicons, Feather } from '@expo/vector-icons';

import HeroHeader from '../components/HeroHeader';
import SeletorPorcoes from '../components/SeletorPorcoes';
import CardIngredientes from '../components/CardIngredientes';
import ItemPasso from '../components/ItemPasso';
import Divisor from '../components/Divisor';
import { ActiveTimersBar } from '../components/ActiveTimersBar';
import AllergyAlertBanner from '../components/AllergyAlertBanner';
import { buscarPreferenciasAlimentares } from '../services/preferenciasAlimentaresService';
import { checkRestrictions } from '../utils/restrictionUtils';

import { usePlanner } from '../context/PlannerContext';
import { useShoppingList } from '../context/ShoppingListContext';
import { usePantry } from '../context/PantryContext';
import { useTimer } from '../context/TimerContext';
import {
  agendarLembretePreparacao,
  cancelarLembrete,
  editarLembretePreparacao,
  listarLembretes,
  type LembreteAgendado,
} from '../services/notificationService';

import {
  getFavoritos,
  toggleFavoritoStorage,
} from '../utils/storage';

import { buscarReceitaPorId } from '../services/receitaApiService';
import { Receita } from '../model/receita';
import { RecipeVideoPlayer } from '../components/RecipeVideoPlayer';
import { RecipeNutritionCard } from '../components/RecipeNutritionCard';
import { addHistoryItem } from '../services/firestoreSync';
import { auth } from '../services/firebaseConfig';
import { calcularQuantidadeIngrediente } from '../utils/ingredienteUtils';

type DetalhesRouteParams = {
  receita?: Receita;
  receitaId?: string;
  modoSelecao?: boolean;
  porcoesInicial?: number;
};

type DetalhesScreenProps = {
  theme?: 'light' | 'dark';
  navigation?: {
    goBack?: () => void;
    navigate?: (screen: string, params?: object) => void;
  };
  route?: {
    params?: DetalhesRouteParams;
  };
};

export default function DetalhesScreen({
  theme = 'light',
  navigation,
  route,
}: DetalhesScreenProps) {
  const insets = useSafeAreaInsets();

  const { adicionarRefeicaoNoPlano } = usePlanner();
  const { gerarDaReceita } = useShoppingList();
  const { possuiIngrediente } = usePantry();
  const { criarTimer } = useTimer();

  const isDark = theme === 'dark';

  const cores = {
    fundo: isDark ? '#121A16' : '#FAF8F5',
    superficie: isDark ? '#1E2A23' : '#FFFFFF',
    texto: isDark ? '#F2F0EA' : '#2C2016',
    textoSecundario: isDark ? '#C3C8C1' : '#5C4E43',
    textoSuave: isDark ? '#A5AEA5' : '#8A7B70',
    borda: isDark ? '#35443A' : '#EFEBE4',
    destaque: isDark ? '#A8C5A8' : '#2E4A2E',
    fundoDestaque: isDark ? '#26392C' : '#EBF2EB',
    fundoBadge: isDark ? '#344237' : '#EAE6DF',
    fundoEstoque: isDark ? '#1E2A23' : '#FFFFFF',
    divisor: isDark ? '#35443A' : '#E8E2D9',
  };

  const receitaRecebida = route?.params?.receita;
  const modoSelecao = route?.params?.modoSelecao || false;
  const receitaId = route?.params?.receitaId || receitaRecebida?.id;

  const [receita, setReceita] = useState<Receita | null>(
    receitaRecebida || null,
  );

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isNotFound, setIsNotFound] = useState<boolean>(false);
  const [isFavorito, setIsFavorito] = useState<boolean>(false);
  const [restricoesUsuario, setRestricoesUsuario] = useState<string[]>([]);

  const [mostrarModalLembrete, setMostrarModalLembrete] = useState(false);
  const [dataLembrete, setDataLembrete] = useState('');
  const [horaLembrete, setHoraLembrete] = useState('');
  const [lembreteAtual, setLembreteAtual] =
    useState<LembreteAgendado | null>(null);
  const [salvandoLembrete, setSalvandoLembrete] = useState(false);
  const [mostrarAjuda, setMostrarAjuda] = useState(false);

  const porcoesIniciais =
    route?.params?.porcoesInicial || receitaRecebida?.porcoes || 2;

  const [porcoes, setPorcoes] = useState<number>(porcoesIniciais);

  const [mostrarVideo, setMostrarVideo] = useState(false);
  const [mostrarNutricao, setMostrarNutricao] = useState(false);
  const [mostrarMidiaNutricao, setMostrarMidiaNutricao] = useState(false);

  // Corrigido aqui para evitar o erro "undefined is not a function"
  const [passosConcluidos, setPassosConcluidos] =
    useState<Set<number>>(new Set<number>());

  useEffect(() => {
    carregarReceita();
  }, [receitaId]);

  useEffect(() => {
    if (receita) {
      checkFavoritoStatus();
    }
  }, [receita]);

  useEffect(() => {
    let ativo = true;

    const carregarRestricoes = async () => {
      try {
        const preferencias = await buscarPreferenciasAlimentares();

        if (ativo) {
          setRestricoesUsuario(preferencias.restricoes);
        }
      } catch (err) {
        console.error('Erro ao carregar restrições alimentares:', err);
      }
    };

    carregarRestricoes();

    return () => {
      ativo = false;
    };
  }, []);

  useEffect(() => {
    let ativo = true;

    const carregarLembrete = async () => {
      if (!receita?.id) return;

      try {
        const lembretes = await listarLembretes();

        const encontrado = lembretes.find(
          (item) =>
            item.tipo === 'preparo' &&
            String(item.receitaId) === String(receita.id),
        );

        if (ativo) {
          setLembreteAtual(encontrado || null);
        }
      } catch (error) {
        console.error('Erro ao carregar lembrete da receita:', error);
      }
    };

    carregarLembrete();

    return () => {
      ativo = false;
    };
  }, [receita?.id]);

  const ingredientesIncompativeis = useMemo(() => {
    if (!receita || restricoesUsuario.length === 0) {
      return [];
    }

    return checkRestrictions(
      receita.ingredientes,
      restricoesUsuario,
    );
  }, [receita, restricoesUsuario]);


  const carregarReceita = async (): Promise<void> => {
    if (receitaRecebida && receitaRecebida.ingredientes) {
      setReceita(receitaRecebida);
      setPorcoes(
        route?.params?.porcoesInicial || receitaRecebida.porcoes || 2,
      );

      // Registra a visualização mesmo quando a receita
      // já chega preenchida pela navegação.
      if (receitaRecebida.id && auth.currentUser) {
        addHistoryItem(
          auth.currentUser.uid,
          String(receitaRecebida.id),
          'VISUALIZADA',
        );
      }

      setIsLoading(false);
      return;
    }

    if (!receitaId) {
      setReceita(null);
      setIsLoading(false);
      setIsNotFound(true);
      return;
    }

    try {
      setIsLoading(true);
      setError(null);
      setIsNotFound(false);

      const resultado = await buscarReceitaPorId(String(receitaId));

      if (!resultado) {
        setReceita(null);
        setIsNotFound(true);
        return;
      }

      setReceita(resultado);

      if (resultado.id && auth.currentUser) {
        addHistoryItem(
          auth.currentUser.uid,
          String(resultado.id),
          'VISUALIZADA',
        );
      }

      const porcaoSalva =
        route?.params?.porcoesInicial || resultado.porcoes || 2;

      setPorcoes(porcaoSalva);
    } catch (err) {
      console.error('Erro ao carregar receita:', err);

      setReceita(null);
      setError(
        'Não foi possível carregar a receita. Verifique sua conexão e tente novamente.',
      );
    } finally {
      setIsLoading(false);
    }
  };


  const checkFavoritoStatus = async (): Promise<void> => {
    if (!receita?.id) return;

    try {
      const favoritos = await getFavoritos();

      const existe = favoritos.some(
        (item: Receita) => String(item.id) === String(receita.id),
      );

      setIsFavorito(existe);
    } catch (err) {
      console.error('Erro ao verificar favorito:', err);
    }
  };

  const handleToggleFavorito = async (): Promise<void> => {
    if (!receita) return;

    try {
      const novaLista = await toggleFavoritoStorage(receita);

      const atualizado = novaLista.some(
        (item: Receita) => String(item.id) === String(receita.id),
      );

      setIsFavorito(atualizado);
    } catch (err) {
      console.error('Erro ao alterar favorito:', err);
    }
  };

  const handleCompartilharReceita = async (): Promise<void> => {
    if (!receita) return;

    try {
      const ingredientes = receita.ingredientes?.length
        ? receita.ingredientes
          .map((ingrediente) => {
            const quantidade = calcularQuantidadeIngrediente(
              ingrediente.qtd,
              porcoesOriginais,
              porcoes,
            );

            const unidade = ingrediente.unidade || '';

            const medida = [quantidade, unidade]
              .filter(Boolean)
              .join(' ');

            return `• ${ingrediente.nome}${medida ? ` — ${medida}` : ''}`;
          })
          .join('\n')
        : 'Não informado';

      const passos = receita.passos?.length
        ? receita.passos
          .map((passo, index) => `${index + 1}. ${passo}`)
          .join('\n\n')
        : 'Não informado';

      const mensagem = [
        `🍽️ ${receita.titulo}`,
        '',
        receita.descricao || '',
        '',
        '📋 INFORMAÇÕES',
        `⏱️ Tempo: ${receita.tempo || 'Não informado'}`,
        `👥 Porções: ${porcoes}`,
        `⭐ Dificuldade: ${receita.dificuldade || 'Não informada'}`,
        '',
        '🥕 INGREDIENTES',
        ingredientes,
        '',
        '👩‍🍳 MODO DE PREPARO',
        passos,
        '',
        'Compartilhado pelo Sabores Planejados ❤️',
      ]
        .filter((linha) => linha !== null && linha !== undefined)
        .join('\n');

      await Share.share({
        title: receita.titulo,
        message: mensagem,
      });
    } catch (error) {
      console.error('Erro ao compartilhar receita:', error);

      Alert.alert(
        'Não foi possível compartilhar',
        'Ocorreu um erro ao preparar o compartilhamento da receita.',
      );
    }
  };

  const togglePasso = (index: number): void => {
    setPassosConcluidos((prev: Set<number>) => {
      const next = new Set<number>(prev);

      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }

      return next;
    });
  };


  const detectarDuracao = (passoItem: any): number | null => {
    const texto =
      typeof passoItem === 'string'
        ? passoItem
        : passoItem?.text || passoItem?.texto || '';

    if (!texto || typeof texto !== 'string') {
      return null;
    }

    let textoNormalizado = texto.toLowerCase();

    textoNormalizado = textoNormalizado.replace(
      /(\d+)\s*h\s*(\d{1,2})(?!\d)/gi,
      '$1 horas $2 minutos',
    );

    textoNormalizado = textoNormalizado.replace(
      /meia[- ]hora/gi,
      '30 minutos',
    );

    const regex =
      /(\d+(?:[.,]\d+)?)\s*(horas?|hrs?|hr|h|minutos?|mins?|min|segundos?|segs?|seg|s)(?![a-z])/gi;

    let totalSegundos = 0;
    let encontrouDuracao = false;

    let resultado: RegExpExecArray | null;

    while ((resultado = regex.exec(textoNormalizado)) !== null) {
      const valor = Number(resultado[1].replace(',', '.'));
      const unidade = resultado[2].toLowerCase();

      if (unidade.startsWith('h')) {
        totalSegundos += valor * 3600;
      } else if (unidade.startsWith('min')) {
        totalSegundos += valor * 60;
      } else {
        totalSegundos += valor;
      }

      encontrouDuracao = true;
    }

    return encontrouDuracao && totalSegundos > 0
      ? Math.round(totalSegundos)
      : null;
  };


  const iniciarTimerDaEtapa = (
    index: number,
    duracao: number,
  ): string | null => {
    return criarTimer(
      `Etapa ${index + 1}`,
      duracao,
      receita?.id,
      index,
    );
  };

  const formatarData = (data: Date): string => {
    const dia = String(data.getDate()).padStart(2, '0');
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    const ano = data.getFullYear();

    return `${dia}/${mes}/${ano}`;
  };

  const abrirModalLembrete = (): void => {
    if (lembreteAtual?.dataHora) {
      const data = new Date(lembreteAtual.dataHora);

      setDataLembrete(formatarData(data));
      setHoraLembrete(
        `${String(data.getHours()).padStart(2, '0')}:${String(
          data.getMinutes(),
        ).padStart(2, '0')}`,
      );
    } else {
      const agora = new Date();

      setDataLembrete(formatarData(agora));
      setHoraLembrete(
        `${String(agora.getHours()).padStart(2, '0')}:${String(
          agora.getMinutes(),
        ).padStart(2, '0')}`,
      );
    }

    setMostrarModalLembrete(true);
  };

  const salvarLembrete = async (): Promise<void> => {
    if (!receita?.id) return;

    const dataMatch = dataLembrete.match(
      /^(\d{2})\/(\d{2})\/(\d{4})$/,
    );

    const horaMatch = horaLembrete.match(
      /^(\d{2}):(\d{2})$/,
    );

    if (!dataMatch || !horaMatch) {
      Alert.alert(
        'Data ou horário inválido',
        'Informe a data no formato DD/MM/AAAA e o horário no formato HH:MM.',
      );
      return;
    }

    const [, dia, mes, ano] = dataMatch;
    const [, hora, minuto] = horaMatch;

    const data = new Date(
      Number(ano),
      Number(mes) - 1,
      Number(dia),
      Number(hora),
      Number(minuto),
      0,
      0,
    );

    if (
      data.getDate() !== Number(dia) ||
      data.getMonth() !== Number(mes) - 1 ||
      data.getFullYear() !== Number(ano) ||
      Number(hora) > 23 ||
      Number(minuto) > 59
    ) {
      Alert.alert('Data ou horário inválido', 'Confira os valores informados.');
      return;
    }

    if (data.getTime() <= Date.now()) {
      Alert.alert(
        'Horário inválido',
        'Escolha uma data e horário futuros.',
      );
      return;
    }

    try {
      setSalvandoLembrete(true);

      if (lembreteAtual) {
        await editarLembretePreparacao(lembreteAtual.id, {
          receitaId: String(receita.id),
          nomeReceita: receita.titulo,
          dataHora: data,
        });
      } else {
        await agendarLembretePreparacao({
          receitaId: String(receita.id),
          nomeReceita: receita.titulo,
          dataHora: data,
        });
      }

      const lembretes = await listarLembretes();

      const atualizado = lembretes.find(
        (item) =>
          item.tipo === 'preparo' &&
          String(item.receitaId) === String(receita.id),
      );

      setLembreteAtual(atualizado || null);
      setMostrarModalLembrete(false);

      Alert.alert(
        'Lembrete agendado!',
        `Você receberá uma notificação para preparar ${receita.titulo} em ${formatarData(data)} às ${horaLembrete}.`,
      );
    } catch (error) {
      console.error('Erro ao agendar lembrete:', error);

      Alert.alert(
        'Não foi possível agendar',
        error instanceof Error
          ? error.message
          : 'Ocorreu um erro ao criar o lembrete.',
      );
    } finally {
      setSalvandoLembrete(false);
    }
  };

  const removerLembrete = async (): Promise<void> => {
    if (!lembreteAtual) return;

    try {
      await cancelarLembrete(lembreteAtual.id);

      setLembreteAtual(null);
      setMostrarModalLembrete(false);

      Alert.alert(
        'Lembrete cancelado',
        'O lembrete desta receita foi removido.',
      );
    } catch (error) {
      console.error('Erro ao cancelar lembrete:', error);

      Alert.alert(
        'Erro',
        'Não foi possível cancelar o lembrete.',
      );
    }
  };

  const iniciarModoPreparo = (): void => {
    if (!receita || !navigation?.navigate) return;

    navigation.navigate('ReadingMode', { receita });
  };

  const voltar = (): void => {
    navigation?.goBack?.();
  };

  const restaurarPorcoes = (): void => {
    if (!receita) return;

    setPorcoes(receita.porcoes || 2);
  };

  const porcoesOriginais = receita?.porcoes || 2;
  const porcoesAlteradas = porcoes !== porcoesOriginais;

  const handleAdicionarAoPlanejamento = (): void => {
    if (!receita) return;

    adicionarRefeicaoNoPlano({
      ...receita,
      porcoes: porcoes,
      porcoesOriginal: receita.porcoes || 3,
    });

    if (navigation?.navigate) {
      navigation.navigate('MainTabs', { screen: 'Planner' });
    } else if (navigation?.goBack) {
      navigation.goBack();
    }
  };

  const handleGerarListaCompras = (): void => {
    if (!receita) return;

    gerarDaReceita(receita, porcoes);

    if (navigation?.navigate) {
      navigation.navigate('MainTabs', { screen: 'Shopping' });
    }
  };

  if (isLoading) {
    return (
      <SafeAreaView
        style={[styles.container, { backgroundColor: cores.fundo }]}
      >
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

        <View style={styles.stateContainer}>
          <ActivityIndicator size="large" color={cores.destaque} />

          <Text style={[styles.stateTitle, { color: cores.texto }]}>
            Carregando receita...
          </Text>

          <Text style={[styles.stateText, { color: cores.textoSuave }]}>
            Aguarde enquanto buscamos as informações da receita.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  if (isNotFound || error || !receita) {
    return (
      <SafeAreaView
        style={[styles.container, { backgroundColor: cores.fundo }]}
      >
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

        <View style={styles.stateContainer}>
          <View
            style={[
              styles.stateIcon,
              {
                backgroundColor: cores.superficie,
              },
            ]}
          >
            <Ionicons
              name="alert-circle-outline"
              size={36}
              color="#C46B3E"
            />
          </View>

          <Text style={[styles.stateTitle, { color: cores.texto }]}>
            Receita não encontrada
          </Text>

          <Text style={[styles.stateText, { color: cores.textoSuave }]}>
            {error ||
              'A receita que você tentou acessar não existe ou foi removida.'}
          </Text>

          <TouchableOpacity
            style={[
              styles.secondaryStateButton,
              {
                borderColor: cores.borda,
              },
            ]}
            onPress={voltar}
          >
            <Text
              style={[
                styles.secondaryStateButtonText,
                { color: cores.textoSecundario },
              ]}
            >
              Voltar
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: cores.fundo }]}
      edges={[]}
    >
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={{
          paddingBottom: 240 + insets.bottom,
        }}
        showsVerticalScrollIndicator={false}
      >
        <HeroHeader
          imagemUrl={receita.imagem}
          avaliacao={receita.avaliacao}
          avaliacoesCount={receita.avaliacoesCount}
          isFavorito={isFavorito}
          onBackPress={voltar}
          onFavoritoToggle={handleToggleFavorito}
        />

        <View style={styles.contentSection}>
          <View style={styles.titleRow}>
            <Text style={[styles.title, { color: cores.texto }]}>
              {receita.titulo}
            </Text>

            {receita.dificuldade && (
              <View
                style={[
                  styles.difficultyBadge,
                  { backgroundColor: cores.fundoBadge },
                ]}
              >
                <Text
                  style={[
                    styles.difficultyText,
                    { color: cores.destaque },
                  ]}
                >
                  {receita.dificuldade}
                </Text>
              </View>
            )}

            <TouchableOpacity
              style={[
                styles.helpButton,
                {
                  backgroundColor: cores.fundoDestaque,
                  borderColor: cores.borda,
                },
              ]}
              onPress={() => setMostrarAjuda(true)}
              accessibilityRole="button"
              accessibilityLabel="Ajuda sobre os detalhes da receita"
            >
              <Ionicons
                name="help-circle-outline"
                size={23}
                color={cores.destaque}
              />
            </TouchableOpacity>
          </View>

          <View style={styles.metaRow}>
            <View
              style={[
                styles.metaPill,
                {
                  backgroundColor: cores.superficie,
                  borderColor: cores.borda,
                },
              ]}
            >
              <Ionicons
                name="time-outline"
                size={16}
                color={cores.textoSuave}
              />

              <Text style={[styles.metaText, { color: cores.texto }]}>
                {receita.tempo}
              </Text>
            </View>

            {receita.porcoes && (
              <View
                style={[
                  styles.metaPill,
                  {
                    backgroundColor: cores.superficie,
                    borderColor: cores.borda,
                  },
                ]}
              >
                <Ionicons
                  name="people-outline"
                  size={16}
                  color={cores.textoSuave}
                />

                <Text style={[styles.metaText, { color: cores.texto }]}>
                  {porcoes} porções
                </Text>
              </View>
            )}
          </View>

          {receita.descricao && (
            <Text
              style={[
                styles.description,
                { color: cores.textoSecundario },
              ]}
            >
              {receita.descricao}
            </Text>
          )}

          <TouchableOpacity
            style={[
              styles.compartilharButton,
              {
                backgroundColor: cores.superficie,
                borderColor: cores.borda,
              },
            ]}
            activeOpacity={0.8}
            onPress={handleCompartilharReceita}
          >
            <Ionicons
              name="share-social-outline"
              size={19}
              color={cores.destaque}
            />

            <Text
              style={[
                styles.compartilharButtonText,
                { color: cores.destaque },
              ]}
            >
              Compartilhar receita
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.lembreteButton,
              {
                backgroundColor: cores.fundoDestaque,
                borderColor: cores.borda,
              },
            ]}
            activeOpacity={0.8}
            onPress={abrirModalLembrete}
          >
            <Ionicons
              name="notifications-outline"
              size={20}
              color={cores.destaque}
            />

            <View style={styles.lembreteButtonContent}>
              <Text
                style={[
                  styles.lembreteButtonTitle,
                  { color: cores.destaque },
                ]}
              >
                {lembreteAtual
                  ? 'Editar lembrete de preparo'
                  : 'Lembrar-me de preparar'}
              </Text>

              <Text
                style={[
                  styles.lembreteButtonSubtitle,
                  { color: cores.textoSecundario },
                ]}
              >
                {lembreteAtual?.dataHora
                  ? `Agendado para ${formatarData(new Date(lembreteAtual.dataHora))}`
                  : 'Receba uma notificação no horário escolhido'}
              </Text>
            </View>

            <Ionicons
              name="chevron-forward"
              size={18}
              color={cores.destaque}
            />
          </TouchableOpacity>
        </View>

        {mostrarMidiaNutricao && (
          <View style={styles.contentSection}>
            <RecipeVideoPlayer videoUrl={(receita as any).videoUrl} />

            <RecipeNutritionCard
              nutrition={{
                calories: (receita as any).calorias || 'N/D',
                protein: (receita as any).proteinas || 'N/D',
                carbs: (receita as any).carboidratos || 'N/D',
                fat: (receita as any).gorduras || 'N/D',
                fiber: (receita as any).fibra || 'N/D',
                sodium: (receita as any).sodio || 'N/D',
              }}
              servingsMultiplier={porcoes / porcoesOriginais}
            />
            <Divisor />
          </View>
        )}

        <Divisor />

        {receita.ingredientes && receita.ingredientes.length > 0 && (
          <>
            <View style={styles.contentSection}>
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: cores.texto }]}>
                  Ingredientes
                </Text>

                <SeletorPorcoes
                  porcoes={porcoes}
                  onAumentar={() => setPorcoes((p: number) => p + 1)}
                  onDiminuir={() =>
                    setPorcoes((p: number) => Math.max(1, p - 1))
                  }
                />
              </View>

              <CardIngredientes
                ingredientes={receita.ingredientes}
                porcoesBase={porcoesOriginais}
                porcoesAtuais={porcoes}
              />

              <AllergyAlertBanner
                ingredientesIncompativeis={ingredientesIncompativeis}
              />

              <View style={styles.estoqueListContainer}>
                {receita.ingredientes.map((ing, index) => {
                  const nomeIng = ing.nome || '';
                  const emEstoque = possuiIngrediente(nomeIng);

                  return (
                    <View
                      key={index}
                      style={[
                        styles.estoqueItemRow,
                        {
                          backgroundColor: cores.fundoEstoque,
                          borderColor: cores.borda,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.estoqueDot,
                          {
                            backgroundColor: emEstoque
                              ? '#6B8C6B'
                              : '#C46B3E',
                          },
                        ]}
                      />

                      <Text
                        style={[
                          styles.estoqueItemNome,
                          { color: cores.texto },
                        ]}
                      >
                        {nomeIng}
                      </Text>

                      <View
                        style={[
                          styles.badgeEstoque,
                          emEstoque
                            ? styles.badgeEmEstoque
                            : styles.badgeFaltando,
                          isDark && {
                            backgroundColor: emEstoque
                              ? '#26392C'
                              : '#422C27',
                          },
                        ]}
                      >
                        <Feather
                          name={emEstoque ? 'check' : 'alert-circle'}
                          size={12}
                          color={emEstoque ? '#6BBA79' : '#C46B3E'}
                        />

                        <Text
                          style={[
                            styles.textoBadgeEstoque,
                            {
                              color: emEstoque
                                ? isDark
                                  ? '#A8C5A8'
                                  : '#4A7A4A'
                                : '#C46B3E',
                            },
                          ]}
                        >
                          {emEstoque ? 'Em estoque' : 'Faltando'}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </View>

              <Text
                style={[
                  styles.servingsNote,
                  { color: cores.textoSuave },
                ]}
              >
                Quantidades ajustadas para {porcoes} porção
                {porcoes !== 1 ? 'ões' : ''}
              </Text>

              {porcoesAlteradas && (
                <TouchableOpacity
                  style={[
                    styles.restoreButton,
                    {
                      backgroundColor: cores.fundoDestaque,
                      borderColor: cores.borda,
                    },
                  ]}
                  activeOpacity={0.8}
                  onPress={restaurarPorcoes}
                >
                  <Ionicons
                    name="refresh-outline"
                    size={16}
                    color={cores.destaque}
                  />

                  <Text
                    style={[
                      styles.restoreButtonText,
                      { color: cores.destaque },
                    ]}
                  >
                    Restaurar {porcoesOriginais} porções
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            <Divisor />
          </>
        )}

        {receita.passos && receita.passos.length > 0 && (
          <>
            <View style={styles.contentSection}>
              <View style={styles.stepsHeaderRow}>
                <Text style={[styles.sectionTitle, { color: cores.texto }]}>
                  Modo de preparo
                </Text>

                <TouchableOpacity
                  style={[
                    styles.btnAbrirTimersRapido,
                    {
                      backgroundColor: cores.fundoDestaque,
                      borderColor: cores.borda,
                    },
                  ]}
                  onPress={() => navigation?.navigate?.('TimerScreen')}
                >
                  <Ionicons
                    name="timer-outline"
                    size={16}
                    color={cores.destaque}
                  />

                  <Text
                    style={[
                      styles.txtAbrirTimersRapido,
                      { color: cores.destaque },
                    ]}
                  >
                    Timers
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={styles.stepsList}>
                {receita.passos.map((passo: string, index: number) => (
                  <ItemPasso
                    key={index}
                    index={index}
                    receitaId={receita.id}
                    textoPasso={passo}
                    isConcluido={passosConcluidos.has(index)}
                    onToggle={() => togglePasso(index)}
                    duracaoDetectada={detectarDuracao(passo)}
                    onIniciarTimer={(duracao) =>
                      iniciarTimerDaEtapa(index, duracao)
                    }
                  />
                ))}
              </View>
            </View>

            <Divisor />
          </>
        )}

        {receita.imagens && receita.imagens.length > 0 && (
          <>
            <View style={styles.contentSection}>
              <Text style={[styles.sectionTitle, { color: cores.texto }]}>
                Galeria
              </Text>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.gallery}
                contentContainerStyle={styles.galleryContent}
              >
                {receita.imagens.map((imagem: string, index: number) => (
                  <View
                    key={`${imagem}-${index}`}
                    style={styles.galleryItem}
                  >
                    <Image
                      source={{ uri: imagem }}
                      style={styles.galleryImage}
                      resizeMode="cover"
                    />
                  </View>
                ))}
              </ScrollView>
            </View>

            <Divisor />
          </>
        )}

        {receita.dicas && receita.dicas.length > 0 && (
          <>
            <View style={styles.contentSection}>
              <Text style={[styles.sectionTitle, { color: cores.texto }]}>
                Dicas
              </Text>

              <View
                style={[
                  styles.tipsBox,
                  {
                    backgroundColor: cores.fundoDestaque,
                    borderColor: cores.borda,
                  },
                ]}
              >
                {receita.dicas.map((dica: string, index: number) => (
                  <View key={index} style={styles.tipRow}>
                    <Ionicons
                      name="information-circle-outline"
                      size={18}
                      color={cores.destaque}
                    />

                    <Text
                      style={[
                        styles.tipText,
                        { color: cores.textoSecundario },
                      ]}
                    >
                      {dica}
                    </Text>
                  </View>
                ))}
              </View>
            </View>

            <Divisor />
          </>
        )}

        {receita.historia && (
          <View style={styles.contentSection}>
            <View style={styles.historyHeader}>
              <Ionicons
                name="book-outline"
                size={18}
                color={cores.textoSuave}
              />

              <Text
                style={[
                  styles.historyTitle,
                  { color: cores.textoSecundario },
                ]}
              >
                História da receita
              </Text>
            </View>

            <Text
              style={[
                styles.historyText,
                { color: cores.textoSuave },
              ]}
            >
              {receita.historia}
            </Text>
          </View>
        )}
      </ScrollView>

      <ActiveTimersBar
        onPress={() => navigation?.navigate?.('TimerScreen')}
      />

      <View
        style={[
          styles.fixedBottomContainer,
          {
            backgroundColor: cores.fundo,
            borderTopColor: cores.divisor,
            paddingBottom: Math.max(insets.bottom, 12) + 12,
          },
        ]}
      >
        <TouchableOpacity
          style={[
            styles.secondaryButton,
            {
              backgroundColor: cores.superficie,
              borderColor: cores.borda,
            },
          ]}
          activeOpacity={0.8}
          onPress={() => setMostrarMidiaNutricao((prev) => !prev)}
        >
          <Ionicons
            name={mostrarMidiaNutricao ? "eye-off-outline" : "play-circle-outline"}
            size={18}
            color={cores.destaque}
          />

          <Text
            style={[
              styles.secondaryButtonText,
              { color: cores.destaque },
            ]}
          >
            {mostrarMidiaNutricao ? "Ocultar vídeo e nutrição" : "Vídeo e informações nutricionais"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionShoppingButton}
          activeOpacity={0.85}
          onPress={handleGerarListaCompras}
        >
          <Ionicons name="cart-outline" size={16} color="#FAF6F0" />

          <Text style={styles.actionShoppingButtonText}>
            Gerar lista de compras
          </Text>
        </TouchableOpacity>

        {modoSelecao && (
          <TouchableOpacity
            style={styles.actionPlannerButton}
            activeOpacity={0.85}
            onPress={handleAdicionarAoPlanejamento}
          >
            <Ionicons
              name="calendar-outline"
              size={16}
              color="#FAF6F0"
            />

            <Text style={styles.actionPlannerButtonText}>
              Adicionar ao planejamento
            </Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={styles.primaryButton}
          activeOpacity={0.85}
          onPress={iniciarModoPreparo}
        >
          <Ionicons name="play" size={16} color="#FAF6F0" />

          <Text style={styles.primaryButtonText}>
            Começar preparo
          </Text>
        </TouchableOpacity>
      </View>
      <Modal
        visible={mostrarModalLembrete}
        transparent
        animationType="fade"
        onRequestClose={() => setMostrarModalLembrete(false)}
      >
        <View style={styles.lembreteModalOverlay}>
          <View
            style={[
              styles.lembreteModalContent,
              { backgroundColor: cores.superficie },
            ]}
          >
            <View style={styles.lembreteModalHeader}>
              <Text
                style={[
                  styles.lembreteModalTitle,
                  { color: cores.texto },
                ]}
              >
                Lembrar-me de preparar
              </Text>

              <TouchableOpacity
                onPress={() => setMostrarModalLembrete(false)}
              >
                <Ionicons
                  name="close"
                  size={24}
                  color={cores.textoSecundario}
                />
              </TouchableOpacity>
            </View>

            <Text
              style={[
                styles.lembreteModalDescription,
                { color: cores.textoSecundario },
              ]}
            >
              Escolha quando deseja receber um lembrete para preparar:
            </Text>

            <Text
              style={[
                styles.lembreteInputLabel,
                { color: cores.texto },
              ]}
            >
              Data
            </Text>

            <TextInput
              style={[
                styles.lembreteInput,
                {
                  color: cores.texto,
                  borderColor: cores.borda,
                  backgroundColor: cores.fundo,
                },
              ]}
              value={dataLembrete}
              onChangeText={setDataLembrete}
              placeholder="DD/MM/AAAA"
              placeholderTextColor={cores.textoSuave}
              keyboardType="numeric"
              maxLength={10}
            />

            <Text
              style={[
                styles.lembreteInputLabel,
                { color: cores.texto },
              ]}
            >
              Horário
            </Text>

            <TextInput
              style={[
                styles.lembreteInput,
                {
                  color: cores.texto,
                  borderColor: cores.borda,
                  backgroundColor: cores.fundo,
                },
              ]}
              value={horaLembrete}
              onChangeText={setHoraLembrete}
              placeholder="HH:MM"
              placeholderTextColor={cores.textoSuave}
              keyboardType="numeric"
              maxLength={5}
            />

            <TouchableOpacity
              style={styles.lembreteSalvarButton}
              activeOpacity={0.85}
              disabled={salvandoLembrete}
              onPress={salvarLembrete}
            >
              {salvandoLembrete ? (
                <ActivityIndicator color="#FAF6F0" />
              ) : (
                <>
                  <Ionicons
                    name="notifications-outline"
                    size={18}
                    color="#FAF6F0"
                  />

                  <Text style={styles.lembreteSalvarButtonText}>
                    {lembreteAtual ? 'Salvar alterações' : 'Agendar lembrete'}
                  </Text>
                </>
              )}
            </TouchableOpacity>

            {lembreteAtual && (
              <TouchableOpacity
                style={styles.lembreteCancelarButton}
                onPress={removerLembrete}
                disabled={salvandoLembrete}
              >
                <Text style={styles.lembreteCancelarButtonText}>
                  Cancelar lembrete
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
              { backgroundColor: cores.superficie },
            ]}
          >
            <View style={styles.helpHeader}>
              <View style={styles.helpTitleContainer}>
                <Ionicons
                  name="help-circle"
                  size={25}
                  color={cores.destaque}
                />

                <Text
                  style={[
                    styles.helpTitle,
                    { color: cores.texto },
                  ]}
                >
                  Como usar esta tela?
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => setMostrarAjuda(false)}
                accessibilityRole="button"
                accessibilityLabel="Fechar ajuda"
              >
                <Ionicons
                  name="close"
                  size={25}
                  color={cores.textoSecundario}
                />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              style={styles.helpScroll}
            >
              {[
                {
                  icon: 'information-circle-outline',
                  title: 'Informações da receita',
                  description:
                    'Consulte a descrição, o tempo de preparo, a dificuldade e a quantidade de porções.',
                },
                {
                  icon: 'share-social-outline',
                  title: 'Compartilhar',
                  description:
                    'Toque em Compartilhar receita para enviar os ingredientes, as quantidades ajustadas e o modo de preparo.',
                },
                {
                  icon: 'notifications-outline',
                  title: 'Lembretes',
                  description:
                    'Agende uma notificação para lembrar quando preparar a receita. Você também pode editar ou cancelar o lembrete.',
                },
                {
                  icon: 'restaurant-outline',
                  title: 'Ingredientes e porções',
                  description:
                    'Aumente ou diminua as porções para recalcular as quantidades. Confira também quais ingredientes estão disponíveis na sua despensa.',
                },
                {
                  icon: 'timer-outline',
                  title: 'Modo de preparo e timers',
                  description:
                    'Marque as etapas concluídas e utilize os timers para acompanhar o tempo de cada etapa.',
                },
                {
                  icon: 'images-outline',
                  title: 'Galeria, dicas e nutrição',
                  description:
                    'Explore as imagens, consulte as dicas e utilize o botão Vídeo e informações nutricionais para acessar os conteúdos adicionais disponíveis.',
                },
                {
                  icon: 'cart-outline',
                  title: 'Lista de compras',
                  description:
                    'Toque em Gerar lista de compras para criar uma lista com os ingredientes e as quantidades da receita.',
                },
                {
                  icon: 'calendar-outline',
                  title: 'Planejamento',
                  description:
                    'Quando disponível, utilize Adicionar ao planejamento para incluir a receita no seu plano de refeições.',
                },
                {
                  icon: 'play-circle-outline',
                  title: 'Começar preparo',
                  description:
                    'Inicie o modo de preparo para acompanhar a receita durante a execução.',
                },
              ].map((item, index) => (
                <View key={index} style={styles.helpItem}>
                  <View
                    style={[
                      styles.helpIcon,
                      { backgroundColor: cores.fundoDestaque },
                    ]}
                  >
                    <Ionicons
                      name={item.icon as any}
                      size={20}
                      color={cores.destaque}
                    />
                  </View>

                  <View style={styles.helpItemContent}>
                    <Text
                      style={[
                        styles.helpItemTitle,
                        { color: cores.texto },
                      ]}
                    >
                      {item.title}
                    </Text>

                    <Text
                      style={[
                        styles.helpItemDescription,
                        { color: cores.textoSecundario },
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
  container: {
    flex: 1,
    backgroundColor: '#FAF8F5',
  },
  scrollView: {
    flex: 1,
  },
  stateContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  stateIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  stateTitle: {
    fontSize: 19,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 14,
  },
  stateText: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 21,
    marginTop: 8,
    maxWidth: 310,
  },
  secondaryStateButton: {
    borderWidth: 1.5,
    paddingHorizontal: 24,
    paddingVertical: 11,
    borderRadius: 22,
    marginTop: 10,
  },
  secondaryStateButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  contentSection: {
    paddingHorizontal: 22,
    paddingTop: 20,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    flex: 1,
    lineHeight: 30,
  },
  difficultyBadge: {
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginTop: 4,
    marginLeft: 10,
  },
  difficultyText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  metaRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1.5,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  metaText: {
    fontSize: 13,
    fontWeight: '600',
  },
  description: {
    fontSize: 14.5,
    lineHeight: 22,
    marginTop: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  stepsHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  btnAbrirTimersRapido: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
  },
  txtAbrirTimersRapido: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  servingsNote: {
    fontSize: 12,
    marginTop: 8,
    textAlign: 'center',
  },
  restoreButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    gap: 6,
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    borderWidth: 1.5,
  },
  restoreButtonText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  stepsList: {
    gap: 12,
    marginTop: 14,
  },
  gallery: {
    marginTop: 14,
  },
  galleryContent: {
    paddingRight: 22,
  },
  galleryItem: {
    width: 220,
    height: 150,
    borderRadius: 16,
    overflow: 'hidden',
    marginRight: 12,
    backgroundColor: '#EFEAE3',
  },
  galleryImage: {
    width: '100%',
    height: '100%',
  },
  tipsBox: {
    borderWidth: 1.5,
    borderRadius: 18,
    padding: 16,
    gap: 12,
    marginTop: 12,
  },
  tipRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
  },
  tipText: {
    fontSize: 13.5,
    fontWeight: '500',
    flex: 1,
    lineHeight: 19,
  },
  historyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  historyTitle: {
    fontSize: 17,
    fontWeight: '600',
  },
  historyText: {
    fontSize: 13.5,
    lineHeight: 22,
  },
  estoqueListContainer: {
    gap: 8,
    marginVertical: 12,
  },
  estoqueItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    gap: 10,
  },
  estoqueDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  estoqueItemNome: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '500',
  },
  badgeEstoque: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  badgeEmEstoque: {
    backgroundColor: '#EBF2EB',
  },
  badgeFaltando: {
    backgroundColor: '#FCEFE9',
  },
  textoBadgeEstoque: {
    fontSize: 11,
    fontWeight: '700',
  },
  fixedBottomContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: 12,
    borderTopWidth: 1,
  },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderRadius: 14,
    paddingVertical: 12,
    marginBottom: 8,
  },
  secondaryButtonText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  actionShoppingButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#3E6A8A',
    borderRadius: 14,
    paddingVertical: 12,
    marginBottom: 8,
  },
  actionShoppingButtonText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#FAF6F0',
  },
  actionPlannerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#6B8C6B',
    borderRadius: 14,
    paddingVertical: 12,
    marginBottom: 8,
  },
  actionPlannerButtonText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#FAF6F0',
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#2E4A2E',
    borderRadius: 14,
    paddingVertical: 14,
  },
  primaryButtonText: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#FAF6F0',
  },
  lembreteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    marginTop: 18,
  },

  lembreteButtonContent: {
    flex: 1,
  },

  lembreteButtonTitle: {
    fontSize: 14,
    fontWeight: '700',
  },

  lembreteButtonSubtitle: {
    fontSize: 12,
    marginTop: 4,
  },

  lembreteModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },

  lembreteModalContent: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 20,
    padding: 22,
  },

  lembreteModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  lembreteModalTitle: {
    fontSize: 19,
    fontWeight: '700',
  },

  lembreteModalDescription: {
    fontSize: 13,
    lineHeight: 20,
    marginTop: 12,
    marginBottom: 18,
  },

  lembreteInputLabel: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 7,
  },

  lembreteInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    marginBottom: 16,
  },

  lembreteSalvarButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#2E4A2E',
    borderRadius: 13,
    paddingVertical: 14,
    marginTop: 4,
  },

  lembreteSalvarButtonText: {
    color: '#FAF6F0',
    fontSize: 14,
    fontWeight: '700',
  },

  lembreteCancelarButton: {
    alignItems: 'center',
    paddingVertical: 13,
    marginTop: 6,
  },

  lembreteCancelarButtonText: {
    color: '#C46B3E',
    fontSize: 14,
    fontWeight: '700',
  },
  compartilharButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderRadius: 14,
    paddingVertical: 12,
    marginTop: 16,
  },

  compartilharButtonText: {
    fontSize: 14,
    fontWeight: '700',
  },
  helpButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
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
  },

  helpTitle: {
    fontSize: 18,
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
