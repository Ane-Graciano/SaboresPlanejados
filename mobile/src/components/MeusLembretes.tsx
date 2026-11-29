
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';

import {
  listarLembretes,
  cancelarLembrete,
  type LembreteAgendado,
} from '../services/notificationService';

export default function MeusLembretes() {
  const [lembretes, setLembretes] = useState<LembreteAgendado[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [cancelandoId, setCancelandoId] = useState<string | null>(null);

  const carregarLembretes = useCallback(async () => {
    try {
      const dados = await listarLembretes();
      setLembretes(dados);
    } catch (error) {
      console.error('Erro ao carregar lembretes:', error);
      Alert.alert('Erro', 'Não foi possível carregar os lembretes.');
    } finally {
      setCarregando(false);
    }
  }, []);

  // Atualiza os lembretes sempre que a tela recebe foco.
  useFocusEffect(
    useCallback(() => {
      setCarregando(true);
      carregarLembretes();
    }, [carregarLembretes]),
  );

  const confirmarCancelamento = (lembrete: LembreteAgendado) => {
    Alert.alert(
      'Cancelar lembrete',
      `Deseja cancelar o lembrete "${lembrete.titulo}"?`,
      [
        { text: 'Voltar', style: 'cancel' },
        {
          text: 'Cancelar lembrete',
          style: 'destructive',
          onPress: async () => {
            try {
              setCancelandoId(lembrete.id);

              await cancelarLembrete(lembrete.id);
              await carregarLembretes();

              Alert.alert(
                'Lembrete cancelado',
                'O lembrete foi removido com sucesso.',
              );
            } catch (error) {
              console.error('Erro ao cancelar lembrete:', error);
              Alert.alert(
                'Erro',
                'Não foi possível cancelar o lembrete.',
              );
            } finally {
              setCancelandoId(null);
            }
          },
        },
      ],
    );
  };

  const formatarData = (dataHora?: string) => {
    if (!dataHora) return '';

    const data = new Date(dataHora);

    if (Number.isNaN(data.getTime())) return '';

    return data.toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatarDiaSemana = (dia?: number) => {
    const dias = [
      'Domingo',
      'Segunda-feira',
      'Terça-feira',
      'Quarta-feira',
      'Quinta-feira',
      'Sexta-feira',
      'Sábado',
    ];

    return dia ? dias[dia - 1] : 'Dia não informado';
  };

  if (carregando) {
    return (
      <View style={styles.carregando}>
        <ActivityIndicator size="small" color="#2E6A45" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.cabecalho}>
        <Feather name="bell" size={20} color="#2E6A45" />
        <Text style={styles.titulo}>Meus lembretes</Text>
      </View>

      {lembretes.length === 0 ? (
        <View style={styles.vazio}>
          <Feather name="calendar" size={28} color="#999999" />
          <Text style={styles.textoVazio}>
            Você ainda não possui lembretes agendados.
          </Text>
        </View>
      ) : (
        lembretes.map((lembrete) => {
          const semanal = lembrete.tipo === 'planejamento';

          return (
            <View key={lembrete.id} style={styles.cartao}>
              <View style={styles.icone}>
                <Feather
                  name={semanal ? 'calendar' : 'clock'}
                  size={19}
                  color="#2E6A45"
                />
              </View>

              <View style={styles.conteudo}>
                <Text style={styles.nome}>
                  {lembrete.titulo}
                </Text>

                <Text style={styles.tipo}>
                  {semanal
                    ? 'Planejamento semanal'
                    : 'Preparo de receita'}
                </Text>

                <Text style={styles.data}>
                  {semanal
                    ? `${formatarDiaSemana(
                        lembrete.diaSemana,
                      )} às ${String(
                        lembrete.hora ?? 0,
                      ).padStart(2, '0')}:${String(
                        lembrete.minuto ?? 0,
                      ).padStart(2, '0')}`
                    : formatarData(lembrete.dataHora)}
                </Text>
              </View>

              <TouchableOpacity
                style={styles.botaoCancelar}
                onPress={() => confirmarCancelamento(lembrete)}
                disabled={cancelandoId === lembrete.id}
              >
                {cancelandoId === lembrete.id ? (
                  <ActivityIndicator
                    size="small"
                    color="#C65353"
                  />
                ) : (
                  <Feather
                    name="trash-2"
                    size={18}
                    color="#C65353"
                  />
                )}
              </TouchableOpacity>
            </View>
          );
        })
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 22,
    marginHorizontal: 0,
  },
  cabecalho: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  titulo: {
    fontSize: 17,
    fontWeight: '700',
    color: '#2E4A2E',
  },
  carregando: {
    padding: 20,
    alignItems: 'center',
  },
  vazio: {
    backgroundColor: '#F5F3EF',
    borderRadius: 14,
    padding: 22,
    alignItems: 'center',
    gap: 10,
  },
  textoVazio: {
    color: '#777777',
    fontSize: 13,
    textAlign: 'center',
  },
  cartao: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F3EF',
    borderRadius: 14,
    padding: 13,
    marginBottom: 10,
    gap: 11,
  },
  icone: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: '#E3EDE4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  conteudo: {
    flex: 1,
  },
  nome: {
    fontSize: 14,
    fontWeight: '700',
    color: '#333333',
  },
  tipo: {
    fontSize: 11,
    color: '#2E6A45',
    marginTop: 3,
  },
  data: {
    fontSize: 12,
    color: '#777777',
    marginTop: 4,
  },
  botaoCancelar: {
    padding: 9,
  },
});
