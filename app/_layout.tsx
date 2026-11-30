import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { ContentProvider } from '../src/state/content';
import { ProgressProvider } from '../src/state/progress';
import { useTheme } from '../src/ui/theme';

export default function RootLayout() {
  const t = useTheme();
  return (
    // Gesture handler needs this at the root of the app for the canvas gestures to work.
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ContentProvider>
      <ProgressProvider>
        <StatusBar style="auto" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: t.bg },
            headerTintColor: t.text,
            headerShadowVisible: false,
            contentStyle: { backgroundColor: t.bg },
          }}
        >
          <Stack.Screen name="index" options={{ title: 'Lattice' }} />
          <Stack.Screen name="concept/[id]" options={{ title: '' }} />
          <Stack.Screen name="practice/[conceptId]" options={{ title: 'Practice' }} />
          <Stack.Screen name="canvas" options={{ title: 'Canvas test' }} />
        </Stack>
      </ProgressProvider>
      </ContentProvider>
    </GestureHandlerRootView>
  );
}
