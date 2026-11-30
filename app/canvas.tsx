// Canvas test screen (card 11): the shared editor plus a 30-component stress test and Save.
// Reached from "Try the canvas (test)" on the concept map.

import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { NODE_H, addNode, connect } from '../src/core/diagram/editor';
import { loadLatestDiagram, saveDiagram } from '../src/lib/diagramRepo';
import { describeProgressError } from '../src/lib/progressRepo';
import { supabase } from '../src/lib/supabase';
import { COMPONENT_KINDS, emptyDiagram, type DiagramDoc } from '../src/models';
import { useProgress } from '../src/state/progress';
import { Chip } from '../src/ui/Chip';
import { DiagramEditor } from '../src/ui/canvas/DiagramEditor';
import { space, useTheme } from '../src/ui/theme';

const SANDBOX = 'sandbox';

export default function CanvasTest() {
  const t = useTheme();
  const { status } = useProgress(); // 'ready' means the guest session exists
  const [doc, setDoc] = useState<DiagramDoc>(emptyDiagram());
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
    setNotice(null);
  };

  const thirtyMore = (from: DiagramDoc): DiagramDoc => {
    let next = from;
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
    return next;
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

  return (
    <View style={[styles.screen, { backgroundColor: t.bg }]}>
      <DiagramEditor
        doc={doc}
        onChange={change}
        status={notice}
        fitKey={savedId}
        actions={({ fit }) => (
          <>
            <Chip
              label="Add 30"
              onPress={() => {
                const next = thirtyMore(doc);
                change(next);
                fit(next);
              }}
            />
            <Chip label={saving ? 'Saving…' : dirty ? 'Save' : 'Saved'} active={dirty} onPress={save} />
          </>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: space.md },
});
