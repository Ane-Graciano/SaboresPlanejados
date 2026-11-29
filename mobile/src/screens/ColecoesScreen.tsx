
import React, { useCallback, useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Image,
  StatusBar,
  ActivityIndicator,
  RefreshControl,
  Modal,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';

import {
  listarColecoesUsuario,
  atualizarColecaoUsuario,
  excluirColecaoUsuario,
} from '../services/colecaoService';

interface Colecao {
  id: string;
  nome: string;
  icone?: string;
  receitas?: {
    receitaId?: string;
    colecaoId?: string;
    receita: any;
  }[];
}

interface ColecoesScreenProps {
  navigation: any;
  tema?: 'light' | 'dark';
}

const ICONES_DISPONIVEIS = [
  '📁', '🍲', '🍰', '🥗',
  '☕', '⭐', '🍕', '🍏',
];

export default function ColecoesScreen({
  navigation,
  tema = 'dark',
}: ColecoesScreenProps) {
  const isDark = tema === 'dark';

  const [colecoes, setColecoes] = useState<Colecao[]>([]);
  const [colecaoSelecionada, setColecaoSelecionada] =
    useState<Colecao | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [erro, setErro] = useState('');

  const [imagensComErro, setImagensComErro] = useState<{
    [key: string]: boolean;
  }>({});

  const [modalEdicaoVisivel, setModalEdicaoVisivel] = useState(false);
  const [colecaoEditando, setColecaoEditando] = useState<Colecao | null>(null);
  const [nomeEditado, setNomeEditado] = useState('');
  const [iconeEditado, setIconeEditado] = useState('📁');
  const [salvando, setSalvando] = useState(false);
  const [excluindoId, setExcluindoId] = useState<string | null>(null);

  const carregarColecoes = async () => {
    try {
      setErro('');

      const dados = await listarColecoesUsuario();
      const lista: Colecao[] = Array.isArray(dados) ? dados : [];

      setColecoes(lista);

      if (colecaoSelecionada) {
        const atualizada = lista.find(
          (item) => item.id === colecaoSelecionada.id,
        );

        setColecaoSelecionada(atualizada || null);
      }
    } catch (err: any) {
      console.error('Erro ao carregar coleções:', err);
      setErro(err.message || 'Erro ao carregar coleções.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      carregarColecoes();
    }, [colecaoSelecionada?.id]),
  );

  const onRefresh = () => {
    setRefreshing(true);
    carregarColecoes();
  };

  const abrirEdicao = (colecao: Colecao) => {
    setColecaoEditando(colecao);
    setNomeEditado(colecao.nome);
    setIconeEditado(colecao.icone || '📁');
    setModalEdicaoVisivel(true);
  };

  const fecharEdicao = () => {
    if (salvando) return;

    setModalEdicaoVisivel(false);
    setColecaoEditando(null);
    setNomeEditado('');
    setIconeEditado('📁');
  };

  const salvarEdicao = async () => {
    if (!colecaoEditando || !nomeEditado.trim()) {
      Alert.alert('Atenção', 'Informe um nome para a coleção.');
      return;
    }

    try {
      setSalvando(true);

      const atualizada = await atualizarColecaoUsuario(
        colecaoEditando.id,
        nomeEditado.trim(),
        iconeEditado,
      );

      setColecoes((anteriores) =>
        anteriores.map((item) =>
          item.id === colecaoEditando.id
            ? {
                ...item,
                ...atualizada,
                receitas: item.receitas,
              }
            : item,
        ),
      );

      if (colecaoSelecionada?.id === colecaoEditando.id) {
        setColecaoSelecionada((anterior) =>
          anterior
            ? {
                ...anterior,
                ...atualizada,
                receitas: anterior.receitas,
              }
            : null,
        );
      }

      setModalEdicaoVisivel(false);
      setColecaoEditando(null);

      Alert.alert('Sucesso', 'Coleção atualizada com sucesso.');
    } catch (err: any) {
      console.error('Erro ao atualizar coleção:', err);

      Alert.alert(
        'Erro',
        err.message || 'Não foi possível atualizar a coleção.',
      );
    } finally {
      setSalvando(false);
    }
  };

  const excluirColecao = async (colecao: Colecao) => {
    try {
      setExcluindoId(colecao.id);

      await excluirColecaoUsuario(colecao.id);

      setColecoes((anteriores) =>
        anteriores.filter((item) => item.id !== colecao.id),
      );

      if (colecaoSelecionada?.id === colecao.id) {
        setColecaoSelecionada(null);
      }

      Alert.alert(
        'Coleção excluída',
        'A coleção foi excluída. Suas receitas continuam salvas.',
      );
    } catch (err: any) {
      console.error('Erro ao excluir coleção:', err);

      Alert.alert(
        'Erro',
        err.message || 'Não foi possível excluir a coleção.',
      );
    } finally {
      setExcluindoId(null);
    }
  };

  const confirmarExclusao = (colecao: Colecao) => {
    Alert.alert(
      'Excluir coleção?',
      `Deseja realmente excluir a coleção "${colecao.nome}"?\n\nAs receitas não serão excluídas.`,
      [
        {
          text: 'Cancelar',
          style: 'cancel',
        },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: () => {
            void excluirColecao(colecao);
          },
        },
      ],
      { cancelable: true },
    );
  };

  const formatarVideoUrl = (url: string) => {
    if (!url || typeof url !== 'string') return null;

    if (url.includes('youtu.be/')) {
      const id = url.split('youtu.be/')[1]?.split('?')[0];
      return `https://www.youtube.com/embed/${id}`;
    }

    if (url.includes('watch?v=')) {
      const id = url.split('watch?v=')[1]?.split('&')[0];
      return `https://www.youtube.com/embed/${id}`;
    }

    return url;
  };

  const abrirReceita = (item: any) => {
    const temImagem =
      item.imagem &&
      typeof item.imagem === 'string' &&
      item.imagem.trim() !== '';

    const receitaFormatada = {
      ...item,
      imagem:
        temImagem && !imagensComErro[item.id]
          ? item.imagem
          : null,
      ingredientes: Array.isArray(item.ingredientes)
        ? item.ingredientes.map((ing: any) => ({
            nome: ing.name || ing.nome || '',
            quantidade: ing.qty || ing.quantidade || '1',
            qtd: ing.qty || ing.qtd || '1',
            unidade: ing.unit || ing.unidade || 'unidade',
          }))
        : [],
      passos: Array.isArray(item.passos)
        ? item.passos.map((p: any) => p.text || p)
        : [],
      tempo: `${item.tempo} min`,
      porcoes: Number(item.porcoes) || 2,
      dicas: item.dicas
        ? Array.isArray(item.dicas)
          ? item.dicas
          : [item.dicas]
        : [],
      videoUrl: formatarVideoUrl(item.videoUrl),
    };

    navigation.navigate('Detalhes', {
      receita: receitaFormatada,
    });
  };

  const renderReceita = ({ item }: { item: any }) => {
    const receita = item.receita || item;

    const temImagem =
      receita.imagem &&
      typeof receita.imagem === 'string' &&
      receita.imagem.trim() !== '';

    const imagemValida =
      temImagem && !imagensComErro[receita.id]
        ? receita.imagem
        : null;

    return (
      <TouchableOpacity
        style={[
          styles.cardReceita,
          {
            backgroundColor: isDark ? '#16251C' : '#FFFFFF',
            borderColor: isDark ? '#2A3C30' : '#EFEBE4',
          },
        ]}
        activeOpacity={0.85}
        onPress={() => abrirReceita(receita)}
      >
        {imagemValida ? (
          <Image
            source={{ uri: imagemValida }}
            style={styles.imagemReceita}
            onError={() => {
              setImagensComErro((prev) => ({
                ...prev,
                [receita.id]: true,
              }));
            }}
          />
        ) : (
          <View
            style={[
              styles.imagemPlaceholder,
              {
                backgroundColor: isDark ? '#1A2E22' : '#EEE5D8',
              },
            ]}
          >
            <Feather name="image" size={24} color="#6B8C6B" />
          </View>
        )}

        <View style={styles.infoReceita}>
          <Text
            style={[
              styles.tituloReceita,
              { color: isDark ? '#E0E7E1' : '#2C2016' },
            ]}
            numberOfLines={1}
          >
            {receita.titulo}
          </Text>

          <Text
            style={[
              styles.detalhesReceita,
              { color: isDark ? '#94A398' : '#7A685B' },
            ]}
            numberOfLines={1}
          >
            ⏱ {receita.tempo} min • 🍽 {receita.porcoes} porções
          </Text>
        </View>

        <Ionicons
          name="chevron-forward"
          size={20}
          color={isDark ? '#94A398' : '#A8998D'}
        />
      </TouchableOpacity>
    );
  };

  const renderColecao = ({ item }: { item: Colecao }) => {
    const quantidade = item.receitas?.length || 0;
    const estaExcluindo = excluindoId === item.id;

    return (
      <View
        style={[
          styles.cardColecao,
          {
            backgroundColor: isDark ? '#16251C' : '#FFFFFF',
            borderColor: isDark ? '#2A3C30' : '#EFEBE4',
          },
        ]}
      >
        <TouchableOpacity
          style={styles.areaColecao}
          activeOpacity={0.85}
          onPress={() => setColecaoSelecionada(item)}
        >
          <View
            style={[
              styles.iconeColecao,
              {
                backgroundColor: isDark ? '#263D2D' : '#F0EAE1',
              },
            ]}
          >
            <Text style={styles.emojiColecao}>
              {item.icone || '📁'}
            </Text>
          </View>

          <View style={styles.infoColecao}>
            <Text
              style={[
                styles.nomeColecao,
                { color: isDark ? '#E0E7E1' : '#2C2016' },
              ]}
              numberOfLines={1}
            >
              {item.nome}
            </Text>

            <Text
              style={[
                styles.quantidadeColecao,
                { color: isDark ? '#94A398' : '#8A7B70' },
              ]}
            >
              {quantidade}{' '}
              {quantidade === 1 ? 'receita salva' : 'receitas salvas'}
            </Text>
          </View>
        </TouchableOpacity>

        <View style={styles.acoesColecao}>
          <TouchableOpacity
            style={styles.botaoAcao}
            onPress={() => abrirEdicao(item)}
            accessibilityLabel={`Renomear coleção ${item.nome}`}
          >
            <Feather
              name="edit-2"
              size={18}
              color={isDark ? '#A2BDA8' : '#557A5B'}
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.botaoAcao}
            onPress={() => confirmarExclusao(item)}
            disabled={estaExcluindo}
            accessibilityLabel={`Excluir coleção ${item.nome}`}
          >
            {estaExcluindo ? (
              <ActivityIndicator size="small" color="#C46B3E" />
            ) : (
              <Feather name="trash-2" size={18} color="#C46B3E" />
            )}
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const receitasDaColecao = colecaoSelecionada?.receitas || [];

  return (
    <SafeAreaView
      style={[
        styles.container,
        { backgroundColor: isDark ? '#0D1912' : '#FAF8F5' },
      ]}
    >
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      <View
        style={[
          styles.header,
          { borderBottomColor: isDark ? '#1A2B20' : '#EFEBE4' },
        ]}
      >
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => {
            if (colecaoSelecionada) {
              setColecaoSelecionada(null);
            } else {
              navigation.goBack();
            }
          }}
        >
          <Ionicons
            name="arrow-back"
            size={22}
            color={isDark ? '#E0E7E1' : '#2C2016'}
          />
        </TouchableOpacity>

        <Text
          style={[
            styles.headerTitle,
            { color: isDark ? '#E0E7E1' : '#2C2016' },
          ]}
          numberOfLines={1}
        >
          {colecaoSelecionada
            ? `${colecaoSelecionada.icone || '📁'} ${colecaoSelecionada.nome}`
            : 'Minhas Coleções'}
        </Text>

        {colecaoSelecionada ? (
          <View style={styles.headerAcoes}>
            <TouchableOpacity
              style={styles.botaoAcao}
              onPress={() => abrirEdicao(colecaoSelecionada)}
              accessibilityLabel="Renomear coleção"
            >
              <Feather
                name="edit-2"
                size={18}
                color={isDark ? '#A2BDA8' : '#557A5B'}
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.botaoAcao}
              onPress={() => confirmarExclusao(colecaoSelecionada)}
              accessibilityLabel="Excluir coleção"
            >
              <Feather name="trash-2" size={18} color="#C46B3E" />
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.headerRight} />
        )}
      </View>

      {loading && !refreshing ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#6B8C6B" />
        </View>
      ) : erro ? (
        <View style={styles.centerContainer}>
          <Text style={styles.textoErro}>{erro}</Text>

          <TouchableOpacity
            style={styles.botaoTentarNovamente}
            onPress={carregarColecoes}
          >
            <Text style={styles.textoBotao}>Tentar novamente</Text>
          </TouchableOpacity>
        </View>
      ) : colecaoSelecionada ? (
        <FlatList
          data={receitasDaColecao}
          keyExtractor={(item, index) =>
            String(item.receita?.id || item.receitaId || index)
          }
          renderItem={renderReceita}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor="#6B8C6B"
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons
                name="book-outline"
                size={60}
                color={isDark ? '#3A4D40' : '#C4B7A6'}
              />

              <Text
                style={[
                  styles.emptyTitle,
                  { color: isDark ? '#E0E7E1' : '#5C4E43' },
                ]}
              >
                Nenhuma receita nesta coleção
              </Text>

              <Text
                style={[
                  styles.emptySubtitle,
                  { color: isDark ? '#94A398' : '#8A7B70' },
                ]}
              >
                As receitas que você adicionar a esta coleção aparecerão aqui.
              </Text>
            </View>
          }
        />
      ) : (
        <FlatList
          data={colecoes}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderColecao}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor="#6B8C6B"
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons
                name="folder-open-outline"
                size={60}
                color={isDark ? '#3A4D40' : '#C4B7A6'}
              />

              <Text
                style={[
                  styles.emptyTitle,
                  { color: isDark ? '#E0E7E1' : '#5C4E43' },
                ]}
              >
                Nenhuma coleção criada
              </Text>

              <Text
                style={[
                  styles.emptySubtitle,
                  { color: isDark ? '#94A398' : '#8A7B70' },
                ]}
              >
                Crie uma coleção ao cadastrar uma receita para organizar suas receitas favoritas.
              </Text>
            </View>
          }
        />
      )}

      <Modal
        visible={modalEdicaoVisivel}
        transparent
        animationType="fade"
        onRequestClose={fecharEdicao}
      >
        <KeyboardAvoidingView
          style={styles.overlayModal}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View
            style={[
              styles.modalEdicao,
              {
                backgroundColor: isDark ? '#15251C' : '#FAF8F5',
              },
            ]}
          >
            <View style={styles.modalCabecalho}>
              <Text
                style={[
                  styles.modalTitulo,
                  { color: isDark ? '#FAF6F0' : '#2C2016' },
                ]}
              >
                Editar coleção
              </Text>

              <TouchableOpacity
                onPress={fecharEdicao}
                disabled={salvando}
              >
                <Feather
                  name="x"
                  size={22}
                  color={isDark ? '#FAF6F0' : '#6B5744'}
                />
              </TouchableOpacity>
            </View>

            <Text
              style={[
                styles.label,
                { color: isDark ? '#A2B3A7' : '#8C7A6B' },
              ]}
            >
              NOME DA COLEÇÃO
            </Text>

            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: isDark ? '#0D1912' : '#FFFFFF',
                  borderColor: isDark ? '#2D4536' : '#DDD4C8',
                  color: isDark ? '#FAF6F0' : '#2C2016',
                },
              ]}
              value={nomeEditado}
              onChangeText={setNomeEditado}
              placeholder="Nome da coleção"
              placeholderTextColor={isDark ? '#55665D' : '#B8A898'}
              maxLength={50}
              editable={!salvando}
              autoFocus
            />

            <Text
              style={[
                styles.label,
                { color: isDark ? '#A2B3A7' : '#8C7A6B' },
              ]}
            >
              ÍCONE
            </Text>

            <View style={styles.gridIcones}>
              {ICONES_DISPONIVEIS.map((icone) => {
                const ativo = iconeEditado === icone;

                return (
                  <TouchableOpacity
                    key={icone}
                    style={[
                      styles.chipIcone,
                      {
                        backgroundColor: ativo
                          ? isDark ? '#263F2D' : '#EEF5EE'
                          : isDark ? '#0D1912' : '#FFFFFF',
                        borderColor: ativo
                          ? '#6B8C6B'
                          : isDark ? '#2D4536' : '#DDD4C8',
                      },
                    ]}
                    onPress={() => setIconeEditado(icone)}
                    disabled={salvando}
                  >
                    <Text style={{ fontSize: 21 }}>{icone}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.acoesModal}>
              <TouchableOpacity
                style={[
                  styles.botaoCancelar,
                  { borderColor: isDark ? '#3E5446' : '#DDD4C8' },
                ]}
                onPress={fecharEdicao}
                disabled={salvando}
              >
                <Text
                  style={[
                    styles.textoCancelar,
                    { color: isDark ? '#FAF6F0' : '#6B5744' },
                  ]}
                >
                  Cancelar
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.botaoConfirmar,
                  (!nomeEditado.trim() || salvando) &&
                    styles.botaoDesabilitado,
                ]}
                onPress={salvarEdicao}
                disabled={!nomeEditado.trim() || salvando}
              >
                {salvando ? (
                  <ActivityIndicator color="#FAF6F0" />
                ) : (
                  <Text style={styles.textoConfirmar}>Salvar</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  backButton: {
    padding: 4,
    width: 36,
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 18,
    fontWeight: 'bold',
  },
  headerRight: {
    width: 36,
  },
  headerAcoes: {
    width: 72,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  listContent: {
    padding: 20,
    gap: 14,
    flexGrow: 1,
  },
  cardColecao: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
  areaColecao: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 0,
  },
  iconeColecao: {
    width: 54,
    height: 54,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiColecao: {
    fontSize: 27,
  },
  infoColecao: {
    flex: 1,
    marginLeft: 14,
    marginRight: 8,
  },
  nomeColecao: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  quantidadeColecao: {
    fontSize: 13,
    marginTop: 4,
  },
  acoesColecao: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  botaoAcao: {
    width: 36,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardReceita: {
    flexDirection: 'row',
    borderRadius: 16,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
  imagemReceita: {
    width: 64,
    height: 64,
    borderRadius: 12,
    backgroundColor: '#EAE6DF',
    resizeMode: 'cover',
  },
  imagemPlaceholder: {
    width: 64,
    height: 64,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoReceita: {
    flex: 1,
    marginLeft: 14,
    marginRight: 8,
  },
  tituloReceita: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  detalhesReceita: {
    fontSize: 13,
    marginTop: 4,
  },
  textoErro: {
    color: '#C46B3E',
    textAlign: 'center',
    marginBottom: 12,
    fontWeight: '600',
  },
  botaoTentarNovamente: {
    backgroundColor: '#2E4A2E',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  textoBotao: {
    color: '#FAF6F0',
    fontWeight: 'bold',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
    marginTop: 60,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 16,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
  overlayModal: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 24,
  },
  modalEdicao: {
    borderRadius: 20,
    padding: 20,
  },
  modalCabecalho: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  modalTitulo: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  label: {
    fontSize: 11,
    fontWeight: 'bold',
    marginBottom: 6,
    textTransform: 'uppercase',
  },
  input: {
    borderWidth: 1.3,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    marginBottom: 18,
  },
  gridIcones: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 22,
  },
  chipIcone: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1.3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acoesModal: {
    flexDirection: 'row',
    gap: 10,
  },
  botaoCancelar: {
    flex: 1,
    borderWidth: 1.3,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  textoCancelar: {
    fontSize: 14,
    fontWeight: '600',
  },
  botaoConfirmar: {
    flex: 1,
    backgroundColor: '#2E4A2E',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botaoDesabilitado: {
    opacity: 0.45,
  },
  textoConfirmar: {
    color: '#FAF6F0',
    fontSize: 14,
    fontWeight: 'bold',
  },
});
