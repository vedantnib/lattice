// Full diagram editor: component palette, Move / Connect / Delete modes, the canvas, and a
// bottom row with Fit, Clear and any extra actions the screen adds (Save, Compare, ...).
// Used by the canvas test screen and the practice screen.

import { useEffect, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import {
  DEFAULT_LABELS,
  MAX_LABEL_LENGTH,
  addNode,
  fitToScreen,
  identityCamera,
  renameNode,
  screenToWorld,
  type Camera,
} from '../../core/diagram/editor';
import { COMPONENT_KINDS, emptyDiagram, type ComponentKind, type DiagramDoc } from '../../models';
import { Chip } from '../Chip';
import { radius, space, useTheme } from '../theme';
import { DiagramCanvas, type CanvasMode } from './DiagramCanvas';

const MODES: { mode: CanvasMode; label: string; hint: string }[] = [
  { mode: 'move', label: 'Move', hint: 'Tap a component to rename it, drag it to move it. Drag empty space to pan, pinch to zoom.' },
  { mode: 'connect', label: 'Connect', hint: 'Tap a component, then the one it sends requests to.' },
  { mode: 'delete', label: 'Delete', hint: 'Tap a component to remove it and its arrows.' },
];

export interface EditorTools {
  /** Zoom to show the whole diagram (pass the new doc if it just changed). */
  fit: (doc?: DiagramDoc) => void;
}

export interface DiagramEditorProps {
  doc: DiagramDoc;
  onChange: (doc: DiagramDoc) => void;
  /** Extra buttons for the bottom row. */
  actions?: (tools: EditorTools) => ReactNode;
  /** Shown after the component and arrow counts (e.g. "Saved."). */
  status?: string | null;
  /** Change this value to re-fit the view, e.g. after loading a saved diagram. */
  fitKey?: string | number | null;
}

export function DiagramEditor({ doc, onChange, actions, status, fitKey }: DiagramEditorProps) {
  const t = useTheme();
  const [camera, setCamera] = useState<Camera>(identityCamera());
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [mode, setMode] = useState<CanvasMode>('move');
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);

  const editingNode = editing ? doc.nodes.find((n) => n.id === editing.id) : undefined;
  const saveRename = () => {
    if (editing) onChange(renameNode(doc, editing.id, editing.text));
    setEditing(null);
  };

  const fit = (d: DiagramDoc = doc) => setCamera(fitToScreen(d, size));

  // Re-fit when asked to (and once the canvas has a size).
  useEffect(() => {
    if (fitKey != null && size.width > 0) setCamera(fitToScreen(doc, size));
  }, [fitKey, size.width, size.height]); // eslint-disable-line react-hooks/exhaustive-deps

  const add = (kind: ComponentKind) => {
    const center = screenToWorld(camera, { x: size.width / 2, y: size.height / 2 });
    const nudge = (doc.nodes.length % 5) * 14; // so new boxes don't land exactly on top of each other
    onChange(addNode(doc, kind, { x: center.x + nudge, y: center.y + nudge }).doc);
  };

  const hint = MODES.find((m) => m.mode === mode)!.hint;
  const message = notice ?? status;

  return (
    <View style={styles.editor}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.paletteScroll} contentContainerStyle={styles.palette}>
        {COMPONENT_KINDS.map((kind) => (
          <Chip key={kind} label={`+ ${DEFAULT_LABELS[kind]}`} onPress={() => add(kind)} />
        ))}
      </ScrollView>

      <View style={styles.row}>
        {MODES.map((m) => (
          <Chip
            key={m.mode}
            label={m.label}
            active={mode === m.mode}
            onPress={() => {
              setEditing(null);
              setMode(m.mode);
            }}
          />
        ))}
      </View>
      {editing && editingNode ? (
        <View style={[styles.renameBar, { borderColor: t.accent, backgroundColor: t.card }]}>
          <TextInput
            value={editing.text}
            onChangeText={(text: string) => setEditing({ ...editing, text })}
            onSubmitEditing={saveRename}
            autoFocus
            selectTextOnFocus
            maxLength={MAX_LABEL_LENGTH}
            returnKeyType="done"
            placeholder={DEFAULT_LABELS[editingNode.kind]}
            placeholderTextColor={t.muted}
            accessibilityLabel="Component name"
            style={[styles.renameInput, { color: t.text }]}
          />
          <Chip label="Save" active onPress={saveRename} />
          <Chip label="Cancel" onPress={() => setEditing(null)} />
        </View>
      ) : (
        <Text style={[styles.hint, { color: t.muted }]}>{hint}</Text>
      )}

      <View style={[styles.canvasBox, { borderColor: t.border, backgroundColor: t.card }]}>
        <DiagramCanvas
          doc={doc}
          camera={camera}
          mode={mode}
          onDocChange={(d) => {
            setNotice(null);
            onChange(d);
          }}
          onCameraChange={setCamera}
          onSize={setSize}
          onNotice={setNotice}
          onNodeTap={(id) => {
            const node = doc.nodes.find((n) => n.id === id);
            if (node) setEditing({ id, text: node.label });
          }}
          highlightId={editing?.id ?? null}
        />
      </View>

      <View style={styles.row}>
        <Chip label="Fit" onPress={() => fit()} />
        <Chip label="Clear" onPress={() => onChange(emptyDiagram())} disabled={doc.nodes.length === 0} />
        {actions?.({ fit })}
      </View>
      <Text style={[styles.hint, { color: t.muted }]}>
        {doc.nodes.length} components · {doc.edges.length} arrows{message ? ` · ${message}` : ''}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  editor: { flex: 1, gap: space.sm },
  // Without flexGrow: 0 a horizontal ScrollView grows to fill the screen and stretches its chips.
  paletteScroll: { flexGrow: 0 },
  palette: { gap: space.sm, paddingVertical: space.xs, alignItems: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  hint: { fontSize: 13, lineHeight: 18 },
  renameBar: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderWidth: 1, borderRadius: radius, paddingLeft: space.md, paddingVertical: space.xs, paddingRight: space.xs },
  renameInput: { flex: 1, fontSize: 16, paddingVertical: space.sm },
  canvasBox: { flex: 1, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius, overflow: 'hidden' },
});
