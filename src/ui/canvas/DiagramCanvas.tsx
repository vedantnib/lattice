// Diagram canvas for iOS and Android: Skia draws the boxes and arrows, gesture-handler turns
// touches into editor calls (src/core/diagram/editor.ts). Labels are plain React Native <Text>
// laid over the canvas, so no font files are needed.
//
// Controlled component: the parent owns `doc` and `camera` and gets every change back.
// Gestures run on the JS thread (runOnJS) for this first version; if dragging 30 nodes feels
// slow on a phone, the next step is moving the camera and drag state into Reanimated.

import { Canvas, Group, Line, Path, RoundedRect, vec } from '@shopify/react-native-skia';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

import {
  NODE_H,
  NODE_W,
  bringToFront,
  connect,
  edgeSegment,
  moveNode,
  nodeAt,
  panBy,
  removeNode,
  screenToWorld,
  worldToScreen,
  zoomAt,
  type Camera,
  type Point,
} from '../../core/diagram/editor';
import type { ComponentKind, DiagramDoc } from '../../models';
import { useTheme, type Theme } from '../theme';

/** 'view' is read-only: two fingers pan, pinch zooms, one finger is left for scrolling the page. */
export type CanvasMode = 'move' | 'connect' | 'delete' | 'view';

export interface DiagramCanvasProps {
  doc: DiagramDoc;
  camera: Camera;
  mode: CanvasMode;
  onDocChange: (doc: DiagramDoc) => void;
  onCameraChange: (camera: Camera) => void;
  onSize?: (size: { width: number; height: number }) => void;
  onNotice?: (message: string) => void;
  /** Move mode: a tap (not a drag) on a component, e.g. to rename it. */
  onNodeTap?: (nodeId: string) => void;
  /** Component to outline as selected (e.g. while its name is being edited). */
  highlightId?: string | null;
}

const CONNECT_ERRORS = {
  'same-node': 'Pick a different component to connect to.',
  'missing-node': 'That component no longer exists.',
  duplicate: 'Those two are already connected.',
};

export function DiagramCanvas(props: DiagramCanvasProps) {
  const t = useTheme();
  const [source, setSource] = useState<string | null>(null);

  // Gesture callbacks are created once, so they read the latest props and state through refs.
  const latest = useRef(props);
  latest.current = props;
  const sourceRef = useRef(source);
  sourceRef.current = source;
  const drag = useRef<{ id: string; dx: number; dy: number } | null>(null);
  const startCamera = useRef<Camera>(props.camera);
  const pinching = useRef(false);

  useEffect(() => setSource(null), [props.mode]);

  const gesture = useMemo(() => {
    // A view-only canvas usually sits inside a ScrollView, so it leaves one-finger drags to the page.
    const viewOnly = latest.current.mode === 'view';
    const basePan = Gesture.Pan().runOnJS(true).minDistance(4);
    const pan = (viewOnly ? basePan.minPointers(2) : basePan.maxPointers(1))
      .onStart((e) => {
        const { doc, camera, mode, onDocChange } = latest.current;
        startCamera.current = camera;
        const start = screenToWorld(camera, { x: e.x - e.translationX, y: e.y - e.translationY });
        const hit = mode === 'move' ? nodeAt(doc, start) : null;
        drag.current = hit ? { id: hit.id, dx: start.x - hit.x, dy: start.y - hit.y } : null;
        if (hit) onDocChange(bringToFront(doc, hit.id));
      })
      .onUpdate((e) => {
        if (pinching.current) return;
        const { doc, camera, onDocChange, onCameraChange } = latest.current;
        const d = drag.current;
        if (d) {
          const w = screenToWorld(camera, { x: e.x, y: e.y });
          onDocChange(moveNode(doc, d.id, { x: w.x - d.dx, y: w.y - d.dy }));
        } else {
          onCameraChange(panBy(startCamera.current, e.translationX, e.translationY));
        }
      })
      .onFinalize(() => {
        drag.current = null;
      });

    const pinch = Gesture.Pinch()
      .runOnJS(true)
      .onStart(() => {
        pinching.current = true;
        drag.current = null;
        startCamera.current = latest.current.camera;
      })
      .onUpdate((e) => {
        latest.current.onCameraChange(zoomAt(startCamera.current, e.scale, { x: e.focalX, y: e.focalY }));
      })
      .onFinalize(() => {
        pinching.current = false;
      });

    const tap = Gesture.Tap()
      .runOnJS(true)
      .maxDuration(300)
      .onEnd((e, success) => {
        if (!success) return;
        const { doc, camera, mode, onDocChange, onNotice } = latest.current;
        const hit = nodeAt(doc, screenToWorld(camera, { x: e.x, y: e.y }));
        if (mode === 'move') {
          if (hit) latest.current.onNodeTap?.(hit.id);
          return;
        }
        if (mode === 'delete') {
          if (hit) onDocChange(removeNode(doc, hit.id));
          return;
        }
        if (mode !== 'connect') return;
        const from = sourceRef.current;
        if (!hit) return setSource(null);
        if (!from) return setSource(hit.id);
        const result = connect(doc, from, hit.id);
        if (result.ok) onDocChange(result.doc);
        else onNotice?.(CONNECT_ERRORS[result.reason]);
        setSource(null);
      });

    return Gesture.Simultaneous(pinch, Gesture.Race(pan, tap));
  }, []);

  const { doc, camera } = props;

  return (
    <GestureDetector gesture={gesture}>
      <View
        style={styles.fill}
        collapsable={false}
        onLayout={(e) => props.onSize?.({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
      >
        <Canvas style={StyleSheet.absoluteFill}>
          <Group transform={[{ translateX: camera.x }, { translateY: camera.y }, { scale: camera.scale }]}>
            {doc.edges.map((e) => {
              const seg = edgeSegment(doc, e);
              if (!seg) return null;
              return (
                <Group key={e.id}>
                  <Line p1={vec(seg.from.x, seg.from.y)} p2={vec(seg.to.x, seg.to.y)} color={t.muted} strokeWidth={1.5} style="stroke" />
                  <Path path={arrowHead(seg.from, seg.to)} color={t.muted} />
                </Group>
              );
            })}
            {doc.nodes.map((n) => {
              const c = kindColors(n.kind, t);
              const selected = n.id === source || n.id === props.highlightId;
              return (
                <Group key={n.id}>
                  <RoundedRect x={n.x} y={n.y} width={NODE_W} height={NODE_H} r={10} color={c.bg} />
                  <RoundedRect
                    x={n.x}
                    y={n.y}
                    width={NODE_W}
                    height={NODE_H}
                    r={10}
                    color={selected ? t.accent : c.fg}
                    style="stroke"
                    strokeWidth={selected ? 3 : 1}
                  />
                </Group>
              );
            })}
          </Group>
        </Canvas>

        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          {doc.nodes.map((n) => {
            const p = worldToScreen(camera, { x: n.x, y: n.y });
            const h = NODE_H * camera.scale;
            return (
              <Text
                key={n.id}
                numberOfLines={1}
                style={[
                  styles.label,
                  {
                    left: p.x,
                    top: p.y,
                    width: NODE_W * camera.scale,
                    height: h,
                    lineHeight: h,
                    // Never smaller than 9pt, so zoomed-out diagrams stay readable.
                    fontSize: Math.max(9, 13 * camera.scale),
                    color: kindColors(n.kind, t).fg,
                  },
                ]}
              >
                {n.label}
              </Text>
            );
          })}
        </View>
      </View>
    </GestureDetector>
  );
}

/** Small filled triangle at `to`, pointing away from `from`, as an SVG path string. */
function arrowHead(from: Point, to: Point, size = 10): string {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const bx = to.x - ux * size;
  const by = to.y - uy * size;
  const px = -uy * (size / 2);
  const py = ux * (size / 2);
  return `M ${to.x} ${to.y} L ${bx + px} ${by + py} L ${bx - px} ${by - py} Z`;
}

function kindColors(kind: ComponentKind, t: Theme): { bg: string; fg: string } {
  switch (kind) {
    case 'client':
      return { bg: t.card, fg: t.text };
    case 'load_balancer':
    case 'service':
      return { bg: t.accentBg, fg: t.accent };
    case 'cache':
    case 'database':
    case 'object_storage':
      return { bg: t.successBg, fg: t.success };
    case 'queue':
    case 'cdn':
      return { bg: t.warningBg, fg: t.warning };
  }
}

const styles = StyleSheet.create({
  fill: { flex: 1, overflow: 'hidden' },
  label: { position: 'absolute', textAlign: 'center', fontWeight: '600' },
});
