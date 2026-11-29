import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

interface RecipeSectionProps {
  titulo: string;
  obrigatorio?: boolean;
  tema?: 'light' | 'dark';
  erro?: string;
  children: React.ReactNode;
}

export function RecipeSection({
  titulo,
  obrigatorio,
  tema = 'dark',
  erro,
  children,
}: RecipeSectionProps) {
  const isDark = tema === 'dark';

  return (
    <View style={styles.container}>
      <View style={styles.headerSecao}>
        <Text
          style={[
            styles.tituloSecao,
            { color: isDark ? '#FAF6F0' : '#2C2016' },
          ]}
        >
          {titulo}
        </Text>

        {obrigatorio && (
          <Text style={styles.obrigatorio}>OBRIGATÓRIO</Text>
        )}
      </View>

      {children}

      {erro ? (
        <Text style={styles.textoErro}>{erro}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 24,
  },
  headerSecao: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  tituloSecao: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  obrigatorio: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#C46B3E',
    letterSpacing: 0.5,
  },
  textoErro: {
    fontSize: 12,
    color: '#C46B3E',
    marginTop: 6,
    fontWeight: '600',
  },
});