// Canvas test screen (card 11): add components, drag them, pan and pinch-zoom, connect them,
// stress-test with 30 components, and save to Supabase. Not linked from lessons yet.

import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { DEFAULT_LABELS, NODE_H, addNode, connect, fitToScreen, identityCamera, screenToWorld, type Camera } from '../src/core/diagram/editor';
import { COMPONENT_KINDS, emptyDiagram, type ComponentKind, type DiagramDoc } from '../src/core/diagram/types';
import { loadLatestDiagram, saveDiagram } from '../src/lib/diagramRepo';
import { describeProgressError } from '../src/lib/progressRepo';
import { supabase } from '../src/lib/supabase';
import { useProgress } from '../src/state/progress';
import { DiagramCanvas, type CanvasMode } from '../src/ui/canvas/DiagramCanvas';
import { radius, space, useTheme, type Theme } from '../src/ui/theme';

const SANDBOX = 'sandbox';

const MODES: { mode: CanvasMode; label: string; hint: string }[] = [
  { mode: 'move', label: 'Move', hint: 'Drag a component to move it. Drag empty space to pan, pinch to zoom.' },
  { mode: 'connect', label: 'Connect', hint: 'Tap a component, then the one it sends requests to.' },
  { mode: 'delete', label: 'Delete', hint: 'Tap a component to remove it and its arrows.' },
];

export default function CanvasTest() {
  const t = useTheme();
  const { status } = useProgress(); // 'ready' means the guest session exists
  const [doc, setDoc] = useState<DiagramDoc>(emptyDiagram());
  const [camera, setCamera] = useState<Camera>(identityCamera());
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [mode, setMode] = useState<CanvasMode>('move');
  const [savedId, setSavedId] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Load the last saved test diagram once signed in.
  useEffect(() => {
    if (!supabase || status !== 'ready') return;
    const client = supabase;
    let cancelled = false;
    loadLatestDiagram(client, SANDBOX)
      .then((saved) => {
        if (cancelled || !saved) return;
        setDoc(saved.doc);
        setSavedId(saved.id);
        setNotice('Loaded your last saved diagram.');
      })
      .catch((e) => !cancelled && setNotice(describeProgressError(e)));
    return () => {
      cancelled = true;
    };
  }, [status]);

  const change = (next: DiagramDoc) => {
    setDoc(next);
    setDirty(true);
  };

  const add = (kind: ComponentKind) => {
    const center = screenToWorld(camera, { x: size.width / 2, y: size.height / 2 });
    const nudge = (doc.nodes.length % 5) * 14; // so new boxes don't land exactly on top of each other
    change(addNode(doc, kind, { x: center.x + nudge, y: center.y + nudge }).doc);
  };

  const addThirty = () => {
    let next = doc;
    const start = next.nodes.length;
    // Start below anything already on the canvas so the new grid doesn't overlap it.
    const top = start > 0 ? Math.max(...next.nodes.map((n) => n.y)) + NODE_H + 100 : 60;
    for (let i = 0; i < 30; i++) {
      next = addNode(next, COMPONENT_KINDS[i % COMPONENT_KINDS.length], { x: (i % 6) * 170 + 80, y: top + Math.floor(i / 6) * 110 }).doc;
      if (i % 6 > 0) {
        // Chain boxes within a row only, so no arrows cut diagonally across the diagram.
        const r = connect(next, next.nodes[start + i - 1].id, next.nodes[start + i].id);
        if (r.ok) next = r.doc;
      }
    }
    change(next);
    setCamera(fitToScreen(next, size));
  };

  const save = async () => {
    if (!supabase) return setNotice('Supabase isn’t configured, so the diagram can’t be saved.');
    if (status !== 'ready') return setNotice('Still signing in. Try again in a moment.');
    setSaving(true);
    try {
      const id = await saveDiagram(supabase, { id: savedId, conceptId: SANDBOX, doc });
      setSavedId(id);
      setDirty(false);
      setNotice('Saved.');
    } catch (e) {
      setNotice(describeProgressError(e));
    } finally {
      setSaving(false);
    }
  };

  const hint = MODES.find((m) => m.mode === mode)!.hint;

  return (
    <View style={[styles.screen, { backgroundColor: t.bg }]}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.paletteScroll}
        contentContainerStyle={styles.palette}
      >
        {COMPONENT_KINDS.map((kind) => (
          <Chip key={kind} label={`+ ${DEFAULT_LABELS[kind]}`} onPress={() => add(kind)} t={t} />
        ))}
      </ScrollView>

      <View style={styles.row}>
        {MODES.map((m) => (
          <Chip key={m.mode} label={m.label} active={mode === m.mode} onPress={() => setMode(m.mode)} t={t} />
        ))}
      </View>
      <Text style={[styles.hint, { color: t.muted }]}>{hint}</Text>

      <View style={[styles.canvasBox, { borderColor: t.border, backgroundColor: t.card }]}>
        <DiagramCanvas
          doc={doc}
          camera={camera}
          mode={mode}
          onDocChange={change}
          onCameraChange={setCamera}
          onSize={setSize}
          onNotice={setNotice}
        />
      </View>

      <View style={styles.row}>
        <Chip label="Fit" onPress={() => setCamera(fitToScreen(doc, size))} t={t} />
        <Chip label="Add 30" onPress={addThirty} t={t} />
        <Chip label="Clear" onPress={() => change(emptyDiagram())} t={t} />
        <Chip label={saving ? 'Saving…' : dirty ? 'Save' : 'Saved'} active={dirty} onPress={save} t={t} />
      </View>
      <Text style={[styles.hint, { color: t.muted }]}>
        {doc.nodes.length} components · {doc.edges.length} arrows{notice ? ` · ${notice}` : ''}
      </Text>
    </View>
  );
}

function Chip({ label, onPress, active, t }: { label: string; onPress: () => void; active?: boolean; t: Theme }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      style={({ pressed }) => [
        styles.chip,
        { borderColor: active ? t.accent : t.border, backgroundColor: active ? t.accentBg : t.card, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <Text style={[styles.chipText, { color: active ? t.accent : t.text }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: space.md, gap: space.sm },
  // Without flexGrow: 0 a horizontal ScrollView grows to fill the screen and stretches its chips.
  paletteScroll: { flexGrow: 0 },
  palette: { gap: space.sm, paddingVertical: space.xs, alignItems: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  hint: { fontSize: 13, lineHeight: 18 },
  canvasBox: { flex: 1, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius, overflow: 'hidden' },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: space.md, paddingVertical: space.sm },
  chipText: { fontSize: 14, fontWeight: '600' },
});
