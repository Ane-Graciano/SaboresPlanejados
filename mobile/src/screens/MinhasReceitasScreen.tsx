import React, { useState, useCallback } from 'react';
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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { listarReceitasUsuario, excluirReceitaUsuario } from '../services/receitaUsuarioService';

interface MinhasReceitasScreenProps {
  navigation: any;
  route?: any;
  tema?: 'light' | 'dark';
}

export default function MinhasReceitasScreen({
  navigation,
  tema = 'dark',
}: MinhasReceitasScreenProps) {
  const isDark = tema === 'dark';

  const [receitas, setReceitas] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [erro, setErro] = useState('');
  const [imagensComErro, setImagensComErro] = useState<{ [key: string]: boolean }>({});

  const carregarReceitas = async () => {
    try {
      setErro('');
      const dados = await listarReceitasUsuario();
      setReceitas(dados);
    } catch (err: any) {
      console.error(err);
      setErro(err.message || 'Erro ao carregar receitas.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      carregarReceitas();
    }, [])
  );

  const onRefresh = () => {
    setRefreshing(true);
    carregarReceitas();
  };

  const handleExcluir = async (id: string) => {
    try {
      await excluirReceitaUsuario(id);
      setReceitas(prev => prev.filter(r => r.id !== id));
    } catch (err: any) {
      alert(err.message || 'Erro ao excluir receita.');
    }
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

  const renderItem = ({ item }: { item: any }) => {
    const temImagemNoBanco = item.imagem && typeof item.imagem === 'string' && item.imagem.trim() !== '';
    const imagemValida = temImagemNoBanco && !imagensComErro[item.id] ? item.imagem : null;

    const receitaFormatada = {
      ...item,
      imagem: imagemValida,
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
        ? (Array.isArray(item.dicas) ? item.dicas : [item.dicas])
        : [],
      videoUrl: formatarVideoUrl(item.videoUrl),
    };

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
        onPress={() => navigation.navigate('Detalhes', { receita: receitaFormatada })}
      >
        {imagemValida ? (
          <Image
            source={{ uri: imagemValida }}
            style={styles.imagemReceita}
            onError={() => {
              // Se o cache local expirar, exibe o placeholder automaticamente sem quebrar o app
              setImagensComErro(prev => ({ ...prev, [item.id]: true }));
            }}
          />
        ) : (
          <View style={[styles.imagemPlaceholder, { backgroundColor: isDark ? '#1A2E22' : '#EEE5D8' }]}>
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
            {item.titulo}
          </Text>
          <Text
            style={[
              styles.detalhesReceita,
              { color: isDark ? '#94A398' : '#7A685B' },
            ]}
            numberOfLines={1}
          >
            ⏱ {item.tempo} min • 🍽 {item.porcoes} porções • {item.dificuldade || 'Fácil'}
          </Text>
        </View>

        {/* Botão de Editar (Lápis) */}
        <TouchableOpacity
          onPress={() => navigation.navigate('CreateRecipe', { receitaParaEditar: item })}
          style={styles.botaoAcaoCard}
          activeOpacity={0.7}
        >
          <Feather name="edit-2" size={16} color={isDark ? '#A2B3A7' : '#5C4E43'} />
        </TouchableOpacity>

        {/* Botão de Excluir (Lixeira) */}
        <TouchableOpacity
          onPress={() => handleExcluir(item.id)}
          style={[styles.botaoAcaoCard, { marginLeft: 6 }]}
          activeOpacity={0.7}
        >
          <Feather name="trash-2" size={18} color="#C46B3E" />
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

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
          onPress={() => navigation.goBack()}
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
        >
          Minhas Receitas
        </Text>

        <TouchableOpacity
          onPress={() => navigation.navigate('CreateRecipe')}
          style={styles.botaoAdicionarHeader}
        >
          <Feather name="plus" size={18} color="#FAF6F0" />
        </TouchableOpacity>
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
            onPress={carregarReceitas}
          >
            <Text style={{ color: '#FAF6F0', fontWeight: 'bold' }}>
              Tentar novamente
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={receitas}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderItem}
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
                Nenhuma receita criada
              </Text>
              <Text
                style={[
                  styles.emptySubtitle,
                  { color: isDark ? '#94A398' : '#8A7B70' },
                ]}
              >
                Crie sua primeira receita personalizada através do menu de perfil.
              </Text>
            </View>
          }
        />
      )}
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
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  botaoAdicionarHeader: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#2E4A2E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  listContent: {
    padding: 20,
    gap: 14,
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
  botaoAcaoCard: {
    padding: 8,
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
  },
  emptySubtitle: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
});