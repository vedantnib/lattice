// Web placeholder. Skia on web needs CanvasKit loaded first (a separate setup step), so
// drawing and diagram views run on iOS and Android for now. Metro picks this file automatically on web.

import { StyleSheet, Text, View } from 'react-native';

import { space, useTheme } from '../theme';
import type { DiagramCanvasProps } from './DiagramCanvas';

export type { CanvasMode, DiagramCanvasProps } from './DiagramCanvas';

export function DiagramCanvas(_props: DiagramCanvasProps) {
  const t = useTheme();
  return (
    <View style={styles.center}>
      <Text style={{ color: t.muted, fontSize: 15, textAlign: 'center' }}>
        Diagrams and drawing work in the iOS and Android app for now. Open Lattice in Expo Go to use them.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl },
});
