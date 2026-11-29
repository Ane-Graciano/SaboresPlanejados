import React, { useEffect, useRef, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Image,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { AdvancedFilterModal } from '../components/AdvancedFilterModal';
import {
  buscarTodasReceitas,
  buscarReceitas,
  FiltrosReceita,
  OrdenacaoReceita,
} from '../services/receitaApiService';
import { Receita } from '../model/receita';
import { getFavoritos, toggleFavoritoStorage } from '../utils/storage';
import { usePantry } from '../context/PantryContext';
import { checkRestrictions } from '../utils/restrictionUtils';
import HelpModal from '../components/HelpModal';
import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
} from 'expo-speech-recognition';

const FILTROS_RAPIDOS = ['Hoje', 'Rápido', 'Saudável', 'Com o que tenho'];

const FILTROS_ALIMENTARES = [
  { label: 'Vegano', value: 'Vegano' },
  { label: 'Vegetariano', value: 'Vegetariano' },
  { label: 'Sem glúten', value: 'Glúten' },
  { label: 'Sem lactose', value: 'Lactose' },
];

const CATEGORIAS_FIGMA = [
  { id: '1', label: 'Por ingrediente', icon: '🥕', bg: '#FFF5EE' },
  { id: '2', label: 'Por tipo de prato', icon: '🍽️', bg: '#F2F6F3' },
  { id: '3', label: 'Por culinária', icon: '🌐', bg: '#F0F7FF' },
  { id: '4', label: 'Por chef', icon: '👨‍🍳', bg: '#FFF8E7' },
];

const FILTROS_INICIAIS = {
  maxTime: 60,
  ingredient: 'Todos',
  chef: 'Todos',
  tipoPrato: 'Todos',
  culinaria: 'Todos',
};

const OPCOES_ORDENACAO = [
  { label: 'Mais rápidas', ordenarPor: 'tempo' as const, ordem: 'asc' as const },
  { label: 'Mais demoradas', ordenarPor: 'tempo' as const, ordem: 'desc' as const },
  { label: 'Mais populares', ordenarPor: 'popularidade' as const, ordem: 'desc' as const },
  { label: 'Mais recentes', ordenarPor: 'data' as const, ordem: 'desc' as const },
];

export default function SearchScreen({ navigation, route, theme }: any) {
  const isDark = theme === 'dark';
  const { calcularMatchReceita } = usePantry();

  const [query, setQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('Hoje');
  const [recipes, setRecipes] = useState<Receita[]>([]);
  const [favorites, setFavorites] = useState<Receita[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [showAutocomplete, setShowAutocomplete] = useState(false);
  const [appliedAdvancedFilters, setAppliedAdvancedFilters] =
    useState(FILTROS_INICIAIS);
  const [ordenacao, setOrdenacao] = useState<OrdenacaoReceita>({
    ordenarPor: 'tempo',
    ordem: 'asc',
  });

  const [isListening, setIsListening] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState('');
  const voiceActiveRef = useRef(false);
  const [restricoesSelecionadas, setRestricoesSelecionadas] = useState<string[]>([]);
  const [helpVisible, setHelpVisible] = useState(false);

  useEffect(() => {
    carregarFavoritos();
    carregarReceitasIniciais();
  }, []);

  const carregarFavoritos = async () => {
    try {
      const favoritosSalvos = await getFavoritos();
      setFavorites(favoritosSalvos);
    } catch (error) {
      console.log('Erro ao carregar favoritos:', error);
      setFavorites([]);
    }
  };

  const carregarReceitasIniciais = async () => {
    try {
      setIsLoading(true);
      setError(null);

      const resultado = await buscarTodasReceitas();
      setRecipes(resultado);
    } catch (err) {
      console.error('Erro ao carregar receitas:', err);
      setRecipes([]);
      setError('Não foi possível carregar as receitas.');
    } finally {
      setIsLoading(false);
    }
  };

  const executarBusca = async (
    filtros: FiltrosReceita,
    novaOrdenacao = ordenacao,
  ) => {
    try {
      setIsLoading(true);
      setError(null);

      const resultado = await buscarReceitas(filtros, novaOrdenacao);
      setRecipes(resultado);
    } catch (err) {
      console.error('Erro ao buscar receitas:', err);
      setRecipes([]);
      setError('Não foi possível realizar a busca.');
    } finally {
      setIsLoading(false);
    }
  };

  const toggleFavorite = async (receita: Receita) => {
    try {
      const novaLista = await toggleFavoritoStorage(receita);
      setFavorites(novaLista);
    } catch (error) {
      console.log('Erro ao alterar favorito:', error);
    }
  };

  const montarFiltros = (
    novaQuery = query,
    novosFiltros = appliedAdvancedFilters,
  ): FiltrosReceita => {
    return {
      busca: novaQuery.trim().length > 0 ? novaQuery.trim() : undefined,
      ingrediente:
        novosFiltros.ingredient !== 'Todos'
          ? novosFiltros.ingredient
          : undefined,
      chef: novosFiltros.chef !== 'Todos' ? novosFiltros.chef : undefined,
      tipoPrato:
        novosFiltros.tipoPrato !== 'Todos'
          ? novosFiltros.tipoPrato
          : undefined,
      culinaria:
        novosFiltros.culinaria !== 'Todos'
          ? novosFiltros.culinaria
          : undefined,
      tempoMax: novosFiltros.maxTime < 60 ? novosFiltros.maxTime : undefined,
    };
  };

  const handleQueryChange = (text: string) => {
    setQuery(text);
    setShowAutocomplete(text.trim().length > 0);
    executarBusca(montarFiltros(text));
  };

  // Inicia a pesquisa por voz.
  const iniciarPesquisaPorVoz = async () => {
    if (voiceActiveRef.current) {
      encerrarPesquisaPorVoz();
      return;
    }

    try {
      setVoiceStatus('Solicitando permissão para usar o microfone...');

      const permissao =
        await ExpoSpeechRecognitionModule.requestPermissionsAsync();

      if (!permissao.granted) {
        setIsListening(false);
        setVoiceStatus(
          'Permissão de microfone negada. Você pode pesquisar digitando.',
        );
        return;
      }

      voiceActiveRef.current = true;
      setVoiceStatus('Preparando o reconhecimento de voz...');

      ExpoSpeechRecognitionModule.start({
        lang: 'pt-BR',
        interimResults: false,
        maxAlternatives: 1,
        continuous: false,
      });
    } catch (error) {
      console.error('Erro ao iniciar pesquisa por voz:', error);

      voiceActiveRef.current = false;
      setIsListening(false);
      setVoiceStatus(
        'Não foi possível iniciar a pesquisa por voz neste aparelho.',
      );
    }
  };

  // Encerra o reconhecimento de voz.
  const encerrarPesquisaPorVoz = () => {
    voiceActiveRef.current = false;
    setIsListening(false);

    try {
      ExpoSpeechRecognitionModule.abort();
    } catch (error) {
      console.log('O reconhecimento já estava encerrado:', error);
    }

    setVoiceStatus('');
  };

  const suggestions = recipes
    .filter((recipe) => {
      const q = query.trim().toLowerCase();

      if (!q) return false;

      return (
        recipe.titulo.toLowerCase().includes(q) ||
        recipe.chef.toLowerCase().includes(q) ||
        recipe.tipoPrato.toLowerCase().includes(q) ||
        recipe.culinaria.toLowerCase().includes(q) ||
        recipe.ingredientes?.some((ing) =>
          ing.nome.toLowerCase().includes(q),
        )
      );
    })
    .slice(0, 5);

  const handleQuickFilter = (filter: string) => {
    setActiveFilter(filter);

    if (filter === 'Rápido') {
      executarBusca({
        ...montarFiltros(),
        tempoMax: 30,
      });
      return;
    }

    executarBusca(montarFiltros());
  };

  const handleToggleRestricao = (restricao: string) => {
    setRestricoesSelecionadas((atuais) =>
      atuais.includes(restricao)
        ? atuais.filter((item) => item !== restricao)
        : [...atuais, restricao],
    );
  };

  const handleOrdenacao = (novaOrdenacao: OrdenacaoReceita) => {
    setOrdenacao(novaOrdenacao);
    executarBusca(montarFiltros(), novaOrdenacao);
  };

  // Combina os filtros rápidos, da despensa e alimentares.
  const filteredRecipes = recipes.filter((recipe) => {
    if (activeFilter === 'Saudável' && !recipe.isSaudavel) {
      return false;
    }

    if (activeFilter === 'Com o que tenho') {
      const match = calcularMatchReceita(recipe);

      if (!match.podeCozinharIntegralmente) {
        return false;
      }
    }

    if (restricoesSelecionadas.length > 0) {
      const ingredientesIncompativeis = checkRestrictions(
        recipe.ingredientes || [],
        restricoesSelecionadas,
      );

      if (ingredientesIncompativeis.length > 0) {
        return false;
      }
    }

    return true;
  });

  const handleApplyFilters = (filters: typeof FILTROS_INICIAIS) => {
    setAppliedAdvancedFilters(filters);
    setModalVisible(false);
    executarBusca(montarFiltros(query, filters));
  };

  const handleClearFilters = () => {
    setAppliedAdvancedFilters(FILTROS_INICIAIS);
    setModalVisible(false);
    executarBusca(montarFiltros(query, FILTROS_INICIAIS));
  };

  const handleClearAll = () => {
    setQuery('');
    setActiveFilter('Hoje');
    setAppliedAdvancedFilters(FILTROS_INICIAIS);
    setRestricoesSelecionadas([]);
    setShowAutocomplete(false);
    carregarReceitasIniciais();
  };

  const hasAdvancedFilters =
    appliedAdvancedFilters.maxTime < 60 ||
    appliedAdvancedFilters.ingredient !== 'Todos' ||
    appliedAdvancedFilters.chef !== 'Todos' ||
    appliedAdvancedFilters.tipoPrato !== 'Todos' ||
    appliedAdvancedFilters.culinaria !== 'Todos';

  const hasDietaryFilters = restricoesSelecionadas.length > 0;

  const ordenacaoSelecionada = OPCOES_ORDENACAO.find(
    (opcao) =>
      opcao.ordenarPor === ordenacao.ordenarPor &&
      opcao.ordem === ordenacao.ordem,
  );

  // Reconhecimento iniciado.
  useSpeechRecognitionEvent('start', () => {
    if (!voiceActiveRef.current) return;

    setIsListening(true);
    setVoiceStatus('Ouvindo... Fale o nome da receita ou ingrediente.');
  });

  // Reconhecimento encerrado.
  useSpeechRecognitionEvent('end', () => {
    voiceActiveRef.current = false;
    setIsListening(false);
  });

  // Texto reconhecido.
  useSpeechRecognitionEvent('result', (event) => {
    if (!voiceActiveRef.current) return;

    if (event.isFinal) {
      const transcricao = event.results?.[0]?.transcript?.trim();

      if (transcricao) {
        voiceActiveRef.current = false;
        setIsListening(false);

        setQuery(transcricao);
        setShowAutocomplete(false);
        setVoiceStatus(`Pesquisa por voz: "${transcricao}"`);

        executarBusca(montarFiltros(transcricao));
      } else {
        setVoiceStatus('Não consegui identificar sua fala. Tente novamente.');
      }
    }
  });

  // Tratamento de erros.
  useSpeechRecognitionEvent('error', (event) => {
    voiceActiveRef.current = false;
    setIsListening(false);

    if (event.error === 'aborted') {
      return;
    }

    if (event.error === 'no-speech') {
      setVoiceStatus(
        'Não identifiquei sua fala. Toque no microfone para tentar novamente.',
      );
      return;
    }

    if (
      event.error === 'not-allowed' ||
      event.error === 'service-not-allowed'
    ) {
      setVoiceStatus(
        'Acesso ao microfone não permitido. Verifique as permissões do aplicativo.',
      );
      return;
    }

    console.error('Erro no reconhecimento de voz:', event.error);

    setVoiceStatus(
      'Ocorreu um erro no reconhecimento de voz. Tente novamente.',
    );
  });

  // Encerra a escuta se a tela for desmontada.
  useEffect(() => {
    return () => {
      if (voiceActiveRef.current) {
        voiceActiveRef.current = false;

        try {
          ExpoSpeechRecognitionModule.abort();
        } catch {
          // O reconhecimento pode já estar encerrado.
        }
      }
    };
  }, []);
  return (
    <SafeAreaView
      style={[
        styles.container,
        { backgroundColor: isDark ? '#0D1912' : '#FBF8F3' },
      ]}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >

        <View style={styles.header}>
          <View style={styles.headerTextContainer}>
            <Text
              style={[
                styles.dateText,
                { color: isDark ? '#A2B3A7' : '#8C7A6B' },
              ]}
            >
              13 de setembro, 2026
            </Text>

            <Text
              style={[
                styles.title,
                { color: isDark ? '#FAF6F0' : '#2C2016' },
              ]}
            >
              Buscar Receitas
            </Text>
          </View>

          <TouchableOpacity
            style={[
              styles.helpButton,
              {
                backgroundColor: isDark ? '#172B20' : '#E8DFD3',
                borderColor: isDark ? '#2D4536' : '#D4C8BA',
              },
            ]}
            onPress={() => setHelpVisible(true)}
            accessibilityRole="button"
            accessibilityLabel="Ajuda da tela de busca"
          >
            <Feather
              name="help-circle"
              size={20}
              color={isDark ? '#FAF6F0' : '#2C2016'}
            />
          </TouchableOpacity>
        </View>


        <View style={styles.searchSection}>
          <View
            style={[
              styles.searchBar,
              {
                backgroundColor: isDark ? '#15251C' : '#FFFFFF',
                borderColor: isDark ? '#233A2C' : '#DDD4C8',
              },
            ]}
          >
            <Feather
              name="search"
              size={18}
              color={isDark ? '#687B6E' : '#9B8574'}
            />

            <TextInput
              style={[
                styles.searchInput,
                { color: isDark ? '#FAF6F0' : '#2C2016' },
              ]}
              placeholder="Buscar receitas..."
              placeholderTextColor={isDark ? '#687B6E' : '#B8A898'}
              value={query}
              onChangeText={handleQueryChange}
              onFocus={() => {
                if (query.length > 0) setShowAutocomplete(true);
              }}
            />

            {query.length > 0 && (
              <TouchableOpacity onPress={() => handleQueryChange('')}>
                <Feather
                  name="x"
                  size={18}
                  color={isDark ? '#687B6E' : '#9B8574'}
                />
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[
                styles.voiceBtn,
                {
                  backgroundColor: isListening
                    ? '#C46B3E'
                    : isDark
                      ? '#1F3427'
                      : '#F0EAE0',
                },
              ]}
              onPress={iniciarPesquisaPorVoz}
              accessibilityRole="button"
              accessibilityLabel={
                isListening ? 'Parar pesquisa por voz' : 'Pesquisar por voz'
              }
            >
              <Feather
                name={isListening ? 'mic-off' : 'mic'}
                size={17}
                color={isListening ? '#FFFFFF' : isDark ? '#A2B3A7' : '#5A4E43'}
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.filterBtn,
                {
                  backgroundColor: hasAdvancedFilters
                    ? '#2E4A2E'
                    : isDark
                      ? '#1F3427'
                      : '#F0EAE0',
                },
              ]}
              onPress={() => setModalVisible(true)}
            >
              <Feather
                name="sliders"
                size={14}
                color={
                  hasAdvancedFilters
                    ? '#FAF6F0'
                    : isDark
                      ? '#A2B3A7'
                      : '#5A4E43'
                }
              />

              <Text
                style={[
                  styles.filterBtnText,
                  {
                    color: hasAdvancedFilters
                      ? '#FAF6F0'
                      : isDark
                        ? '#A2B3A7'
                        : '#5A4E43',
                  },
                ]}
              >
                Filtros
              </Text>
            </TouchableOpacity>
          </View>

          {!!voiceStatus && (
            <View
              style={[
                styles.voiceStatusContainer,
                {
                  backgroundColor: isDark ? '#15251C' : '#F0EAE0',
                },
              ]}
            >
              {isListening && (
                <ActivityIndicator size="small" color="#4A7A4A" />
              )}

              <Text
                style={[
                  styles.voiceStatusText,
                  { color: isDark ? '#A2B3A7' : '#6A5B4F' },
                ]}
              >
                {voiceStatus}
              </Text>

              {isListening && (
                <TouchableOpacity onPress={encerrarPesquisaPorVoz}>
                  <Text style={styles.voiceStopText}>Parar</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {showAutocomplete && suggestions.length > 0 && (
            <View
              style={[
                styles.autocompleteDropdown,
                {
                  backgroundColor: isDark ? '#15251C' : '#FFFFFF',
                  borderColor: isDark ? '#233A2C' : '#DDD4C8',
                },
              ]}
            >
              {suggestions.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  style={styles.autocompleteItem}
                  onPress={() => {
                    setQuery(item.titulo);
                    setShowAutocomplete(false);

                    executarBusca({
                      ...montarFiltros(),
                      busca: item.titulo,
                    });
                  }}
                >
                  <Feather
                    name="search"
                    size={14}
                    color={isDark ? '#687B6E' : '#9B8574'}
                  />

                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        styles.autocompleteText,
                        { color: isDark ? '#FAF6F0' : '#2C2016' },
                      ]}
                    >
                      {item.titulo}
                    </Text>

                    <Text
                      style={{
                        fontSize: 11,
                        color: isDark ? '#A2B3A7' : '#8C7A6B',
                        marginTop: 2,
                      }}
                    >
                      {item.chef}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterScroll}
        >
          {FILTROS_RAPIDOS.map((filter) => {
            const isActive = activeFilter === filter;

            return (
              <TouchableOpacity
                key={filter}
                onPress={() => handleQuickFilter(filter)}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: isActive ? '#2E4A2E' : 'transparent',
                    borderColor: isActive
                      ? 'transparent'
                      : isDark
                        ? '#2D4536'
                        : '#DDD4C8',
                  },
                ]}
              >
                <Text
                  style={{
                    color: isActive
                      ? '#FAF6F0'
                      : isDark
                        ? '#A2B3A7'
                        : '#6A5B4F',
                    fontWeight: isActive ? '700' : '500',
                  }}
                >
                  {filter}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View style={styles.dietarySection}>
          <View style={styles.dietaryTitleRow}>
            <Feather
              name="heart"
              size={15}
              color={isDark ? '#A2B3A7' : '#8C7A6B'}
            />

            <Text
              style={[
                styles.dietaryTitle,
                { color: isDark ? '#FAF6F0' : '#2C2016' },
              ]}
            >
              Restrições alimentares
            </Text>
          </View>

          <Text
            style={[
              styles.dietaryDescription,
              { color: isDark ? '#A2B3A7' : '#8C7A6B' },
            ]}
          >
            Selecione uma ou mais opções para filtrar as receitas.
          </Text>

          <View style={styles.dietaryChips}>
            {FILTROS_ALIMENTARES.map((item) => {
              const isActive = restricoesSelecionadas.includes(item.value);

              return (
                <TouchableOpacity
                  key={item.value}
                  onPress={() => handleToggleRestricao(item.value)}
                  style={[
                    styles.dietaryChip,
                    {
                      backgroundColor: isActive
                        ? '#2E4A2E'
                        : isDark
                          ? '#15251C'
                          : '#FFFFFF',
                      borderColor: isActive
                        ? '#2E4A2E'
                        : isDark
                          ? '#2D4536'
                          : '#DDD4C8',
                    },
                  ]}
                >
                  {isActive && (
                    <Feather
                      name="check"
                      size={13}
                      color="#FAF6F0"
                    />
                  )}

                  <Text
                    style={{
                      color: isActive
                        ? '#FAF6F0'
                        : isDark
                          ? '#A2B3A7'
                          : '#6A5B4F',
                      fontSize: 12,
                      fontWeight: isActive ? '700' : '500',
                    }}
                  >
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View style={styles.findSection}>
          <Text
            style={[
              styles.sectionTitle,
              { color: isDark ? '#FAF6F0' : '#2C2016' },
            ]}
          >
            Encontre sua receita
          </Text>

          <View style={styles.gridContainer}>
            {CATEGORIAS_FIGMA.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={[
                  styles.gridCard,
                  {
                    backgroundColor: isDark ? '#15251C' : item.bg,
                    borderColor: isDark ? '#233A2C' : 'transparent',
                  },
                ]}
                onPress={() => setModalVisible(true)}
              >
                <Text style={styles.gridIcon}>{item.icon}</Text>

                <Text
                  style={[
                    styles.gridLabel,
                    { color: isDark ? '#FAF6F0' : '#2C2016' },
                  ]}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.resultsHeader}>
          <View>
            <Text
              style={[
                styles.resultsTitle,
                { color: isDark ? '#FAF6F0' : '#2C2016' },
              ]}
            >
              Receitas encontradas
            </Text>

            <Text
              style={[
                styles.resultsCount,
                { color: isDark ? '#A2B3A7' : '#8C7A6B' },
              ]}
            >
              {filteredRecipes.length} receitas para você
            </Text>
          </View>

          {(query.length > 0 ||
            hasAdvancedFilters ||
            activeFilter !== 'Hoje' ||
            hasDietaryFilters) && (
              <TouchableOpacity onPress={handleClearAll}>
                <Text style={styles.seeAllText}>Limpar</Text>
              </TouchableOpacity>
            )}
        </View>

        <View style={styles.sortSection}>
          <View style={styles.sortTitleRow}>
            <Feather
              name="filter"
              size={14}
              color={isDark ? '#A2B3A7' : '#8C7A6B'}
            />

            <Text
              style={[
                styles.sortTitle,
                { color: isDark ? '#A2B3A7' : '#6A5B4F' },
              ]}
            >
              Ordenar por
            </Text>

            <Text
              style={[
                styles.sortSelected,
                { color: isDark ? '#FAF6F0' : '#2C2016' },
              ]}
            >
              {ordenacaoSelecionada?.label}
            </Text>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {OPCOES_ORDENACAO.map((opcao) => {
              const isActive =
                opcao.ordenarPor === ordenacao.ordenarPor &&
                opcao.ordem === ordenacao.ordem;

              return (
                <TouchableOpacity
                  key={opcao.label}
                  onPress={() => handleOrdenacao(opcao)}
                  style={[
                    styles.sortChip,
                    {
                      backgroundColor: isActive
                        ? '#2E4A2E'
                        : isDark
                          ? '#15251C'
                          : '#FFFFFF',
                      borderColor: isActive
                        ? '#2E4A2E'
                        : isDark
                          ? '#2D4536'
                          : '#DDD4C8',
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: isActive
                        ? '#FAF6F0'
                        : isDark
                          ? '#A2B3A7'
                          : '#6A5B4F',
                      fontWeight: isActive ? '700' : '500',
                      fontSize: 12,
                    }}
                  >
                    {opcao.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {isLoading ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color="#2E4A2E" />

            <Text
              style={[
                styles.stateText,
                { color: isDark ? '#A2B3A7' : '#8C7A6B' },
              ]}
            >
              Buscando receitas...
            </Text>
          </View>
        ) : error ? (
          <View style={styles.centerState}>
            <View
              style={[
                styles.errorIconContainer,
                { backgroundColor: isDark ? '#38241B' : '#FFF0E8' },
              ]}
            >
              <Feather name="alert-circle" size={36} color="#C46B3E" />
            </View>

            <Text
              style={[
                styles.emptyTitle,
                { color: isDark ? '#FAF6F0' : '#2C2016' },
              ]}
            >
              Ocorreu um erro
            </Text>

            <Text
              style={[
                styles.stateText,
                { color: isDark ? '#A2B3A7' : '#8C7A6B' },
              ]}
            >
              {error}
            </Text>

            <TouchableOpacity
              style={styles.retryBtn}
              onPress={carregarReceitasIniciais}
            >
              <Feather name="refresh-cw" size={14} color="#FAF6F0" />
              <Text style={styles.retryBtnText}>Tentar novamente</Text>
            </TouchableOpacity>
          </View>
        ) : filteredRecipes.length === 0 ? (
          <View style={styles.centerState}>
            <Feather
              name="search"
              size={40}
              color={isDark ? '#2D4536' : '#D1C7BD'}
            />

            <Text
              style={[
                styles.emptyTitle,
                { color: isDark ? '#FAF6F0' : '#2C2016' },
              ]}
            >
              Nenhuma receita encontrada
            </Text>

            <Text
              style={[
                styles.stateText,
                { color: isDark ? '#A2B3A7' : '#8C7A6B' },
              ]}
            >
              {hasDietaryFilters
                ? 'Nenhuma receita corresponde às restrições alimentares selecionadas. Experimente remover uma ou mais opções.'
                : 'Tente alterar sua busca ou remover alguns filtros.'}
            </Text>

            <TouchableOpacity
              style={styles.retryBtn}
              onPress={handleClearAll}
            >
              <Text style={styles.retryBtnText}>Limpar filtros</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.recipeList}>
            {filteredRecipes.map((recipe) => {
              const isFav = favorites.some(
                (favorite) => favorite.id === recipe.id,
              );

              const match = calcularMatchReceita(recipe);

              return (
                <TouchableOpacity
                  key={recipe.id}
                  style={[
                    styles.card,
                    {
                      backgroundColor: isDark ? '#15251C' : '#FFFFFF',
                      borderColor: isDark ? '#233A2C' : '#EDE8E1',
                    },
                  ]}
                  onPress={() => {
                    const modoSelecao = route?.params?.modoSelecao || false;

                    navigation.navigate('Detalhes', {
                      receita: recipe,
                      modoSelecao,
                    });
                  }}
                >
                  <View style={styles.cardImageContainer}>
                    <Image
                      source={{ uri: recipe.imagem }}
                      style={styles.cardImage}
                    />

                    <TouchableOpacity
                      onPress={(e) => {
                        e.stopPropagation();
                        toggleFavorite(recipe);
                      }}
                      style={styles.favoriteBtn}
                    >
                      <Feather
                        name="heart"
                        size={16}
                        color={isFav ? '#C46B3E' : '#9B8574'}
                      />
                    </TouchableOpacity>
                  </View>

                  <View style={styles.cardContent}>
                    <Text
                      style={[
                        styles.cardTitle,
                        { color: isDark ? '#FAF6F0' : '#2C2016' },
                      ]}
                    >
                      {recipe.titulo}
                    </Text>

                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 6,
                        marginBottom: 8,
                      }}
                    >
                      <Feather
                        name={
                          match.podeCozinharIntegralmente
                            ? 'check-circle'
                            : 'alert-circle'
                        }
                        size={12}
                        color={
                          match.podeCozinharIntegralmente
                            ? '#4A7A4A'
                            : '#C46B3E'
                        }
                      />

                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: '600',
                          color: match.podeCozinharIntegralmente
                            ? '#4A7A4A'
                            : '#C46B3E',
                        }}
                      >
                        {match.podeCozinharIntegralmente
                          ? 'Pronta com o que você tem ✓'
                          : `Faltam ${match.faltandoCount} ingredientes`}
                      </Text>
                    </View>

                    <Text
                      style={{
                        fontSize: 12,
                        color: isDark ? '#A2B3A7' : '#8C7A6B',
                        marginBottom: 10,
                      }}
                    >
                      {recipe.chef} • {recipe.culinaria}
                    </Text>

                    <View style={styles.cardFooter}>
                      <View style={styles.infoGroup}>
                        <Feather
                          name="clock"
                          size={13}
                          color={isDark ? '#A2B3A7' : '#8C7A6B'}
                        />

                        <Text
                          style={[
                            styles.infoText,
                            { color: isDark ? '#A2B3A7' : '#6A5B4F' },
                          ]}
                        >
                          {recipe.tempo}
                        </Text>
                      </View>

                      <TouchableOpacity
                        style={styles.viewBtn}
                        onPress={() => {
                          const modoSelecao =
                            route?.params?.modoSelecao || false;

                          navigation.navigate('Detalhes', {
                            receita: recipe,
                            modoSelecao,
                          });
                        }}
                      >
                        <Text style={styles.viewBtnText}>Ver receita</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        <AdvancedFilterModal
          visible={modalVisible}
          onClose={() => setModalVisible(false)}
          onApplyFilters={handleApplyFilters}
          onClearFilters={handleClearFilters}
          isDark={isDark}
        />
      </ScrollView>
      <HelpModal
        visible={helpVisible}
        onClose={() => setHelpVisible(false)}
        title="Ajuda — Buscar receitas"
        description="Use os recursos de busca e filtragem para encontrar receitas que combinam com seus ingredientes e preferências."
        isDark={isDark}
        steps={[
          'Digite o nome de uma receita, ingrediente, chef ou tipo de culinária na barra de pesquisa.',
          'Toque no ícone de microfone para ditar o nome de uma receita ou ingrediente.',
          'Use as sugestões exibidas abaixo da pesquisa para acessar rapidamente uma receita.',
          'Selecione os filtros rápidos para encontrar receitas rápidas, saudáveis ou que podem ser preparadas com os ingredientes da sua despensa.',
          'Marque uma ou mais restrições alimentares, como Vegano, Vegetariano, Sem glúten e Sem lactose.',
          'Toque em Filtros para configurar critérios avançados, como tempo de preparo, ingrediente, chef, tipo de prato e culinária.',
          'Utilize as opções de ordenação para organizar os resultados por tempo, popularidade ou data.',
          'Toque no coração para adicionar ou remover uma receita dos favoritos.',
          'Toque em uma receita ou em Ver receita para consultar seus detalhes.',
          'Use Limpar para remover os critérios de busca e filtros aplicados.',
        ]}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 40 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    marginBottom: 16,
  },
  dateText: { fontSize: 13, fontWeight: '500' },
  title: { fontSize: 24, fontWeight: '700', marginTop: 2 },
  searchSection: { position: 'relative', zIndex: 10, marginBottom: 16 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 1.5,
    gap: 10,
  },
  searchInput: { flex: 1, fontSize: 15, fontWeight: '500' },
  filterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  filterBtnText: { fontSize: 12, fontWeight: '600' },
  autocompleteDropdown: {
    position: 'absolute',
    top: 52,
    left: 0,
    right: 0,
    borderRadius: 14,
    borderWidth: 1,
    elevation: 4,
  },
  autocompleteItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
  },
  autocompleteText: { fontSize: 14, fontWeight: '500' },
  filterScroll: { flexDirection: 'row', marginBottom: 16 },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1.5,
    marginRight: 8,
  },
  dietarySection: { marginBottom: 24 },
  dietaryTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  dietaryTitle: { fontSize: 15, fontWeight: '700' },
  dietaryDescription: { fontSize: 12, marginTop: 5, marginBottom: 11 },
  dietaryChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  dietaryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 18,
    borderWidth: 1.5,
  },
  findSection: { marginBottom: 24 },
  sectionTitle: { fontSize: 16, fontWeight: '700', marginBottom: 12 },
  gridContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  gridCard: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 14,
    gap: 10,
    borderWidth: 1,
  },
  gridIcon: { fontSize: 18 },
  gridLabel: { fontSize: 13, fontWeight: '600', flexShrink: 1 },
  resultsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  resultsTitle: { fontSize: 18, fontWeight: '700' },
  resultsCount: { fontSize: 13, marginTop: 2 },
  seeAllText: { fontSize: 12, color: '#C46B3E', fontWeight: '700' },
  sortSection: { marginBottom: 20 },
  sortTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  sortTitle: { fontSize: 12, fontWeight: '600' },
  sortSelected: { fontSize: 12, fontWeight: '700', marginLeft: 2 },
  sortChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    borderWidth: 1.5,
    marginRight: 8,
  },
  centerState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 30,
  },
  errorIconContainer: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  stateText: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 8,
    maxWidth: 280,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '600',
    marginTop: 10,
    textAlign: 'center',
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#2E4A2E',
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 20,
    marginTop: 14,
  },
  retryBtnText: { color: '#FAF6F0', fontSize: 12, fontWeight: '700' },
  recipeList: { gap: 16 },
  card: { borderRadius: 20, borderWidth: 1, overflow: 'hidden' },
  cardImageContainer: { height: 160, position: 'relative' },
  cardImage: { width: '100%', height: '100%' },
  favoriteBtn: {
    position: 'absolute',
    top: 10,
    right: 12,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(250,246,240,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardContent: { padding: 14 },
  cardTitle: { fontSize: 16, fontWeight: '700', marginBottom: 4 },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  infoGroup: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  infoText: { fontSize: 12, fontWeight: '500' },
  viewBtn: {
    backgroundColor: '#2E4A2E',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  viewBtnText: { color: '#FAF6F0', fontSize: 12, fontWeight: '700' },
  voiceBtn: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },

  voiceStatusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    marginTop: 8,
  },

  voiceStatusText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
  },

  voiceStopText: {
    color: '#C46B3E',
    fontSize: 12,
    fontWeight: '700',
  },
  headerTextContainer: {
    flex: 1,
  },

  helpButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 12,
  },
});
