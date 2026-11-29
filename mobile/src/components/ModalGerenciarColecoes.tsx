import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type ThemeType = 'light' | 'dark';

interface Colecao {
  id: string;
  nome: string;
  icone?: string;
}

interface ModalGerenciarColecoesProps {
  visivel: boolean;
  colecoes: Colecao[];
  colecaoSelecionadaId?: string;
  tema?: ThemeType;
  onFechar: () => void;
  onCriarColecao: (nome: string, icone: string) => void;
  onSelecionarColecao: (id: string) => void;
}

const ICONES_DISPONIVEIS = ['📁', '🍲', '🍰', '🥗', '☕', '⭐', '🍕', '🍏'];

export function ModalGerenciarColecoes({
  visivel,
  colecoes,
  colecaoSelecionadaId,
  tema = 'dark',
  onFechar,
  onCriarColecao,
  onSelecionarColecao,
}: ModalGerenciarColecoesProps) {
  const insets = useSafeAreaInsets();
  const isDark = tema === 'dark';

  const [modoCriacao, setModoCriacao] = useState(false);
  const [novoNome, setNovoNome] = useState('');
  const [iconeEscolhido, setIconeEscolhido] = useState('📁');

  const handleSalvarNovaColecao = () => {
    if (!novoNome.trim()) return;
    onCriarColecao(novoNome.trim(), iconeEscolhido);
    setNovoNome('');
    setModoCriacao(false);
  };

  const cancelar = () => {
    setModoCriacao(false);
    setNovoNome('');
    onFechar();
  };

  return (
    <Modal
      visible={visivel}
      transparent
      animationType="fade"
      onRequestClose={cancelar}
    >
      <View style={styles.overlay}>
        <View
          style={[
            styles.modal,
            {
              backgroundColor: isDark ? '#15251C' : '#FAF8F5',
              paddingBottom: 20 + insets.bottom,
            },
          ]}
        >
          {/* Cabeçalho */}
          <View style={styles.cabecalho}>
            <View style={{ flex: 1 }}>
              <Text
                style={[
                  styles.titulo,
                  { color: isDark ? '#FAF6F0' : '#2C2016' },
                ]}
              >
                {modoCriacao ? 'Nova Coleção / Pasta' : 'Selecionar Coleção'}
              </Text>
              <Text
                style={[
                  styles.descricao,
                  { color: isDark ? '#A2B3A7' : '#8C7A6B' },
                ]}
              >
                {modoCriacao
                  ? 'Dê um nome e escolha um ícone para organizar suas receitas.'
                  : 'Escolha onde deseja guardar esta receita.'}
              </Text>
            </View>

            <TouchableOpacity onPress={cancelar} style={styles.botaoFechar}>
              <Feather
                name="x"
                size={21}
                color={isDark ? '#FAF6F0' : '#6B5744'}
              />
            </TouchableOpacity>
          </View>

          {!modoCriacao ? (
            <>
              {/* Lista de Coleções */}
              <ScrollView style={styles.listaColecoes} showsVerticalScrollIndicator={false}>
                {/* Opção Geral / Sem Pasta */}
                <TouchableOpacity
                  style={[
                    styles.opcao,
                    {
                      backgroundColor: !colecaoSelecionadaId
                        ? isDark ? '#263F2D' : '#EEF5EE'
                        : isDark ? '#0D1912' : '#FFFFFF',
                      borderColor: !colecaoSelecionadaId
                        ? '#6B8C6B'
                        : isDark ? '#2D4536' : '#DDD4C8',
                    },
                  ]}
                  onPress={() => {
                    onSelecionarColecao('');
                    onFechar();
                  }}
                  activeOpacity={0.75}
                >
                  <Text style={{ fontSize: 18 }}>🏠</Text>
                  <Text
                    style={[
                      styles.nomeOpcao,
                      { color: isDark ? '#FAF6F0' : '#2C2016' },
                    ]}
                  >
                    Geral (Sem pasta)
                  </Text>
                </TouchableOpacity>

                {colecoes.map((col) => {
                  const selecionado = colecaoSelecionadaId === col.id;

                  return (
                    <TouchableOpacity
                      key={col.id}
                      style={[
                        styles.opcao,
                        {
                          backgroundColor: selecionado
                            ? isDark ? '#263F2D' : '#EEF5EE'
                            : isDark ? '#0D1912' : '#FFFFFF',
                          borderColor: selecionado
                            ? '#6B8C6B'
                            : isDark ? '#2D4536' : '#DDD4C8',
                        },
                      ]}
                      onPress={() => {
                        onSelecionarColecao(col.id);
                        onFechar();
                      }}
                      activeOpacity={0.75}
                    >
                      <Text style={{ fontSize: 18 }}>{col.icone || '📁'}</Text>
                      <Text
                        style={[
                          styles.nomeOpcao,
                          { color: isDark ? '#FAF6F0' : '#2C2016' },
                        ]}
                      >
                        {col.nome}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {/* Botão Criar Nova */}
              <TouchableOpacity
                style={styles.botaoCriarNovo}
                onPress={() => setModoCriacao(true)}
                activeOpacity={0.8}
              >
                <Feather name="plus" size={18} color="#FAF6F0" />
                <Text style={styles.textoBotaoCriar}>Criar nova coleção</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              {/* Formulário para Nova Coleção */}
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
                placeholder="Ex: Almoços de Domingo"
                placeholderTextColor={isDark ? '#55665D' : '#B8A898'}
                value={novoNome}
                onChangeText={setNovoNome}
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
                {ICONES_DISPONIVEIS.map((ic) => {
                  const ativo = iconeEscolhido === ic;
                  return (
                    <TouchableOpacity
                      key={ic}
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
                      onPress={() => setIconeEscolhido(ic)}
                    >
                      <Text style={{ fontSize: 20 }}>{ic}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.acoes}>
                <TouchableOpacity
                  style={[
                    styles.botaoCancelar,
                    { borderColor: isDark ? '#3E5446' : '#DDD4C8' },
                  ]}
                  onPress={() => setModoCriacao(false)}
                >
                  <Text
                    style={[
                      styles.textoCancelar,
                      { color: isDark ? '#FAF6F0' : '#6B5744' },
                    ]}
                  >
                    Voltar
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.botaoConfirmar,
                    !novoNome.trim() && styles.botaoDesabilitado,
                  ]}
                  onPress={handleSalvarNovaColecao}
                  disabled={!novoNome.trim()}
                >
                  <Text style={styles.textoConfirmar}>Salvar pasta</Text>
                </TouchableOpacity>
              </View>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 24,
  },
  modal: {
    borderRadius: 20,
    padding: 20,
    maxHeight: '80%',
  },
  cabecalho: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 16,
    gap: 12,
  },
  titulo: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  descricao: {
    fontSize: 13,
    marginTop: 4,
    lineHeight: 18,
  },
  botaoFechar: {
    padding: 4,
  },
  listaColecoes: {
    maxHeight: 240,
    marginBottom: 14,
  },
  opcao: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.3,
    borderRadius: 12,
    padding: 13,
    marginBottom: 8,
    gap: 12,
  },
  nomeOpcao: {
    fontSize: 14,
    fontWeight: '600',
  },
  botaoCriarNovo: {
    backgroundColor: '#2E4A2E',
    borderRadius: 12,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  textoBotaoCriar: {
    color: '#FAF6F0',
    fontSize: 14,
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
    marginBottom: 16,
  },
  gridIcones: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 20,
  },
  chipIcone: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1.3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acoes: {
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