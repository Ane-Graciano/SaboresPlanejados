import React, { useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../services/authService';

import TabNavigator from './TabNavigator';
import DetalhesScreen from '../screens/DetalhesScreen';
import FavoritosScreen from '../screens/FavoritosScreen';
import ReadingModeScreen from '../screens/ReadingModeScreen';
import PantryScreen from '../screens/PantryScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { SignupScreen } from '../screens/SignupScreen';
import SearchScreen from '../screens/SearchScreen';
import PlannerScreen from '../screens/PlannerScreen';
import TimerScreen from '../screens/TimerScreen';
import PreferenciasAlimentaresScreen from '../screens/PreferenciasAlimentaresScreen';
import HistoricoScreen from '../screens/HistoricoScreen';
import CreateRecipeScreen from '../screens/CreateRecipeScreen';
import MinhasReceitasScreen from '../screens/MinhasReceitasScreen';
import ColecoesScreen from '../screens/ColecoesScreen';

const Stack = createNativeStackNavigator();

interface AppNavigatorProps {
  theme: 'light' | 'dark';
  toggleTheme?: () => void;
}

export default function AppNavigator({
  theme,
  toggleTheme,
}: AppNavigatorProps) {
  const [initializing, setInitializing] = useState(true);
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setInitializing(false);
    });

    return unsubscribe;
  }, []);

  if (initializing) {
    return null;
  }

  return (
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
        }}
      >
        {user ? (
          <>
            <Stack.Screen name="MainTabs">
              {(props) => (
                <TabNavigator
                  {...props}
                  theme={theme}
                  toggleTheme={toggleTheme}
                />
              )}
            </Stack.Screen>

            <Stack.Screen name="Buscar">
              {(props) => (
                <SearchScreen
                  {...props}
                  theme={theme}
                  toggleTheme={toggleTheme}
                />
              )}
            </Stack.Screen>

            <Stack.Screen name="Planner">
              {(props) => (
                <PlannerScreen
                  {...props}
                  theme={theme}
                  toggleTheme={toggleTheme}
                />
              )}
            </Stack.Screen>

            <Stack.Screen name="Pantry">
              {(props) => (
                <PantryScreen
                  {...props}
                  theme={theme}
                  onNavigate={(screenName, params) =>
                    props.navigation.navigate(screenName, params)
                  }
                />
              )}
            </Stack.Screen>

            <Stack.Screen name="Detalhes">
              {(props) => (
                <DetalhesScreen
                  {...props}
                  theme={theme}
                />
              )}
            </Stack.Screen>

            <Stack.Screen
              name="ReadingMode"
              component={ReadingModeScreen}
            />

            <Stack.Screen
              name="TimerScreen"
              component={TimerScreen}
            />

            <Stack.Screen name="Favoritos">
              {(props) => (
                <FavoritosScreen
                  {...props}
                  theme={theme}
                  toggleTheme={toggleTheme}
                />
              )}
            </Stack.Screen>

            <Stack.Screen name="PreferenciasAlimentares">
              {(props) => (
                <PreferenciasAlimentaresScreen
                  {...props}
                  theme={theme}
                  toggleTheme={toggleTheme}
                />
              )}
            </Stack.Screen>

            <Stack.Screen name="Historico">
              {(props) => (
                <HistoricoScreen
                  {...props}
                  theme={theme}
                />
              )}
            </Stack.Screen>

            <Stack.Screen name="CreateRecipe" options={{ headerShown: false }}>
              {(props) => <CreateRecipeScreen {...props} tema={theme} />}
            </Stack.Screen>
            <Stack.Screen name="MinhasReceitas">
              {(props) => <MinhasReceitasScreen {...props} tema={theme} />}
            </Stack.Screen>
            <Stack.Screen name="Colecoes">
              {(props) => (
                <ColecoesScreen
                  {...props}
                  tema={theme}
                />
              )}
            </Stack.Screen>
          </>
        ) : (
          <>
            <Stack.Screen name="Login">
              {(props) => (
                <LoginScreen
                  {...props}
                  theme={theme}
                  toggleTheme={toggleTheme}
                />
              )}
            </Stack.Screen>

            <Stack.Screen name="SignUp">
              {(props) => (
                <SignupScreen
                  {...props}
                  theme={theme}
                  toggleTheme={toggleTheme}
                />
              )}
            </Stack.Screen>
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}