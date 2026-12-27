import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
  useNavigationContainerRef,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useEffect, useMemo, useState } from 'react';
import { StatusBar, StyleSheet, View } from 'react-native';
import {
  initialWindowMetrics,
  SafeAreaProvider,
} from 'react-native-safe-area-context';
import { PerfBar } from './src/features/perfMonitor/PerfBar';
import { setPerfLabel } from './src/features/perfMonitor/perfMonitor';
import { ProductDetailScreen } from './src/features/productDetail/ProductDetailScreen';
import { ProductListScreen } from './src/features/products/ProductListScreen';
import { stressStore } from './src/features/stressTest/stressLevel';
import { useAppLifecycle } from './src/hooks/useAppLifecycle';
import type { RootStackParamList } from './src/navigation';
import { useStore } from './src/stores/createStore';
import { loadFavorites } from './src/stores/favorites';
import { loadTheme, useColors, useColorScheme } from './src/stores/theme';

const Stack = createNativeStackNavigator<RootStackParamList>();

function App() {
  // Wait for saved settings, so the wrong theme never flashes on launch.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    Promise.all([loadFavorites(), loadTheme()]).then(() => setReady(true));
  }, []);
  return ready ? <Main /> : null;
}

function Main() {
  useAppLifecycle();
  const colors = useColors();
  const scheme = useColorScheme();
  const navigationRef = useNavigationContainerRef<RootStackParamList>();
  const [screen, setScreen] = useState('Products');
  const speed = useStore(stressStore);

  useEffect(() => {
    setPerfLabel(`${screen} / ${speed ?? 'custom'}`);
  }, [screen, speed]);

  const theme = useMemo(() => {
    const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: { ...base.colors, background: colors.background },
    };
  }, [colors, scheme]);

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      {/* Light text in both themes: the performance bar behind it is dark. */}
      <StatusBar barStyle="light-content" />
      <View style={[styles.app, { backgroundColor: colors.background }]}>
        <PerfBar />
        <NavigationContainer
          ref={navigationRef}
          theme={theme}
          onStateChange={() =>
            setScreen(navigationRef.getCurrentRoute()?.name ?? 'Products')
          }
        >
          <Stack.Navigator screenOptions={{ headerShown: false }}>
            <Stack.Screen name="Products" component={ProductListScreen} />
            <Stack.Screen
              name="ProductDetail"
              component={ProductDetailScreen}
            />
          </Stack.Navigator>
        </NavigationContainer>
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({ app: { flex: 1 } });

export default App;
