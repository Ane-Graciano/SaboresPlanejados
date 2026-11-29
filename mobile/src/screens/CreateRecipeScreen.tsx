import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Image,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as FileSystem from 'expo-file-system/legacy';
import { RecipeSection } from '../components/RecipeSection';
import { ModalGerenciarColecoes } from '../components/ModalGerenciarColecoes';
import {
  listarColecoesUsuario,
  criarColecaoUsuario,
} from '../services/colecaoService';
import {
  criarReceitaUsuario,
  atualizarReceitaUsuario,
} from '../services/receitaUsuarioService';
import * as ImagePicker from 'expo-image-picker';
import { enviarImagemReceita } from '../services/firebaseStorageService';

type ThemeType = 'light' | 'dark';

interface Ingredient {
  id: number;
  name: string;
  qty: string;
  unit: string;
}

interface Colecao {
  id: string;
  nome: string;
  icone?: string;
}

interface Step {
  id: number;
  text: string;
}

const DIFFICULTIES = ['Fácil', 'Médio', 'Difícil'];

let nextId = 1;

export default function CreateRecipeScreen({
  navigation,
  route,
  tema = 'dark',
}: {
  navigation: any;
  route?: any;
  tema?: ThemeType;
}) {
  const insets = useSafeAreaInsets();
  const isDark = tema === 'dark';

  const receitaEdicao = route?.params?.receitaParaEditar;
  const isEditMode = !!receitaEdicao;

  const [photo, setPhoto] = useState<string | null>(
    receitaEdicao?.imagem || null
  );

  const [gallery, setGallery] = useState<string[]>(
    receitaEdicao?.imagens || []
  );

  const [name, setName] = useState(receitaEdicao?.titulo || '');
  const [description, setDescription] = useState(receitaEdicao?.descricao || '');
  const [time, setTime] = useState(
    receitaEdicao?.tempo ? String(receitaEdicao.tempo) : ''
  );
  const [servings, setServings] = useState(
    receitaEdicao?.porcoes ? String(receitaEdicao.porcoes) : ''
  );
  const [difficulty, setDifficulty] = useState(
    receitaEdicao?.dificuldade || 'Fácil'
  );
  const [category, setCategory] = useState(
    receitaEdicao?.categoria || 'Outro'
  );

  const [chef, setChef] = useState(receitaEdicao?.chef || '');
  const [culinaria, setCulinaria] = useState(receitaEdicao?.culinaria || '');
  const [videoUrl, setVideoUrl] = useState(receitaEdicao?.videoUrl || '');
  const [calorias, setCalorias] = useState(receitaEdicao?.calorias || '');
  const [proteinas, setProteinas] = useState(receitaEdicao?.proteinas || '');
  const [carboidratos, setCarboidratos] = useState(
    receitaEdicao?.carboidratos || ''
  );
  const [gorduras, setGorduras] = useState(receitaEdicao?.gorduras || '');
  const [fibra, setFibra] = useState(receitaEdicao?.fibra || '');
  const [sodio, setSodio] = useState(receitaEdicao?.sodio || '');

  const [ingredients, setIngredients] = useState<Ingredient[]>(
    receitaEdicao?.ingredientes
      ? receitaEdicao.ingredientes.map((ing: any, idx: number) => ({
        id: idx + 1,
        name: ing.name || ing.nome || '',
        qty: String(ing.qty || ing.quantidade || ''),
        unit: ing.unit || ing.unidade || 'g',
      }))
      : []
  );

  const [steps, setSteps] = useState<Step[]>(
    receitaEdicao?.passos
      ? receitaEdicao.passos.map((p: any, idx: number) => ({
        id: idx + 1,
        text: typeof p === 'string' ? p : p.text || '',
      }))
      : []
  );

  const [tips, setTips] = useState(receitaEdicao?.dicas || '');
  const [story, setStory] = useState(receitaEdicao?.historia || '');
  const [isPublic, setIsPublic] = useState(
    receitaEdicao?.isPublic ?? true
  );
  const [colecaoId, setColecaoId] = useState(
    receitaEdicao?.colecoes?.[0]?.colecao?.id ||
    receitaEdicao?.colecoes?.[0]?.colecaoId ||
    ''
  );

  const [modalColecaoVisivel, setModalColecaoVisivel] = useState(false);
  const [colecoesUsuario, setColecoesUsuario] = useState<Colecao[]>([]);
  const [showPhotoMenu, setShowPhotoMenu] = useState(false);
  const [ingName, setIngName] = useState('');
  const [ingQty, setIngQty] = useState('');
  const [ingUnit, setIngUnit] = useState('g');
  const [stepText, setStepText] = useState('');


  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [apiError, setApiError] = useState('');

  // Validações
  useEffect(() => {
    let ativo = true;

    const carregarColecoes = async () => {
      try {
        const colecoes = await listarColecoesUsuario();

        if (ativo) {
          setColecoesUsuario(colecoes);
        }
      } catch (erro) {
        console.error('Erro ao carregar coleções:', erro);
      }
    };

    carregarColecoes();

    return () => {
      ativo = false;
    };
  }, []);
  const nameError =
    submitted && !name.trim() ? 'Nome da receita é obrigatório' : '';

  const timeError =
    submitted && (!time || Number(time) <= 0)
      ? 'Informe um tempo válido'
      : '';

  const servingsError =
    submitted && (!servings || Number(servings) <= 0)
      ? 'Informe as porções'
      : '';

  const ingredientsError =
    submitted && ingredients.length === 0
      ? 'Adicione pelo menos um ingrediente'
      : '';

  const stepsError =
    submitted && steps.length === 0
      ? 'Adicione pelo menos uma etapa de preparo'
      : '';

  const hasErrors =
    !name.trim() ||
    !time ||
    Number(time) <= 0 ||
    !servings ||
    Number(servings) <= 0 ||
    ingredients.length === 0 ||
    steps.length === 0;

  // Copia a imagem temporária para o armazenamento permanente do aplicativo.
  const salvarImagemNoDispositivo = async (
    uri: string
  ): Promise<string> => {
    if (uri.startsWith('https://') || uri.startsWith('http://')) {
      return uri;
    }

    const diretorio = FileSystem.documentDirectory;

    if (!diretorio) {
      throw new Error(
        'Não foi possível acessar o armazenamento do aplicativo.'
      );
    }

    const extensao =
      uri.split('?')[0].split('.').pop()?.toLowerCase() || 'jpg';

    const nomeArquivo = `receita-${Date.now()}-${Math.random()
      .toString(36)
      .substring(2, 9)}.${extensao}`;

    const novoCaminho = `${diretorio}${nomeArquivo}`;

    await FileSystem.copyAsync({
      from: uri,
      to: novoCaminho,
    });

    return novoCaminho;
  };

  const addIngredient = () => {
    if (!ingName.trim()) return;

    setIngredients(prev => [
      ...prev,
      {
        id: nextId++,
        name: ingName.trim(),
        qty: ingQty,
        unit: ingUnit,
      },
    ]);

    setIngName('');
    setIngQty('');
    setIngUnit('g');
  };

  const removeIngredient = (id: number) => {
    setIngredients(prev => prev.filter(i => i.id !== id));
  };

  const addStep = () => {
    if (!stepText.trim()) return;

    setSteps(prev => [
      ...prev,
      {
        id: nextId++,
        text: stepText.trim(),
      },
    ]);

    setStepText('');
  };

  const removeStep = (id: number) => {
    setSteps(prev => prev.filter(s => s.id !== id));
  };



  const handleEscolherFoto = async (tipo: 'camera' | 'galeria') => {
    setShowPhotoMenu(false);

    try {
      const permissao =
        tipo === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permissao.granted) {
        alert('Precisamos de permissão para acessar a câmera ou galeria!');
        return;
      }

      const resultado =
        tipo === 'camera'
          ? await ImagePicker.launchCameraAsync({
            mediaTypes: ['images'],
            quality: 0.8,
          })
          : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            quality: 0.8,
            allowsEditing: false,
          });

      if (resultado.canceled || !resultado.assets?.length) {
        return;
      }

      const imagemSelecionada = resultado.assets[0].uri;

      const uriPermanente =
        await salvarImagemNoDispositivo(imagemSelecionada);

      setPhoto(uriPermanente);
    } catch (erro) {
      console.error('Erro ao selecionar foto de capa:', erro);
      alert('Não foi possível selecionar a imagem. Tente novamente.');
    }
  };


  // Seleção de fotos adicionais.
  const handleAdicionarFotoGaleria = async () => {
    const permissao =
      await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permissao.granted) {
      alert('Precisamos de permissão para acessar a galeria!');
      return;
    }

    try {
      const resultado = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.8,
        allowsMultipleSelection: true,
      });

      if (!resultado.canceled && resultado.assets?.length > 0) {
        const novasUris = await Promise.all(
          resultado.assets.map(asset =>
            salvarImagemNoDispositivo(asset.uri)
          )
        );

        setGallery(prev => [...prev, ...novasUris]);
      }
    } catch (erro) {
      console.error('Erro ao salvar fotos da galeria:', erro);
      alert('Não foi possível armazenar as imagens selecionadas.');
    }
  };

  const handleRemoverFotoGaleria = (indexToRemove: number) => {
    setGallery(prev =>
      prev.filter((_, idx) => idx !== indexToRemove)
    );
  };

  // Salva a receita e envia as imagens ao Firebase Storage.
  const handleSave = async () => {
    setSubmitted(true);

    if (hasErrors) return;

    setLoading(true);
    setApiError('');

    try {
      const imagemPermanente = photo
        ? await enviarImagemReceita(photo)
        : null;

      const imagensPermanentes = await Promise.all(
        gallery.map(uri => enviarImagemReceita(uri))
      );

      const payload = {
        titulo: name.trim(),
        descricao: description,
        tempo: Number(time),
        porcoes: Number(servings),
        dificuldade: difficulty,
        categoria: category,
        chef: chef.trim() || undefined,
        culinaria: culinaria.trim() || undefined,

        imagem: imagemPermanente,
        imagens: imagensPermanentes,

        videoUrl: videoUrl.trim() || undefined,
        calorias: calorias.trim() || undefined,
        proteinas: proteinas.trim() || undefined,
        carboidratos: carboidratos.trim() || undefined,
        gorduras: gorduras.trim() || undefined,
        fibra: fibra.trim() || undefined,
        sodio: sodio.trim() || undefined,

        ingredientes: ingredients.map(i => ({
          name: i.name,
          qty: i.qty,
          unit: i.unit,
        })),

        passos: steps.map((s, index) => ({
          id: index + 1,
          text: s.text,
        })),

        dicas: tips,
        historia: story,
        isPublic,
        colecaoId: colecaoId || null,
      };

      if (isEditMode) {
        await atualizarReceitaUsuario(receitaEdicao.id, payload);
      } else {
        await criarReceitaUsuario(payload);
      }

      setSaved(true);
    } catch (err: any) {
      console.error('Erro ao salvar receita:', err);
      console.error('Detalhes do erro:', JSON.stringify(err, null, 2));

      setApiError(
        err?.message ||
        err?.code ||
        'Erro ao salvar receita no servidor.'
      );
    } finally {
      setLoading(false);
    }

  };

  if (saved) {
    return (
      <View
        style={[
          styles.containerSucesso,
          {
            backgroundColor: isDark ? '#15251C' : '#FAF8F5',
            paddingTop: insets.top,
          },
        ]}
      >
        <View style={styles.cardSucesso}>
          <View
            style={[
              styles.iconeSucessoBox,
              { backgroundColor: isDark ? '#263F2D' : '#EEF5EE' },
            ]}
          >
            <Feather name="check-circle" size={48} color="#6B8C6B" />
          </View>

          <Text
            style={[
              styles.tituloSucesso,
              { color: isDark ? '#FAF6F0' : '#2C2016' },
            ]}
          >
            Receita salva!
          </Text>

          <Text
            style={[
              styles.descSucesso,
              { color: isDark ? '#A2B3A7' : '#8C7A6B' },
            ]}
          >
            "{name}" foi adicionada com sucesso.
          </Text>

          <TouchableOpacity
            style={styles.botaoPrincipal}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.textoBotaoPrincipal}>
              Ver minhas receitas
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: isDark ? '#15251C' : '#FAF8F5',
          paddingTop: insets.top,
        },
      ]}
    >
      {/* Top bar */}
      <View style={styles.topBar}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={[
            styles.botaoVoltar,
            {
              backgroundColor: isDark ? '#0D1912' : '#FFFFFF',
              borderColor: isDark ? '#2D4536' : '#DDD4C8',
            },
          ]}
        >
          <Feather
            name="arrow-left"
            size={20}
            color={isDark ? '#FAF6F0' : '#2C2016'}
          />
        </TouchableOpacity>

        <Text
          style={[
            styles.topTitle,
            { color: isDark ? '#FAF6F0' : '#2C2016' },
          ]}
        >
          {isEditMode ? 'Editar receita' : 'Criar receita'}
        </Text>

        <TouchableOpacity
          onPress={() => setModalColecaoVisivel(true)}
          style={[
            styles.botaoColecaoHeader,
            { backgroundColor: isDark ? '#263F2D' : '#EEF5EE' },
          ]}
        >
          <Feather name="folder" size={18} color="#6B8C6B" />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollArea}
        showsVerticalScrollIndicator={false}
      >
        {/* Foto principal da receita */}
        <Text
          style={[
            styles.label,
            {
              color: isDark ? '#A2B3A7' : '#8C7A6B',
              marginBottom: 6,
            },
          ]}
        >
          FOTO DE CAPA
        </Text>

        <TouchableOpacity
          style={[
            styles.photoBox,
            {
              backgroundColor: isDark ? '#0D1912' : '#FFFFFF',
              borderColor: isDark ? '#2D4536' : '#DDD4C8',
            },
          ]}
          onPress={() => setShowPhotoMenu(true)}
        >
          {photo ? (
            <Image
              source={{ uri: photo }}
              style={styles.imagemPreview}
            />
          ) : (
            <>
              <Feather
                name="camera"
                size={28}
                color={isDark ? '#A2B3A7' : '#8C7A6B'}
              />
              <Text
                style={[
                  styles.photoText,
                  { color: isDark ? '#A2B3A7' : '#8C7A6B' },
                ]}
              >
                Adicionar foto de capa
              </Text>
            </>
          )}
        </TouchableOpacity>

        {/* Galeria de fotos adicionais */}
        <Text
          style={[
            styles.label,
            {
              color: isDark ? '#A2B3A7' : '#8C7A6B',
              marginBottom: 6,
            },
          ]}
        >
          GALERIA DE FOTOS ADICIONAIS
        </Text>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginBottom: 24 }}
        >
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {gallery.map((uri, index) => (
              <View
                key={index}
                style={styles.galeriaItemContainer}
              >
                <Image
                  source={{ uri }}
                  style={styles.galeriaMiniatura}
                />

                <TouchableOpacity
                  style={styles.botaoRemoverFotoGaleria}
                  onPress={() => handleRemoverFotoGaleria(index)}
                >
                  <Feather name="x" size={14} color="#FFF" />
                </TouchableOpacity>
              </View>
            ))}

            <TouchableOpacity
              style={[
                styles.botaoAdicionarGaleria,
                {
                  backgroundColor: isDark ? '#0D1912' : '#FFFFFF',
                  borderColor: isDark ? '#2D4536' : '#DDD4C8',
                },
              ]}
              onPress={handleAdicionarFotoGaleria}
            >
              <Feather name="plus" size={24} color="#6B8C6B" />
              <Text
                style={{
                  fontSize: 11,
                  color: isDark ? '#A2B3A7' : '#8C7A6B',
                  marginTop: 4,
                  fontWeight: '600',
                }}
              >
                Adicionar
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>

        {/* Informações básicas */}
        <RecipeSection
          titulo="Informações básicas"
          obrigatorio
          tema={tema}
          erro={nameError}
        >
          <Text
            style={[
              styles.label,
              { color: isDark ? '#A2B3A7' : '#8C7A6B' },
            ]}
          >
            NOME DA RECEITA
          </Text>

          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: isDark ? '#0D1912' : '#FFFFFF',
                borderColor: nameError
                  ? '#C46B3E'
                  : isDark
                    ? '#2D4536'
                    : '#DDD4C8',
                color: isDark ? '#FAF6F0' : '#2C2016',
              },
            ]}
            placeholder="Ex: Risoto de cogumelos"
            placeholderTextColor={isDark ? '#55665D' : '#B8A898'}
            value={name}
            onChangeText={setName}
          />

          <Text
            style={[
              styles.label,
              { color: isDark ? '#A2B3A7' : '#8C7A6B' },
            ]}
          >
            DESCRIÇÃO
          </Text>

          <TextInput
            style={[
              styles.inputArea,
              {
                backgroundColor: isDark ? '#0D1912' : '#FFFFFF',
                borderColor: isDark ? '#2D4536' : '#DDD4C8',
                color: isDark ? '#FAF6F0' : '#2C2016',
              },
            ]}
            placeholder="Breve descrição da receita..."
            placeholderTextColor={isDark ? '#55665D' : '#B8A898'}
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={2}
          />

          <View style={styles.linhaDupla}>
            <View style={{ flex: 1 }}>
              <Text
                style={[
                  styles.label,
                  { color: isDark ? '#A2B3A7' : '#8C7A6B' },
                ]}
              >
                TEMPO (MIN)
              </Text>

              <TextInput
                style={[
                  styles.input,
                  {
                    textAlign: 'center',
                    backgroundColor: isDark ? '#0D1912' : '#FFFFFF',
                    borderColor: timeError
                      ? '#C46B3E'
                      : isDark
                        ? '#2D4536'
                        : '#DDD4C8',
                    color: isDark ? '#FAF6F0' : '#2C2016',
                  },
                ]}
                placeholder="30"
                placeholderTextColor={isDark ? '#55665D' : '#B8A898'}
                keyboardType="numeric"
                value={time}
                onChangeText={setTime}
              />

              {timeError ? (
                <Text style={styles.textoErroPequeno}>
                  {timeError}
                </Text>
              ) : null}
            </View>

            <View style={{ flex: 1 }}>
              <Text
                style={[
                  styles.label,
                  { color: isDark ? '#A2B3A7' : '#8C7A6B' },
                ]}
              >
                PORÇÕES
              </Text>

              <TextInput
                style={[
                  styles.input,
                  {
                    textAlign: 'center',
                    backgroundColor: isDark ? '#0D1912' : '#FFFFFF',
                    borderColor: servingsError
                      ? '#C46B3E'
                      : isDark
                        ? '#2D4536'
                        : '#DDD4C8',
                    color: isDark ? '#FAF6F0' : '#2C2016',
                  },
                ]}
                placeholder="4"
                placeholderTextColor={isDark ? '#55665D' : '#B8A898'}
                keyboardType="numeric"
                value={servings}
                onChangeText={setServings}
              />

              {servingsError ? (
                <Text style={styles.textoErroPequeno}>
                  {servingsError}
                </Text>
              ) : null}
            </View>
          </View>

          {/* Dificuldade */}
          <Text
            style={[
              styles.label,
              { color: isDark ? '#A2B3A7' : '#8C7A6B' },
            ]}
          >
            DIFICULDADE
          </Text>

          <View style={styles.chipsRow}>
            {DIFFICULTIES.map(d => (
              <TouchableOpacity
                key={d}
                onPress={() => setDifficulty(d)}
                style={[
                  styles.chipOpcao,
                  {
                    backgroundColor:
                      difficulty === d
                        ? '#2E4A2E'
                        : isDark
                          ? '#0D1912'
                          : '#FFFFFF',
                    borderColor:
                      difficulty === d
                        ? '#2E4A2E'
                        : isDark
                          ? '#2D4536'
                          : '#DDD4C8',
                  },
                ]}
              >
                <Text
                  style={{
                    color:
                      difficulty === d
                        ? '#FAF6F0'
                        : isDark
                          ? '#FAF6F0'
                          : '#2C2016',
                    fontWeight: '600',
                  }}
                >
                  {d}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </RecipeSection>

        {/* Ingredientes */}
        <RecipeSection
          titulo="Ingredientes"
          obrigatorio
          tema={tema}
          erro={ingredientsError}
        >
          {ingredients.map(ing => (
            <View
              key={ing.id}
              style={[
                styles.itemListaCard,
                {
                  backgroundColor: isDark ? '#0D1912' : '#FFFFFF',
                  borderColor: isDark ? '#2D4536' : '#DDD4C8',
                },
              ]}
            >
              <Text
                style={{
                  color: isDark ? '#FAF6F0' : '#2C2016',
                  flex: 1,
                }}
              >
                {ing.qty} {ing.unit} de {ing.name}
              </Text>

              <TouchableOpacity
                onPress={() => removeIngredient(ing.id)}
              >
                <Feather name="trash-2" size={16} color="#C46B3E" />
              </TouchableOpacity>
            </View>
          ))}

          <View
            style={[
              styles.miniFormCard,
              {
                backgroundColor: isDark ? '#0D1912' : '#FFFFFF',
                borderColor: isDark ? '#2D4536' : '#DDD4C8',
              },
            ]}
          >
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: isDark ? '#15251C' : '#FAF8F5',
                  borderColor: isDark ? '#2D4536' : '#DDD4C8',
                  color: isDark ? '#FAF6F0' : '#2C2016',
                  marginBottom: 8,
                },
              ]}
              placeholder="Nome do ingrediente"
              placeholderTextColor={isDark ? '#55665D' : '#B8A898'}
              value={ingName}
              onChangeText={setIngName}
            />

            <View
              style={{
                flexDirection: 'row',
                gap: 8,
                marginBottom: 8,
              }}
            >
              <TextInput
                style={[
                  styles.input,
                  {
                    flex: 1,
                    backgroundColor: isDark ? '#15251C' : '#FAF8F5',
                    borderColor: isDark ? '#2D4536' : '#DDD4C8',
                    color: isDark ? '#FAF6F0' : '#2C2016',
                    marginBottom: 0,
                  },
                ]}
                placeholder="Qtd"
                placeholderTextColor={isDark ? '#55665D' : '#B8A898'}
                value={ingQty}
                onChangeText={setIngQty}
              />

              <TextInput
                style={[
                  styles.input,
                  {
                    flex: 2,
                    backgroundColor: isDark ? '#15251C' : '#FAF8F5',
                    borderColor: isDark ? '#2D4536' : '#DDD4C8',
                    color: isDark ? '#FAF6F0' : '#2C2016',
                    marginBottom: 0,
                  },
                ]}
                placeholder="Unidade (ex: g, xícara)"
                placeholderTextColor={isDark ? '#55665D' : '#B8A898'}
                value={ingUnit}
                onChangeText={setIngUnit}
              />
            </View>

            <TouchableOpacity
              style={styles.botaoAdicionarItem}
              onPress={addIngredient}
            >
              <Feather name="plus" size={16} color="#FAF6F0" />
              <Text style={styles.textoBotaoAdicionar}>
                Adicionar ingrediente
              </Text>
            </TouchableOpacity>
          </View>
        </RecipeSection>

        {/* Modo de preparo */}
        <RecipeSection
          titulo="Modo de preparo"
          obrigatorio
          tema={tema}
          erro={stepsError}
        >
          {steps.map((s, idx) => (
            <View
              key={s.id}
              style={[
                styles.itemListaCard,
                {
                  backgroundColor: isDark ? '#0D1912' : '#FFFFFF',
                  borderColor: isDark ? '#2D4536' : '#DDD4C8',
                },
              ]}
            >
              <Text
                style={{
                  fontWeight: 'bold',
                  color: '#6B8C6B',
                  marginRight: 8,
                }}
              >
                {idx + 1}.
              </Text>

              <Text
                style={{
                  color: isDark ? '#FAF6F0' : '#2C2016',
                  flex: 1,
                }}
              >
                {s.text}
              </Text>

              <TouchableOpacity onPress={() => removeStep(s.id)}>
                <Feather name="trash-2" size={16} color="#C46B3E" />
              </TouchableOpacity>
            </View>
          ))}

          <View
            style={[
              styles.miniFormCard,
              {
                backgroundColor: isDark ? '#0D1912' : '#FFFFFF',
                borderColor: isDark ? '#2D4536' : '#DDD4C8',
              },
            ]}
          >
            <TextInput
              style={[
                styles.inputArea,
                {
                  backgroundColor: isDark ? '#15251C' : '#FAF8F5',
                  borderColor: isDark ? '#2D4536' : '#DDD4C8',
                  color: isDark ? '#FAF6F0' : '#2C2016',
                },
              ]}
              placeholder="Descreva esta etapa do preparo..."
              placeholderTextColor={isDark ? '#55665D' : '#B8A898'}
              value={stepText}
              onChangeText={setStepText}
              multiline
              numberOfLines={2}
            />

            <TouchableOpacity
              style={styles.botaoAdicionarItem}
              onPress={addStep}
            >
              <Feather name="plus" size={16} color="#FAF6F0" />
              <Text style={styles.textoBotaoAdicionar}>
                Adicionar etapa
              </Text>
            </TouchableOpacity>
          </View>
        </RecipeSection>

        {/* Detalhes adicionais e nutrição */}
        <RecipeSection
          titulo="Detalhes adicionais e Nutrição (Opcional)"
          tema={tema}
        >
          <Text
            style={[
              styles.label,
              { color: isDark ? '#A2B3A7' : '#8C7A6B' },
            ]}
          >
            CHEF / AUTOR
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
            placeholder="Ex: Ana Maria"
            placeholderTextColor={isDark ? '#55665D' : '#B8A898'}
            value={chef}
            onChangeText={setChef}
          />

          <Text
            style={[
              styles.label,
              { color: isDark ? '#A2B3A7' : '#8C7A6B' },
            ]}
          >
            CULINÁRIA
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
            placeholder="Ex: Italiana, Brasileira..."
            placeholderTextColor={isDark ? '#55665D' : '#B8A898'}
            value={culinaria}
            onChangeText={setCulinaria}
          />

          <Text
            style={[
              styles.label,
              { color: isDark ? '#A2B3A7' : '#8C7A6B' },
            ]}
          >
            LINK DO VÍDEO (URL)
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
            placeholder="https://..."
            placeholderTextColor={isDark ? '#55665D' : '#B8A898'}
            value={videoUrl}
            onChangeText={setVideoUrl}
          />

          <Text
            style={[
              styles.subSecaoTitulo,
              { color: isDark ? '#FAF6F0' : '#2C2016' },
            ]}
          >
            Informações Nutricionais
          </Text>

          <View style={styles.linhaDupla}>
            <View style={{ flex: 1 }}>
              <Text
                style={[
                  styles.label,
                  { color: isDark ? '#A2B3A7' : '#8C7A6B' },
                ]}
              >
                CALORIAS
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
                placeholder="250 kcal"
                placeholderTextColor={isDark ? '#55665D' : '#B8A898'}
                value={calorias}
                onChangeText={setCalorias}
              />
            </View>

            <View style={{ flex: 1 }}>
              <Text
                style={[
                  styles.label,
                  { color: isDark ? '#A2B3A7' : '#8C7A6B' },
                ]}
              >
                PROTEÍNAS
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
                placeholder="15g"
                placeholderTextColor={isDark ? '#55665D' : '#B8A898'}
                value={proteinas}
                onChangeText={setProteinas}
              />
            </View>
          </View>

          <View style={styles.linhaDupla}>
            <View style={{ flex: 1 }}>
              <Text
                style={[
                  styles.label,
                  { color: isDark ? '#A2B3A7' : '#8C7A6B' },
                ]}
              >
                CARBOIDRATOS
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
                placeholder="30g"
                placeholderTextColor={isDark ? '#55665D' : '#B8A898'}
                value={carboidratos}
                onChangeText={setCarboidratos}
              />
            </View>

            <View style={{ flex: 1 }}>
              <Text
                style={[
                  styles.label,
                  { color: isDark ? '#A2B3A7' : '#8C7A6B' },
                ]}
              >
                GORDURAS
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
                placeholder="8g"
                placeholderTextColor={isDark ? '#55665D' : '#B8A898'}
                value={gorduras}
                onChangeText={setGorduras}
              />
            </View>
          </View>

          <View style={styles.linhaDupla}>
            <View style={{ flex: 1 }}>
              <Text
                style={[
                  styles.label,
                  { color: isDark ? '#A2B3A7' : '#8C7A6B' },
                ]}
              >
                FIBRA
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
                placeholder="4g"
                placeholderTextColor={isDark ? '#55665D' : '#B8A898'}
                value={fibra}
                onChangeText={setFibra}
              />
            </View>

            <View style={{ flex: 1 }}>
              <Text
                style={[
                  styles.label,
                  { color: isDark ? '#A2B3A7' : '#8C7A6B' },
                ]}
              >
                SÓDIO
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
                placeholder="300mg"
                placeholderTextColor={isDark ? '#55665D' : '#B8A898'}
                value={sodio}
                onChangeText={setSodio}
              />
            </View>
          </View>

          <Text
            style={[
              styles.label,
              {
                color: isDark ? '#A2B3A7' : '#8C7A6B',
                marginTop: 8,
              },
            ]}
          >
            DICAS DO CHEF
          </Text>

          <TextInput
            style={[
              styles.inputArea,
              {
                backgroundColor: isDark ? '#0D1912' : '#FFFFFF',
                borderColor: isDark ? '#2D4536' : '#DDD4C8',
                color: isDark ? '#FAF6F0' : '#2C2016',
              },
            ]}
            placeholder="Dicas úteis para o preparo..."
            placeholderTextColor={isDark ? '#55665D' : '#B8A898'}
            value={tips}
            onChangeText={setTips}
            multiline
            numberOfLines={2}
          />

          <Text
            style={[
              styles.label,
              { color: isDark ? '#A2B3A7' : '#8C7A6B' },
            ]}
          >
            HISTÓRIA DA RECEITA
          </Text>

          <TextInput
            style={[
              styles.inputArea,
              {
                backgroundColor: isDark ? '#0D1912' : '#FFFFFF',
                borderColor: isDark ? '#2D4536' : '#DDD4C8',
                color: isDark ? '#FAF6F0' : '#2C2016',
              },
            ]}
            placeholder="De onde veio esta receita..."
            placeholderTextColor={isDark ? '#55665D' : '#B8A898'}
            value={story}
            onChangeText={setStory}
            multiline
            numberOfLines={2}
          />
        </RecipeSection>

        {/* Visibilidade e coleção */}
        <RecipeSection titulo="Visibilidade e Pastas" tema={tema}>
          <View
            style={{
              flexDirection: 'row',
              gap: 10,
              marginBottom: 14,
            }}
          >
            <TouchableOpacity
              style={[
                styles.botaoVisibilidade,
                {
                  backgroundColor: isPublic
                    ? isDark
                      ? '#263F2D'
                      : '#EEF5EE'
                    : isDark
                      ? '#0D1912'
                      : '#FFFFFF',
                  borderColor: isPublic
                    ? '#6B8C6B'
                    : isDark
                      ? '#2D4536'
                      : '#DDD4C8',
                },
              ]}
              onPress={() => setIsPublic(true)}
            >
              <Feather
                name="globe"
                size={18}
                color={isPublic ? '#6B8C6B' : '#8C7A6B'}
              />

              <Text
                style={{
                  color: isDark ? '#FAF6F0' : '#2C2016',
                  fontWeight: '600',
                  marginTop: 4,
                }}
              >
                Pública
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.botaoVisibilidade,
                {
                  backgroundColor: !isPublic
                    ? isDark
                      ? '#263F2D'
                      : '#EEF5EE'
                    : isDark
                      ? '#0D1912'
                      : '#FFFFFF',
                  borderColor: !isPublic
                    ? '#6B8C6B'
                    : isDark
                      ? '#2D4536'
                      : '#DDD4C8',
                },
              ]}
              onPress={() => setIsPublic(false)}
            >
              <Feather
                name="lock"
                size={18}
                color={!isPublic ? '#6B8C6B' : '#8C7A6B'}
              />

              <Text
                style={{
                  color: isDark ? '#FAF6F0' : '#2C2016',
                  fontWeight: '600',
                  marginTop: 4,
                }}
              >
                Privada
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[
              styles.seletorColecaoBotao,
              {
                backgroundColor: isDark ? '#0D1912' : '#FFFFFF',
                borderColor: isDark ? '#2D4536' : '#DDD4C8',
              },
            ]}
            onPress={() => setModalColecaoVisivel(true)}
          >
            <Feather name="folder" size={18} color="#6B8C6B" />

            <Text
              style={{
                color: isDark ? '#FAF6F0' : '#2C2016',
                flex: 1,
                marginLeft: 10,
                fontWeight: '500',
              }}
            >
              {colecaoId
                ? colecoesUsuario.find(col => col.id === colecaoId)?.nome ||
                'Coleção selecionada'
                : 'Geral (Sem pasta)'}
            </Text>

            <Feather
              name="chevron-right"
              size={18}
              color="#8C7A6B"
            />
          </TouchableOpacity>
        </RecipeSection>

        {apiError ? (
          <Text style={styles.textoErroGlobal}>{apiError}</Text>
        ) : null}

        {/* Botão de salvar */}
        <TouchableOpacity
          style={[
            styles.botaoPrincipal,
            {
              marginBottom: 40,
              opacity: loading ? 0.7 : 1,
            },
          ]}
          onPress={handleSave}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#FAF6F0" />
          ) : (
            <Text style={styles.textoBotaoPrincipal}>
              Salvar e publicar receita
            </Text>
          )}
        </TouchableOpacity>
      </ScrollView>

      {/* Modal de gerenciamento de coleções */}
      <ModalGerenciarColecoes
        visivel={modalColecaoVisivel}
        colecoes={colecoesUsuario}
        colecaoSelecionadaId={colecaoId}
        tema={tema}
        onFechar={() => setModalColecaoVisivel(false)}
        onCriarColecao={async (nome, icone) => {
          try {
            const novaColecao = await criarColecaoUsuario(nome, icone);

            setColecoesUsuario(prev => [...prev, novaColecao]);
            setColecaoId(novaColecao.id);
          } catch (erro: any) {
            console.error('Erro ao criar coleção:', erro);

            setApiError(
              erro?.message || 'Não foi possível criar a coleção.'
            );

            alert('Não foi possível criar a coleção. Tente novamente.');
          }
        }}
        onSelecionarColecao={id => setColecaoId(id)}
      />

      {/* Modal de escolha de foto */}
      {showPhotoMenu && (
        <View style={styles.modalOverlayFoto}>
          <View
            style={[
              styles.modalConteudoFoto,
              { backgroundColor: isDark ? '#15251C' : '#FFFFFF' },
            ]}
          >
            <Text
              style={[
                styles.modalTituloFoto,
                { color: isDark ? '#FAF6F0' : '#2C2016' },
              ]}
            >
              Adicionar foto
            </Text>

            <TouchableOpacity
              style={[
                styles.botaoOpcaoFoto,
                { backgroundColor: isDark ? '#0D1912' : '#F4EFEA' },
              ]}
              onPress={() => handleEscolherFoto('camera')}
            >
              <Feather name="camera" size={20} color="#6B8C6B" />

              <Text
                style={{
                  color: isDark ? '#FAF6F0' : '#2C2016',
                  fontWeight: '600',
                  marginLeft: 10,
                }}
              >
                Tirar foto com a câmera
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.botaoOpcaoFoto,
                { backgroundColor: isDark ? '#0D1912' : '#F4EFEA' },
              ]}
              onPress={() => handleEscolherFoto('galeria')}
            >
              <Feather name="image" size={20} color="#6B8C6B" />

              <Text
                style={{
                  color: isDark ? '#FAF6F0' : '#2C2016',
                  fontWeight: '600',
                  marginLeft: 10,
                }}
              >
                Escolher da galeria
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.botaoCancelarFoto}
              onPress={() => setShowPhotoMenu(false)}
            >
              <Text
                style={{
                  color: '#C46B3E',
                  fontWeight: 'bold',
                }}
              >
                Cancelar
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  topTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  botaoVoltar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1.3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botaoColecaoHeader: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollArea: {
    flex: 1,
    marginTop: 10,
  },
  photoBox: {
    height: 150,
    borderRadius: 16,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
    overflow: 'hidden',
  },
  imagemPreview: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  photoText: {
    fontSize: 13,
    marginTop: 6,
    fontWeight: '600',
  },
  galeriaItemContainer: {
    width: 90,
    height: 90,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  galeriaMiniatura: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  botaoRemoverFotoGaleria: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: 'rgba(196, 107, 62, 0.9)',
    borderRadius: 10,
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botaoAdicionarGaleria: {
    width: 90,
    height: 90,
    borderRadius: 12,
    borderWidth: 1.3,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 11,
    fontWeight: 'bold',
    marginBottom: 6,
    textTransform: 'uppercase',
  },
  subSecaoTitulo: {
    fontSize: 14,
    fontWeight: 'bold',
    marginTop: 14,
    marginBottom: 10,
  },
  input: {
    borderWidth: 1.3,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    marginBottom: 14,
  },
  inputArea: {
    borderWidth: 1.3,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    marginBottom: 14,
    textAlignVertical: 'top',
    height: 80,
  },
  linhaDupla: {
    flexDirection: 'row',
    gap: 12,
  },
  textoErroPequeno: {
    fontSize: 11,
    color: '#C46B3E',
    marginTop: -10,
    marginBottom: 10,
    fontWeight: '600',
  },
  chipsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 6,
  },
  chipOpcao: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1.3,
    alignItems: 'center',
  },
  itemListaCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.3,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  miniFormCard: {
    borderWidth: 1.3,
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
  },
  botaoAdicionarItem: {
    backgroundColor: '#2E4A2E',
    borderRadius: 10,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  textoBotaoAdicionar: {
    color: '#FAF6F0',
    fontSize: 13,
    fontWeight: 'bold',
  },
  botaoVisibilidade: {
    flex: 1,
    borderWidth: 1.3,
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
  },
  seletorColecaoBotao: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.3,
    borderRadius: 12,
    padding: 14,
  },
  botaoPrincipal: {
    backgroundColor: '#2E4A2E',
    borderRadius: 16,
    paddingVertical: 15,
    alignItems: 'center',
  },
  textoBotaoPrincipal: {
    color: '#FAF6F0',
    fontSize: 15,
    fontWeight: 'bold',
  },
  textoErroGlobal: {
    color: '#C46B3E',
    textAlign: 'center',
    marginBottom: 12,
    fontWeight: '600',
  },
  containerSucesso: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  cardSucesso: {
    alignItems: 'center',
  },
  iconeSucessoBox: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  tituloSucesso: {
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  descSucesso: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 24,
  },
  modalOverlayFoto: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
    zIndex: 100,
  },
  modalConteudoFoto: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 22,
    paddingBottom: 36,
  },
  modalTituloFoto: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 16,
    textAlign: 'center',
  },
  botaoOpcaoFoto: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 12,
    marginBottom: 10,
  },
  botaoCancelarFoto: {
    alignItems: 'center',
    marginTop: 8,
    padding: 10,
  },
});
