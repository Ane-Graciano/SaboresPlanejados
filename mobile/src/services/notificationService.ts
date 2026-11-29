
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';

const STORAGE_KEY = '@sabores_planejados:lembretes';
const CHANNEL_ID = 'lembretes';

export type TipoLembrete = 'preparo' | 'planejamento';

export interface LembreteAgendado {
    id: string;
    tipo: TipoLembrete;
    titulo: string;
    dataHora?: string;
    receitaId?: string;
    diaSemana?: number;
    hora?: number;
    minuto?: number;
}

type LembretePreparacaoInput = {
    receitaId: string;
    nomeReceita: string;
    dataHora: Date;
};

type LembreteSemanalInput = {
    diaSemana: number;
    hora: number;
    minuto: number;
};

// Configuração da apresentação das notificações.
export function configurarNotificacoes(): void {
    Notifications.setNotificationHandler({
        handleNotification: async () => ({
            shouldShowBanner: true,
            shouldShowList: true,
            shouldPlaySound: true,
            shouldSetBadge: false,
        }),
    });
}

// Configuração do canal de notificações no Android.
async function configurarCanalAndroid(): Promise<void> {
    if (Platform.OS !== 'android') return;

    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: 'Lembretes do Sabores Planejados',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
    });
}

// Solicita permissão ao usuário.
export async function solicitarPermissaoNotificacoes(): Promise<boolean> {
    try {
        await configurarCanalAndroid();

        const atual = await Notifications.getPermissionsAsync();

        let status = atual.status;

        if (status !== 'granted') {
            const solicitada = await Notifications.requestPermissionsAsync();
            status = solicitada.status;
        }

        return status === 'granted';
    } catch (error) {
        console.error('Erro ao solicitar permissão de notificações:', error);
        return false;
    }
}

async function obterLembretesArmazenados(): Promise<LembreteAgendado[]> {
    try {
        const dados = await AsyncStorage.getItem(STORAGE_KEY);

        return dados ? JSON.parse(dados) as LembreteAgendado[] : [];
    } catch (error) {
        console.error('Erro ao carregar lembretes:', error);
        return [];
    }
}

async function salvarLembretes(
    lembretes: LembreteAgendado[],
): Promise<void> {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(lembretes));
}

// Agenda um lembrete único para preparar uma receita.
export async function agendarLembretePreparacao({
    receitaId,
    nomeReceita,
    dataHora,
}: LembretePreparacaoInput): Promise<string | null> {
    if (!receitaId || !nomeReceita.trim()) return null;

    if (!(dataHora instanceof Date) || Number.isNaN(dataHora.getTime())) {
        throw new Error('Data ou horário inválido.');
    }

    if (dataHora.getTime() <= Date.now()) {
        throw new Error('Escolha uma data e horário futuros.');
    }

    const permitido = await solicitarPermissaoNotificacoes();

    if (!permitido) {
        throw new Error('Permissão para notificações não concedida.');
    }

    const id = await Notifications.scheduleNotificationAsync({
        content: {
            title: 'Hora de preparar sua receita!',
            body: `Está na hora de preparar ${nomeReceita}.`,
            data: {
                type: 'recipe-preparation',
                receitaId,
            },
        },
        trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: dataHora,
            ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : {}),
        },
    });

    try {
        const lembretes = await obterLembretesArmazenados();

        lembretes.push({
            id,
            tipo: 'preparo',
            titulo: nomeReceita,
            receitaId,
            dataHora: dataHora.toISOString(),
        });

        await salvarLembretes(lembretes);
    } catch (error) {
        await Notifications.cancelScheduledNotificationAsync(id);
        throw error;
    }

    return id;
}

// Agenda um lembrete recorrente para o planejamento semanal.
export async function agendarLembreteSemanal({
    diaSemana,
    hora,
    minuto,
}: LembreteSemanalInput): Promise<string | null> {
    if (
        !Number.isInteger(diaSemana) ||
        diaSemana < 1 ||
        diaSemana > 7 ||
        !Number.isInteger(hora) ||
        hora < 0 ||
        hora > 23 ||
        !Number.isInteger(minuto) ||
        minuto < 0 ||
        minuto > 59
    ) {
        throw new Error('Dia ou horário inválido.');
    }

    const permitido = await solicitarPermissaoNotificacoes();

    if (!permitido) {
        throw new Error('Permissão para notificações não concedida.');
    }

    // Remove o lembrete semanal anterior, caso exista.
    await cancelarLembretesPorTipo('planejamento');

    const id = await Notifications.scheduleNotificationAsync({
        content: {
            title: 'Vamos planejar sua semana?',
            body: 'Organize suas refeições e prepare sua lista de compras!',
            data: {
                type: 'weekly-planning',
            },
        },
        trigger: {
            type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
            weekday: diaSemana,
            hour: hora,
            minute: minuto,
            ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : {}),
        },
    });

    try {
        const lembretes = await obterLembretesArmazenados();

        lembretes.push({
            id,
            tipo: 'planejamento',
            titulo: 'Planejamento semanal',
            diaSemana,
            hora,
            minuto,
        });

        await salvarLembretes(lembretes);
    } catch (error) {
        await Notifications.cancelScheduledNotificationAsync(id);
        throw error;
    }

    return id;
}


export async function listarLembretes(): Promise<LembreteAgendado[]> {
    const lembretes = await obterLembretesArmazenados();

    // Consulta quais notificações ainda estão agendadas no dispositivo.
    const notificacoesAgendadas =
        await Notifications.getAllScheduledNotificationsAsync();

    const idsAtivos = new Set(
        notificacoesAgendadas.map((notificacao) => notificacao.identifier),
    );

    // Remove da lista os lembretes que já foram disparados ou cancelados.
    const lembretesAtivos = lembretes.filter(
        (lembrete) => idsAtivos.has(lembrete.id),
    );

    // Atualiza o armazenamento local.
    if (lembretesAtivos.length !== lembretes.length) {
        await salvarLembretes(lembretesAtivos);
    }

    return lembretesAtivos;
}


// Cancela um lembrete pelo identificador.
export async function cancelarLembrete(id: string): Promise<void> {
    await Notifications.cancelScheduledNotificationAsync(id);

    const lembretes = await obterLembretesArmazenados();

    await salvarLembretes(
        lembretes.filter((lembrete) => lembrete.id !== id),
    );
}

// Cancela todos os lembretes de determinado tipo.
export async function cancelarLembretesPorTipo(
    tipo: TipoLembrete,
): Promise<void> {
    const lembretes = await obterLembretesArmazenados();

    const paraCancelar = lembretes.filter(
        (lembrete) => lembrete.tipo === tipo,
    );

    for (const lembrete of paraCancelar) {
        await Notifications.cancelScheduledNotificationAsync(lembrete.id);
    }

    await salvarLembretes(
        lembretes.filter((lembrete) => lembrete.tipo !== tipo),
    );
}

// Desativa o lembrete semanal.
export async function desativarLembreteSemanal(): Promise<void> {
    await cancelarLembretesPorTipo('planejamento');
}

// Edita um lembrete de preparo sem perder o anterior caso o novo agendamento falhe.
export async function editarLembretePreparacao(
    id: string,
    dados: LembretePreparacaoInput,
): Promise<string | null> {
    const novoId = await agendarLembretePreparacao(dados);

    if (!novoId) return null;

    await Notifications.cancelScheduledNotificationAsync(id);

    const lembretes = await obterLembretesArmazenados();

    await salvarLembretes(
        lembretes.filter((lembrete) => lembrete.id !== id),
    );

    return novoId;
}
