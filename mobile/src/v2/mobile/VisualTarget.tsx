import { useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform, Text, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Svg, { G, Polygon, Rect, Text as Label } from 'react-native-svg';
import { useDataV2 } from './data';
import { Btn, Card, Choice, ui } from './ui';
import { targetFront, targetRoomBounds } from '../utils/targetGeometry';
import { destination } from '../utils/partitions';
import type { Plan } from '../types/layout';
import { pairOccupancy } from '../utils/layoutOccupancy';
import { fryOccupancy } from '../utils/tankRisk';
import type { Tank, TankStock } from '../types/tank';

type TargetProps = {
  options: { id: string; name: string }[];
  value: string;
  onChange: (id: string) => void;
  source?: string;
  initiallyOpen?: boolean;
  stepByStep?: boolean;
  includeEggs?: boolean;
  selectionLabel?: string;
};

export function VisualTarget(props: TargetProps) {
  const d = useDataV2();
  return (
    <VisualTargetPicker
      {...props}
      plan={d.view.published?.plan}
      tanks={d.current.tanks}
      occupancy={[
        ...d.current.stocks,
        ...pairOccupancy(d.pairs.rows),
        ...fryOccupancy(d.batches.rows, { includeEggs: props.includeEggs }),
      ]}
    />
  );
}

export function VisualTargetPicker({
  options,
  value,
  onChange,
  source,
  initiallyOpen = true,
  plan,
  tanks,
  stepByStep = false,
  occupancy = [],
  selectionLabel = '2D plandan hedef seç',
}: TargetProps & { plan?: Plan; tanks: Tank[]; occupancy?: TankStock[] }) {
  const [open, setOpen] = useState(initiallyOpen);
  const [floorId, setFloor] = useState('');
  const [roomId, setRoom] = useState('');
  const [rackId, setRack] = useState('');
  const sourceTank = plan?.tanks.find(
    t => t.id === destination(source || value).tankId,
  );
  const sourceRack = plan?.racks.find(r => r.id === sourceTank?.rackId);
  const sourceRoom = plan?.rooms.find(r => r.id === sourceRack?.roomId);
  const floor =
    plan?.floors.find(f => f.id === (floorId || sourceRoom?.floorId)) ||
    plan?.floors[0];
  const rooms =
    plan?.rooms.filter(r => r.kind === 'room' && r.floorId === floor?.id) || [];
  const room = rooms.find(r => r.id === (roomId || sourceRoom?.id)) || rooms[0];
  const racks = plan?.racks.filter(r => r.roomId === room?.id) || [];
  const rack = racks.find(r => r.id === rackId);
  const front =
    plan && rack
      ? targetFront(plan, rack, tanks, options, occupancy)
      : undefined;
  const selected = options.find(o => o.id === value);
  function choose(id: string) {
    if (!options.some(o => o.id === id)) return;
    onChange(id);
    setOpen(false);
  }
  return (
    <Card>
      <Btn
        alt
        label={
          (open ? 'Planı kapat' : selectionLabel) +
          (selected ? ' · ' + selected.name : '')
        }
        onPress={() => setOpen(!open)}
      />
      {open &&
        (!plan ? (
          <Text style={ui.muted}>
            Yayımlanmış plan yok. Listeden hedef seç.
          </Text>
        ) : (
          <>
            <Text style={ui.muted}>Kat</Text>
            <View style={ui.row}>
              {plan.floors.map(f => (
                <Btn
                  key={f.id}
                  label={f.name}
                  alt={floor?.id !== f.id}
                  onPress={() => {
                    setFloor(f.id);
                    setRoom('');
                    setRack('');
                  }}
                />
              ))}
            </View>
            <Text style={ui.muted}>Oda</Text>
            <View style={ui.row}>
              {rooms.map(r => (
                <Btn
                  key={r.id}
                  label={r.name}
                  alt={room?.id !== r.id}
                  onPress={() => {
                    setRoom(r.id);
                    setRack('');
                  }}
                />
              ))}
            </View>
            {room && (!stepByStep || !rack) && (
              <ZoomableTargetPlan key={room.id} bounds={targetRoomBounds(room)} height={stepByStep ? 155 : 210}>
                <Polygon
                  points={room.outline.map(p => p.x + ',' + p.z).join(' ')}
                  fill="#fff"
                  stroke="#777"
                  strokeWidth={2}
                />
                {racks.map(r => (
                  <G
                    key={r.id}
                    onPress={() => setRack(r.id)}
                    accessibilityLabel={r.name + ' önden seç'}
                    transform={
                      'translate(' +
                      r.x +
                      ' ' +
                      r.z +
                      ') rotate(' +
                      r.angle +
                      ')'
                    }
                  >
                    <Rect
                      width={r.w}
                      height={r.d}
                      x={-r.w / 2}
                      y={-r.d / 2}
                      rx={3}
                      fill={r.id === rackId ? '#23574b' : '#dedede'}
                      stroke="#595959"
                    />
                    <Label
                      textAnchor="middle"
                      alignmentBaseline="middle"
                      fontSize={Math.min(17, Math.max(7, r.d / 3))}
                      fill={r.id === rackId ? 'white' : '#171717'}
                      pointerEvents="none"
                    >
                      {r.name || r.prefix}
                    </Label>
                  </G>
                ))}
              </ZoomableTargetPlan>
            )}
            {(!stepByStep || !rack) && (
              <Choice
                label="Önden seçilecek set"
                value={rack?.id || ''}
                options={racks}
                onChange={setRack}
              />
            )}
            {stepByStep && rack && (
              <Btn
                alt
                label={rack.name + ' · Seti değiştir'}
                onPress={() => setRack('')}
              />
            )}
            {front && rack && (
              <>
                <Text style={ui.muted}>
                  Önden görünüm · Dolu bölümler turuncu
                </Text>
                <Svg
                  width="100%"
                  height={stepByStep ? 175 : 220}
                  viewBox={[-5, -5, rack.w + 10, front.height + 10].join(' ')}
                >
                  {front.parts.map(p => (
                    <G
                      key={p.id}
                      accessibilityLabel={
                        p.name +
                        (p.occupied ? ' · Dolu' : ' · Boş') +
                        (p.enabled ? '' : ' · Seçilemez')
                      }
                      onPress={p.enabled ? () => choose(p.id) : undefined}
                    >
                      <Rect
                        x={p.x}
                        y={p.y}
                        width={p.w}
                        height={p.h}
                        rx={1}
                        fill={
                          p.id === value
                            ? '#23574b'
                            : p.occupied
                              ? '#f7d6ae'
                              : p.enabled
                                ? '#e9f2ed'
                                : '#dedede'
                        }
                        stroke={
                          p.occupied && !p.enabled ? '#a35417' : '#595959'
                        }
                        strokeDasharray={
                          !p.enabled && p.occupied ? '2 1' : undefined
                        }
                        strokeWidth={0.8}
                      />
                      <Label
                        x={p.x + p.w / 2}
                        y={p.y + p.h / 2}
                        textAnchor="middle"
                        alignmentBaseline="middle"
                        fontSize={Math.min(
                          13,
                          Math.max(4, p.w / (p.name.length * 0.65)),
                        )}
                        fill={p.id === value ? 'white' : '#171717'}
                        pointerEvents="none"
                      >
                        {p.name}
                      </Label>
                    </G>
                  ))}
                </Svg>
              </>
            )}
          </>
        ))}
    </Card>
  );
}

type TargetCamera = { zoom: number; x: number; y: number };
const targetHome: TargetCamera = { zoom: 1, x: 0, y: 0 };
const zoomLimit = (n: number) => Math.max(0.75, Math.min(8, n));

function ZoomableTargetPlan({ bounds, height, children }: {
  bounds: string; height: number; children: ReactNode;
}) {
  const [width, setWidth] = useState(320);
  const [camera, setCamera] = useState(targetHome);
  const current = useRef(camera);
  const [left, top, w, h] = bounds.split(' ').map(Number);
  const units = Math.max(w / width, h / height, 0.001);
  const change = (next: TargetCamera) => {
    current.current = next;
    setCamera(next);
  };
  const gesture = useMemo(() => {
    let origin = targetHome;
    let focal = { x: 0, y: 0 };
    let pinching = false;
    const pinch = Gesture.Pinch().runOnJS(true)
      .onStart(e => {
        pinching = true;
        origin = current.current;
        focal = { x: e.focalX - width / 2, y: e.focalY - height / 2 };
      })
      .onUpdate(e => {
        const zoom = zoomLimit(origin.zoom * e.scale);
        change({
          zoom,
          x: origin.x + units * (focal.x / origin.zoom - (e.focalX - width / 2) / zoom),
          y: origin.y + units * (focal.y / origin.zoom - (e.focalY - height / 2) / zoom),
        });
      }).onFinalize(() => { pinching = false; });
    let drag = targetHome;
    const pan = Gesture.Pan().runOnJS(true).maxPointers(1).minDistance(7)
      .onStart(() => { drag = current.current; })
      .onUpdate(e => {
        if (!pinching && e.numberOfPointers === 1) change({
          zoom: drag.zoom,
          x: drag.x - e.translationX * units / drag.zoom,
          y: drag.y - e.translationY * units / drag.zoom,
        });
      });
    return Gesture.Simultaneous(pinch, pan);
  }, [width, height, units]);
  const vw = width * units / camera.zoom;
  const vh = height * units / camera.zoom;
  return (
    <View style={{ gap: 6 }}>
      <GestureHandlerRootView style={{ height, width: '100%' }}
        onLayout={e => setWidth(Math.max(1, e.nativeEvent.layout.width))}>
        <GestureDetector gesture={gesture} touchAction="none">
          <View collapsable={false} style={[{ height, overflow: 'hidden' },
            Platform.OS === 'web' && ({ touchAction: 'none' } as object)]}>
            <Svg width={width} height={height} viewBox={[
              left + w / 2 + camera.x - vw / 2,
              top + h / 2 + camera.y - vh / 2, vw, vh
            ].join(' ')}>
              {children}
            </Svg>
          </View>
        </GestureDetector>
      </GestureHandlerRootView>
      <View style={ui.row}>
        <Btn label="−" alt onPress={() => change({ ...current.current, zoom: zoomLimit(current.current.zoom / 1.35) })} />
        <Btn label="+" alt onPress={() => change({ ...current.current, zoom: zoomLimit(current.current.zoom * 1.35) })} />
        <Btn label="Ortala" alt onPress={() => change(targetHome)} />
      </View>
    </View>
  );
}
