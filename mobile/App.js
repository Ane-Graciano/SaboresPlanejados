import React, { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import AppNavigator from './src/navigation/AppNavigator';
import { PlannerProvider } from './src/context/PlannerContext';
import { ShoppingListProvider } from './src/context/ShoppingListContext';
import { PantryProvider } from './src/context/PantryContext';
import { TimerProvider } from './src/context/TimerContext';

const THEME_STORAGE_KEY = '@sabores_planejados_theme';

export default function App() {
  const [theme, setTheme] = useState('dark');
  const [themeLoaded, setThemeLoaded] = useState(false);

  useEffect(() => {
    const carregarTema = async () => {
      try {
        const temaSalvo = await AsyncStorage.getItem(THEME_STORAGE_KEY);

        if (temaSalvo === 'light' || temaSalvo === 'dark') {
          setTheme(temaSalvo);
        }
      } catch (error) {
        console.error('Erro ao carregar o tema:', error);
      } finally {
        setThemeLoaded(true);
      }
    };

    carregarTema();
  }, []);

  useEffect(() => {
    if (!themeLoaded) return;

    const salvarTema = async () => {
      try {
        await AsyncStorage.setItem(THEME_STORAGE_KEY, theme);
      } catch (error) {
        console.error('Erro ao salvar o tema:', error);
      }
    };

    salvarTema();
  }, [theme, themeLoaded]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  if (!themeLoaded) {
    return null;
  }

  return (
    <PantryProvider>
      <PlannerProvider>
        <ShoppingListProvider>
          <TimerProvider>
            <AppNavigator
              theme={theme}
              toggleTheme={toggleTheme}
            />
          </TimerProvider>
        </ShoppingListProvider>
      </PlannerProvider>
    </PantryProvider>
  );
}