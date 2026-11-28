import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { ProgressProvider } from '../src/state/progress';
import { useTheme } from '../src/ui/theme';

export default function RootLayout() {
  const t = useTheme();
  return (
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
      </Stack>
    </ProgressProvider>
  );
}
