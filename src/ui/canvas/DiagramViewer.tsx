// Read-only diagram, fitted to its box. Two fingers pan and pinch zooms; one finger scrolls
// the page around it. Used to show the reference design and the student's own drawing.

import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { fitToScreen, identityCamera, type Camera } from '../../core/diagram/editor';
import type { DiagramDoc } from '../../models';
import { radius, useTheme } from '../theme';
import { DiagramCanvas } from './DiagramCanvas';

const noop = () => {};

export function DiagramViewer({ doc, height = 260 }: { doc: DiagramDoc; height?: number }) {
  const t = useTheme();
  const [camera, setCamera] = useState<Camera>(identityCamera());
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    if (size.width > 0) setCamera(fitToScreen(doc, size, 16));
  }, [doc, size.width, size.height]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View style={[styles.box, { height, borderColor: t.border, backgroundColor: t.card }]}>
      <DiagramCanvas doc={doc} camera={camera} mode="view" onDocChange={noop} onCameraChange={setCamera} onSize={setSize} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius, overflow: 'hidden' },
});
