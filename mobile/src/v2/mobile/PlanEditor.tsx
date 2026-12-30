import React, { useState, useEffect, useRef } from 'react';
import { Text, View } from 'react-native';
import Svg, { Polygon, Rect, G, Text as Label } from 'react-native-svg';
import { confirmAction } from './confirm';
import { getTestAuth } from '../../config/firebase';
import { useDataV2 } from './data';
import { Btn, Card, Choice, Dialog, Field, ui } from './ui';
import { errorMessage, parseNumber } from './model';
import {
  applyTankGrouping,
  getDraft,
  saveDraft,
  newId,
  publishPlan,
} from '../services/layoutService';
import { groupPreview } from '../utils/tankGrouping';
import {
  rectangle,
  extent,
  emptyPlan,
  validatePlan,
  checkChangedRackCapacities,
  resizeOutline,
  duplicateFloor,
  editOutlineCorner,
  rackGrid,
  appendShelf,
  captureRack,
  pasteRack,
  autoPlaceTank,
  nextCode,
  areas,
  removeGeometry,
} from '../utils/layout';
import { defaultShelfRule, refreshShelves, shelfRows } from '../utils/shelves';
import type { Draft, Plan, Zone, Placement } from '../types/layout';
type Close = { onClose: () => void };
const author = () => {
  const uid = getTestAuth().currentUser?.uid;
  if (!uid) throw Error('Oturum gerekli.');
  return uid;
};
export function Groups({ onClose }: Close) {
  const d = useDataV2(),
    live = d.view.published;
  const [ids, setIds] = useState<string[]>([]),
    [name, setName] = useState(''),
    [prefix, setPrefix] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [preview, setPreview] = useState<ReturnType<typeof groupPreview>>();
  if (!live)
    return (
      <Dialog title="Set grupları" onClose={onClose}>
        <Text style={ui.muted}>Önce planı yayınlayın.</Text>
      </Dialog>
    );
  const selection = { name, prefix, rackIds: ids };
  async function apply() {
    if (!live || !preview || busy) return;
    setBusy(true);
    try {
      await applyTankGrouping(
        live.revision,
        live.tankGrouping?.version || 0,
        selection,
        preview,
        author(),
      );
      onClose();
    } catch (e) {
      setPreview(undefined);
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog title="Set grupları" onClose={onClose} busy={busy}>
      {preview ? (
        <>
          <Text style={ui.label}>
            Değişecek etiketler ·{' '}
            {preview.rows.filter((r) => r.name !== r.old).length}
          </Text>
          {preview.rows
            .filter((r) => r.name !== r.old)
            .map((r) => (
              <Text key={r.tankId + '|' + r.sectionId} style={ui.text}>
                {r.old} → {r.name}
              </Text>
            ))}
          <Btn
            label="Seçime dön"
            alt
            disabled={busy}
            onPress={() => setPreview(undefined)}
          />
          <Btn
            label="Etiketleri uygula"
            disabled={busy}
            onPress={() =>
              confirmAction(
                'Numaralandırma',
                'Önizlemedeki tüm bölüm adları güncellenecek.',
                [{ text: 'Vazgeç' }, { text: 'Uygula', onPress: apply }],
              )
            }
          />
        </>
      ) : (
        <>
          <Field label="Grup adı" value={name} onChangeText={setName} />
          <Field
            label="Önek"
            placeholder="YT"
            value={prefix}
            onChangeText={setPrefix}
          />
          <Choice
            label="Set ekle"
            value=""
            options={live.plan.racks
              .filter((r) => !ids.includes(r.id))
              .map((r) => ({
                id: r.id,
                name: [
                  live.plan.rooms.find((x) => x.id === r.roomId)?.name,
                  r.name,
                ].join(' · '),
              }))}
            onChange={(id) => setIds([...ids, id])}
          />
          <View style={ui.row}>
            {ids.map((id) => (
              <Btn
                key={id}
                alt
                label={live.plan.racks.find((r) => r.id === id)?.name + ' ×'}
                onPress={() => setIds(ids.filter((x) => x !== id))}
              />
            ))}
          </View>
          <Btn
            label="Önizle"
            disabled={!ids.length || !d.ready}
            onPress={() => {
              try {
                setError('');
                setPreview(groupPreview(live!, d.view.tanks, selection));
              } catch (e) {
                setError(errorMessage(e));
              }
            }}
          />
        </>
      )}
      {!!error && <Text style={ui.error}>{error}</Text>}
    </Dialog>
  );
}
const actions = [
  ['floor', 'Kat ekle'],
  ['edit-floor', 'Katı düzenle'],
  ['copy-floor', 'Katı kopyala'],
  ['add-floor-corner', 'Kat köşesi ekle'],
  ['remove-floor-corner', 'Kat köşesi kaldır'],
  ['room', 'Alan ekle'],
  ['edit-room', 'Alanı düzenle'],
  ['add-corner', 'Alan köşesi ekle'],
  ['remove-corner', 'Alan köşesi kaldır'],
  ['rack', 'Set ekle'],
  ['move', 'Seti düzenle'],
  ['copy', 'Seti kopyala'],
  ['shelf', 'Raf ekle'],
  ['copy-shelf', 'Rafı kopyala'],
  ['tank', 'Tank ekle'],
  ['edit-tank', 'Tankı düzenle'],
  ['place-tank', 'Kayıtlı tankı yerleştir'],
  ['door', 'Kapı ekle'],
  ['edit-door', 'Kapıyı düzenle'],
  ['remove-door', 'Kapıyı kaldır'],
  ['remove-rack', 'Seti plandan kaldır'],
  ['remove-tank', 'Tankı plandan kaldır'],
  ['remove-room', 'Alanı plandan kaldır'],
  ['remove-floor', 'Katı plandan kaldır'],
];
export function PlanEditor({ onClose }: Close) {
  const d = useDataV2(),
    live = d.view.published;
  const [draft, setDraft] = useState<Draft>(),
    [undo, setUndo] = useState<Plan[]>([]),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [saved, setSaved] = useState(false),
    [floor, setFloor] = useState(''),
    [room, setRoom] = useState(''),
    [rack, setRack] = useState(''),
    [tank, setTank] = useState(''),
    [doorId, setDoor] = useState(''),
    [rackTarget, setRackTarget] = useState(''),
    [material, setMaterial] = useState<'metal' | 'wood'>('metal'),
    [sump, setSump] = useState(false),
    [autoShelves, setAutoShelves] = useState(true),
    [freeTankId, setFreeTank] = useState(''),
    [action, setAction] = useState(''),
    [name, setName] = useState(''),
    [prefix, setPrefix] = useState(''),
    [kind, setKind] = useState<Zone>('room'),
    [values, setValues] = useState<Record<string, string>>({});
  const lock = useRef(false),
    op = useRef(newId());
  useEffect(() => {
    let active = true;
    getDraft(author())
      .then((old) => {
        if (!active) return;
        if (old && old.base !== (live?.revision || 0)) {
          setError(
            'Taslak eski bir sürüme ait. Yayındaki plan açıldı. Kaydedersen eski taslak değişir.',
          );
        }
        setDraft(
          old && old.base === (live?.revision || 0)
            ? old
            : {
                base: live?.revision || 0,
                version: old?.version || 0,
                plan: live?.plan || emptyPlan(),
              },
        );
      })
      .catch((e) => {
        if (active) setError(errorMessage(e));
      });
    return () => {
      active = false;
    };
  }, []);
  if (!draft)
    return (
      <Dialog title="Plan taslağı" onClose={onClose}>
        <Text style={ui.muted}>{error || 'Yükleniyor…'}</Text>
      </Dialog>
    );
  const plan = draft.plan,
    f = plan.floors.find((x) => x.id === floor) || plan.floors[0],
    rooms = plan.rooms.filter((x) => x.floorId === f?.id),
    r = rooms.find((x) => x.id === room) || rooms[0],
    racks = plan.racks.filter((x) => x.roomId === r?.id),
    a = racks.find((x) => x.id === rack) || racks[0],
    tankOptions = plan.tanks.filter((t) => t.rackId === a?.id),
    selectedTank = tankOptions.find((t) => t.id === tank) || tankOptions[0],
    door = r?.doors.find(x => x.id === doorId) || r?.doors[0],
    bounds = extent(r?.outline || []);
  const freeTanks = d.view.tanks.filter(item => item.id && item.code && item.isActive && item.inventoryId && item.inventoryId === live?.inventoryId && !plan.tanks.some(t => t.id === item.id));
  const defaults: Record<string, string> = {
    x: '0',
    z: '0',
    angle: '0',
    w: '500',
    d: '400',
    h: '260',
    tw: '40',
    td: '40',
    th: '35',
    each: '3',
    levels: '3',
    step: '55',
    level: '1',
    edge: '1',
    start: '10',
    width: '80',
    parts: '1',
    depth: '',
    warning: '',
    corner: '1',
    first: '10',
    ...Object.fromEntries(Object.entries(defaultShelfRule).map(([key, value]) => [key, String(value)])),
  };
  function select(v: string) {
    setAction(v);
    setError('');
    const area = v === 'edit-floor' ? f : v === 'edit-room' ? r : undefined;
    setName(area?.name || (v === 'move' ? a?.name || '' : ''));
    setPrefix(v === 'move' ? a?.prefix || '' : '');
    setKind(v === 'edit-room' && r ? r.kind : 'room');
    setMaterial(v === 'move' && a ? a.material : 'metal');
    setSump(v === 'move' && a ? a.sump : true);
    setRackTarget(a?.id || '');
    setFreeTank('');
    setAutoShelves(v === 'move' ? !!a?.shelfRule : !r?.name.toLocaleLowerCase('tr-TR').includes('yavru'));
    const pose = (item: { x: number; z: number; angle: number }) => ({
      x: String(item.x), z: String(item.z), angle: String(item.angle),
    });
    if (area) {
      const box = extent(area.outline);
      setValues({ w: String(box.w), d: String(box.d), ...(v === 'edit-room' && r ? { ...pose(r), h: String(r.h) } : {}) });
    } else if (v === 'move' && a) {
      setValues({ ...pose(a), w: String(a.w), d: String(a.d), levels: String(a.shelfHeights.length), ...Object.fromEntries(Object.entries(a.shelfRule || defaultShelfRule).map(([key, value]) => [key, String(value)])), ...Object.fromEntries(a.shelfHeights.map((value, i) => ['shelf' + i, String(value)])) });
    } else if (v === 'edit-tank' && selectedTank) {
      setValues({
        ...pose(selectedTank), level: String(selectedTank.level + 1),
        tw: String(selectedTank.w), td: String(selectedTank.d), th: String(selectedTank.h),
        depth: selectedTank.waterDepthCm == null ? '' : String(selectedTank.waterDepthCm),
        warning: selectedTank.fishWarningLimit == null ? '' : String(selectedTank.fishWarningLimit),
      });
    } else if (v === 'edit-door' && door) {
      setValues({ edge: String(door.edge + 1), start: String(door.start), width: String(door.width) });
    } else if (v === 'rack') {
      setValues({ w: '150', d: '50', x: '100', z: '60', each: '1', th: '50' });
    } else if (v === 'floor') {
      setName('Kat ' + (plan.floors.length + 1));
      setValues({ w: '1200', d: '900' });
    } else {
      if (v === 'room') setName('Oda ' + (plan.rooms.length + 1));
      setValues({});
    }
  }
  const configuredLevels = Math.max(1, Math.min(12, Math.floor(Number(values.levels ?? defaults.levels)) || 1));
  const manualHeight = (i: number) => String((a?.shelfHeights[a.shelfHeights.length - 1] || 10) + 55 * Math.max(0, i - (a?.shelfHeights.length || 1) + 1));
  function field(k: string, label: string, fallback?: string) {
    return (
      <View key={k} style={{ minWidth: '44%', flexGrow: 1 }}>
        <Field
          label={label}
          value={values[k] ?? defaults[k] ?? fallback ?? ''}
          onChangeText={(v) => setValues((old) => ({ ...old, [k]: v }))}
        />
      </View>
    );
  }
  function change() {
    if (!draft) return;
    try {
      let p: Plan = JSON.parse(JSON.stringify(plan));
      const id = newId();
      let copiedFloor: string | undefined;
      const n = (k: string, integer = false) =>
        parseNumber(values[k] ?? defaults[k], integer);
      const signed = (k: string) => {
        const v = values[k] ?? defaults[k];
        return v.startsWith('-') ? -parseNumber(v.slice(1)) : parseNumber(v);
      };
      const position = () => ({
        x: signed('x'),
        z: signed('z'),
        angle: signed('angle'),
      });
      if (action === 'floor')
        p.floors.push({
          id,
          name: name.trim(),
          outline: rectangle(n('w'), n('d')),
        });
      else if (action === 'edit-floor') {
        const item = p.floors.find(x => x.id === f.id)!;
        Object.assign(item, { name: name.trim(), outline: resizeOutline(item.outline, n('w'), n('d')) });
      } else if (action === 'copy-floor') {
        copiedFloor = duplicateFloor(p, f.id, newId);
      } else if (action === 'room')
        p.rooms.push({
          id,
          name: name.trim(),
          outline: rectangle(n('w'), n('d')),
          floorId: f.id,
          kind,
          h: n('h'),
          doors: [],
          ...position(),
        });
      else if (action === 'edit-room') {
        const item = p.rooms.find(x => x.id === r.id)!;
        Object.assign(item, { name: name.trim(), kind, h: n('h'), ...position(), outline: resizeOutline(item.outline, n('w'), n('d')) });
      } else if (['add-corner', 'remove-corner', 'add-floor-corner', 'remove-floor-corner'].includes(action)) {
        const item = action.includes('floor') ? p.floors.find(x => x.id === f.id)! : p.rooms.find(x => x.id === r.id)!;
        editOutlineCorner(item, n('corner', true) - 1, action.startsWith('add') ? { x: signed('x'), z: signed('z') } : undefined);
      } else if (action === 'edit-door' && door) {
        const item = p.rooms.find(x => x.id === r.id)!.doors.find(x => x.id === door.id)!;
        Object.assign(item, { edge: n('edge', true) - 1, start: n('start'), width: n('width') });
      } else if (action === 'remove-door' && door) {
        const item = p.rooms.find(x => x.id === r.id)!;
        item.doors = item.doors.filter(x => x.id !== door.id);
      } else if (action === 'door')
        p.rooms
          .find((x) => x.id === r.id)!
          .doors.push({
            id,
            edge: n('edge', true) - 1,
            start: n('start'),
            width: n('width'),
          });
      else if (action === 'rack') {
        const levels = n('levels', true);
        if (levels < 1 || levels > 12) throw Error('1–12 raf seçin.');
        const item = {
          id,
          name: name.trim(),
          prefix: prefix.trim().toLocaleUpperCase('tr'),
          roomId: r.id,
          ...position(),
          w: n('w'),
          d: n('d'),
          sump,
          material,
          shelfHeights: Array.from({ length: levels }, (_, i) => n('first') + i * n('step')),
          ...(autoShelves ? { shelfRule: { leg: n('leg'), board: n('board'), gap: n('gap'), empty: n('empty') } } : {}),
        };
        if (item.shelfRule) item.shelfHeights = shelfRows(item.shelfRule, levels, Array.from({length: levels}, (_, level) => ({level, h: n('th')}))).map(row => row.base);
        p.racks.push(item);
        rackGrid(p, item, n('each', true), n('tw'), n('td'), n('th'), newId);
      } else if (action === 'move') {
        const normalizedPrefix = prefix.trim().toLocaleUpperCase('tr-TR');
        if (!/^[A-ZÇĞİÖŞÜ0-9]{1,12}$/.test(normalizedPrefix)) throw Error('Geçerli bir önek seçin.');
        const target = p.racks.find(x => x.id === a.id)!;
        const levels = n('levels', true);
        if (levels < 1 || levels > 12) throw Error('1–12 raf seçin.');
        if (p.tanks.some(t => t.rackId === a.id && t.level >= levels)) throw Error('Kaldırılacak rafta akvaryum var.');
        Object.assign(target, position(), { name: name.trim(), prefix: normalizedPrefix, w: n('w'), d: n('d'), material, sump });
        if (autoShelves) {
          target.shelfRule = { leg: n('leg'), board: n('board'), gap: n('gap'), empty: n('empty') };
          target.shelfHeights = shelfRows(target.shelfRule, levels, p.tanks.filter(t => t.rackId === target.id)).map(row => row.base);
        } else {
          delete target.shelfRule;
          target.shelfHeights = Array.from({ length: levels }, (_, i) => parseNumber(values['shelf' + i] ?? manualHeight(i)));
        }
      }
      else if (action === 'copy') pasteRack(p, captureRack(p, a), r, newId, a);
      else if (action === 'shelf' || action === 'copy-shelf') {
        const source = action === 'copy-shelf' ? n('level', true) - 1 : undefined;
        if (source !== undefined && (source < 0 || source >= a.shelfHeights.length)) throw Error('Geçerli raf seçin.');
        appendShelf(p, a.id, newId, source);
      }
      else if (action === 'tank' || action === 'place-tank') {
        const existing = action === 'place-tank' ? freeTanks.find(t => t.id === freeTankId) : undefined;
        if (action === 'place-tank' && !existing?.id) throw Error('Kayıtlı tank seçin.');
        const t: Placement = {
          id: existing?.id || id,
          code: existing?.code || nextCode(p, a.prefix),
          level: n('level', true) - 1,
          rackId: a.id,
          x: 0,
          z: 0,
          angle: 0,
          w: n('tw'),
          d: n('td'),
          h: n('th'),
          ...(!existing ? { initialCompartments: n('parts', true) } : {}),
        };
        autoPlaceTank(p, a, t);
        p.tanks.push(t);
      } else if (action === 'edit-tank' && selectedTank) {
        const item = p.tanks.find(t => t.id === selectedTank.id)!;
        Object.assign(item, position(), {
          rackId: rackTarget, level: n('level', true) - 1, w: n('tw'), d: n('td'), h: n('th'),
        });
        if (values.depth?.trim()) item.waterDepthCm = n('depth');
        else delete item.waterDepthCm;
        if (values.warning?.trim()) item.fishWarningLimit = n('warning', true);
        else delete item.fishWarningLimit;
      } else if (action === 'remove-rack') p = removeGeometry(p, 'rack', a.id);
      else if (action === 'remove-room') p = removeGeometry(p, 'room', r.id);
      else if (action === 'remove-floor') p = removeGeometry(p, 'floor', f.id);
      else if (action === 'remove-tank' && selectedTank)
        p = removeGeometry(p, 'tank', selectedTank.id);
      else throw Error('İşlem seçin.');
      refreshShelves(p);
      validatePlan(p);
      checkChangedRackCapacities(plan, p);
      setUndo([...undo.slice(-9), plan]);
      setDraft({ ...draft, plan: p });
      setSaved(false);
      op.current = newId();
      if (action === 'floor') setFloor(id);
      if (copiedFloor) setFloor(copiedFloor);
      if (action === 'room') setRoom(id);
      if (action === 'rack') setRack(id);
      if (action === 'tank') setTank(id);
      if (action === 'place-tank') setTank(freeTankId);
      if (action === 'edit-tank') {
        const nextRack = p.racks.find(item => item.id === rackTarget);
        const nextRoom = p.rooms.find(item => item.id === nextRack?.roomId);
        if (nextRack && nextRoom) { setFloor(nextRoom.floorId); setRoom(nextRoom.id); setRack(nextRack.id); }
      }
      select('');
    } catch (e) {
      setError(errorMessage(e));
    }
  }
  async function commit(publish: boolean) {
    if (!draft || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      if (publish) {
        await publishPlan(
          draft.plan,
          draft.base,
          author(),
          op.current,
          draft.version,
        );
        onClose();
      } else {
        const version = await saveDraft(author(), draft);
        setDraft({ ...draft, version });
        setSaved(true);
        setUndo([]);
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <Dialog
      title="Plan taslağı"
      busy={busy}
      onClose={() =>
        undo.length
          ? confirmAction(
              'Kaydedilmemiş değişiklikler',
              'Taslağı kaydetmeden çıkılsın mı?',
              [{ text: 'Vazgeç' }, { text: 'Çık', onPress: onClose }],
            )
          : onClose()
      }
    >
      <View pointerEvents={busy ? 'none' : 'auto'} style={{ gap: 10 }}>
        <Text style={ui.muted}>
          {plan.floors.length} kat · {plan.rooms.length} alan ·{' '}
          {plan.racks.length} set · {plan.tanks.length} tank
        </Text>
        {!!f && (
          <Choice
            label="Kat"
            value={f.id}
            options={plan.floors}
            onChange={(v) => {
              setFloor(v);
              select('');
            }}
          />
        )}
        {!!r && (
          <>
            <Choice
              label="Alan"
              value={r.id}
              options={rooms}
              onChange={(v) => {
                setRoom(v);
                select('');
              }}
            />
            <Svg
              width="100%"
              height={175}
              viewBox={[
                bounds.x - 15,
                bounds.z - 15,
                bounds.w + 30,
                bounds.d + 30,
              ].join(' ')}
            >
              <Polygon
                fill="#edf7fb"
                stroke="#4989a6"
                points={r.outline.map((x) => x.x + ',' + x.z).join(' ')}
              />
              {racks.map((x) => (
                <G
                  key={x.id}
                  transform={
                    'translate(' + x.x + ' ' + x.z + ') rotate(' + x.angle + ')'
                  }
                  onPress={() => {
                    setRack(x.id);
                    select('');
                  }}
                >
                  <Rect
                    x={-x.w / 2}
                    y={-x.d / 2}
                    width={x.w}
                    height={x.d}
                    fill={a?.id === x.id ? '#ffd497' : '#a5d2e5'}
                  />
                  <Label textAnchor="middle" fontSize={12} fill="#143146">
                    {x.name}
                  </Label>
                </G>
              ))}
            </Svg>
          </>
        )}
        {!!a && (
          <Choice
            label="Set"
            value={a.id}
            options={racks}
            onChange={(v) => {
              setRack(v);
              select('');
            }}
          />
        )}
        {!!tankOptions.length && <Choice label="Akvaryum" value={selectedTank?.id || ''} options={tankOptions.map(t => ({ id: t.id, name: t.code }))} onChange={id => { setTank(id); select(''); }} />}
        {!!r?.doors.length && <Choice label="Kapı" value={door?.id || ''} options={r.doors.map((item, index) => ({ id: item.id, name: (index + 1) + '. kapı · duvar ' + (item.edge + 1) }))} onChange={id => { setDoor(id); select(''); }} />}
        <Choice
          label="İşlem"
          value={action}
          options={actions
            .filter(
              ([k]) =>
                k === 'floor' ||
                (['room', 'edit-floor', 'copy-floor', 'remove-floor', 'add-floor-corner', 'remove-floor-corner'].includes(k)
                  ? f
                  : ['rack', 'door', 'edit-room', 'add-corner', 'remove-corner', 'remove-room'].includes(k)
                    ? r
                    : ['edit-door', 'remove-door'].includes(k)
                      ? door
                      : k === 'place-tank' ? a && freeTanks.length
                      : ['edit-tank', 'remove-tank'].includes(k)
                        ? tankOptions.length
                        : a),
            )
            .map(([id, name]) => ({ id, name }))}
          onChange={select}
        />
        {!!action && (
          <Card>
            {['floor', 'edit-floor', 'room', 'edit-room', 'rack', 'move'].includes(action) && (
              <Field label="Ad" value={name} onChangeText={setName} />
            )}
            {['room', 'edit-room'].includes(action) && (
              <Choice
                label="Alan türü"
                value={kind}
                options={Object.entries(areas).map(([id, name]) => ({
                  id,
                  name,
                }))}
                onChange={(v) => setKind(v as Zone)}
              />
            )}
            {['rack', 'move'].includes(action) && (
              <Field
                label="Tank öneki"
                value={prefix}
                onChangeText={setPrefix}
              />
            )}
            {['rack', 'move'].includes(action) && <>
              <Choice label="Malzeme" value={material} options={[{ id: 'metal', name: 'Metal' }, { id: 'wood', name: 'Ahşap' }]} onChange={v => setMaterial(v as typeof material)} />
              <Choice label="Sump" value={sump ? 'yes' : 'no'} options={[{ id: 'yes', name: 'Var' }, { id: 'no', name: 'Yok' }]} onChange={v => setSump(v === 'yes')} />
              <Choice label="Raf yükseklikleri" value={autoShelves ? 'auto' : 'manual'} options={[{ id: 'auto', name: 'Otomatik' }, { id: 'manual', name: 'Manuel' }]} onChange={v => setAutoShelves(v === 'auto')} />
            </>}
            {action === 'place-tank' && <Choice label="Kayıtlı akvaryum" value={freeTankId} options={freeTanks.map(t => ({ id: t.id!, name: t.name }))} onChange={setFreeTank} />}
            {action === 'edit-tank' && <Choice label="Hedef set" value={rackTarget} options={plan.racks.map(item => ({ id: item.id, name: [plan.rooms.find(room => room.id === item.roomId)?.name, item.name].join(' · ') }))} onChange={setRackTarget} />}
            <View style={ui.row}>
              {['room', 'edit-room', 'rack', 'move', 'edit-tank', 'add-corner', 'add-floor-corner'].includes(action) && (
                <>
                  {field('x', 'X (cm)')}
                  {field('z', 'Z (cm)')}
                  {!action.includes('corner') && field('angle', 'Açı (°)')}
                </>
              )}
              {['floor', 'edit-floor', 'room', 'edit-room', 'rack', 'move'].includes(action) && (
                <>
                  {field('w', 'En (cm)')}
                  {field('d', 'Derinlik (cm)')}
                </>
              )}
              {['room', 'edit-room'].includes(action) && field('h', 'Yükseklik (cm)')}
              {action.includes('corner') && field('corner', action.startsWith('add') ? 'Sonrasına eklenecek köşe' : 'Silinecek köşe')}
              {['rack', 'move'].includes(action) && field('levels', 'Raf sayısı')}
              {['rack', 'move'].includes(action) && autoShelves && <>{field('leg', 'Ayak (cm)')}{field('board', 'Tahta (cm)')}{field('gap', 'Boşluk (cm)')}{field('empty', 'Boş raf yüksekliği (cm)')}</>}
              {action === 'rack' && !autoShelves && <>{field('first', 'İlk raf (cm)')}{field('step', 'Raf aralığı (cm)')}</>}
              {action === 'move' && !autoShelves && Array.from({length: configuredLevels}, (_, i) => field('shelf' + i, (i + 1) + '. raf yüksekliği (cm)', manualHeight(i)))}
              {action === 'rack' && field('each', 'Tank / raf')}
              {['rack', 'tank', 'edit-tank', 'place-tank'].includes(action) && (
                <>
                  {field('tw', 'Tank eni (cm)')}
                  {field('td', 'Tank derinliği')}
                  {field('th', 'Tank yüksekliği')}
                </>
              )}
              {action === 'tank' && (
                <>
                  {field('level', 'Raf numarası')}
                  {field('parts', 'Bölme sayısı')}
                </>
              )}
              {['copy-shelf', 'edit-tank', 'place-tank'].includes(action) && field('level', 'Raf numarası')}
              {action === 'edit-tank' && <>{field('depth', 'Su seviyesi (cm)')}{field('warning', 'Adet uyarı eşiği')}</>}
              {['door', 'edit-door'].includes(action) && (
                <>
                  {field('edge', 'Duvar sırası')}
                  {field('start', 'Başlangıç (cm)')}
                  {field('width', 'Kapı eni (cm)')}
                </>
              )}
            </View>
            {action === 'remove-tank' && (
              <Choice
                label="Akvaryum"
                options={tankOptions.map((t) => ({ id: t.id, name: t.code }))}
                value={selectedTank?.id || ''}
                onChange={setTank}
              />
            )}
            {action.startsWith('remove-') && (
              <Text style={ui.muted}>
                Yalnızca çizimden kaldırılır. Kayıtlı akvaryum, balık ve
                satışlar silinmez; taslak uygulanana kadar geri alabilirsin.
              </Text>
            )}
            <Btn
              label="Taslağa işle"
              onPress={() =>
                action.startsWith('remove-')
                  ? confirmAction(
                      'Plandan kaldır',
                      'Bu konum taslaktan kaldırılacak.',
                      [
                        { text: 'Vazgeç', style: 'cancel' },
                        { text: 'Kaldır', onPress: change },
                      ],
                    )
                  : change()
              }
            />
          </Card>
        )}
        {!!error && <Text style={ui.error}>{error}</Text>}
        {saved && <Text style={ui.muted}>Taslak kaydedildi.</Text>}
        <View style={ui.row}>
          {!!undo.length && (
            <Btn
              alt
              label="Geri al"
              onPress={() => {
                setDraft({ ...draft, plan: undo[undo.length - 1] });
                setUndo(undo.slice(0, -1));
                setSaved(false);
                select('');
              }}
            />
          )}
          <Btn
            alt
            label="Taslağı kaydet"
            disabled={busy || !!action}
            onPress={() => commit(false)}
          />
          <Btn
            label="Planı uygula"
            disabled={busy || !!action || !plan.tanks.length}
            onPress={() =>
              confirmAction(
                'Yerleşimi uygula',
                plan.tanks.length + ' fiziksel tank içeren plan yayınlanacak.',
                [
                  { text: 'Vazgeç' },
                  { text: 'Uygula', onPress: () => commit(true) },
                ],
              )
            }
          />
        </View>
        {!!action && (
          <Btn alt label="İşlemden vazgeç" onPress={() => select('')} />
        )}
      </View>
    </Dialog>
  );
}
