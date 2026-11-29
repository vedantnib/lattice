// Web placeholder. Skia on web needs CanvasKit loaded first (a separate setup step), so the
// canvas test runs on iOS and Android for now. Metro picks this file automatically on web.

import { StyleSheet, Text, View } from 'react-native';

import { space, useTheme } from '../theme';
import type { DiagramCanvasProps } from './DiagramCanvas';

export type { CanvasMode, DiagramCanvasProps } from './DiagramCanvas';

export function DiagramCanvas(_props: DiagramCanvasProps) {
  const t = useTheme();
  return (
    <View style={styles.center}>
      <Text style={{ color: t.muted, fontSize: 15, textAlign: 'center' }}>
        The canvas test runs on your phone for now. Open Lattice in Expo Go to try it.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl },
});
