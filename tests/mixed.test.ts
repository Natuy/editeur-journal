import { describe, expect, it } from 'vitest';
import { runChecks } from '../src/model/checks';
import { addEvent, addLocation, createBlock, createPack, hubGroups, lastDay, readingSheets, setPackType, sheetLabel, sheetRoles, technicalSheet, technicalSheetText } from '../src/model/pack';
import { simulateHub } from '../src/model/simulation';
import { addEventSkeleton, addSkeletonSheet } from '../src/model/skeletons';
import { mapUnits } from '../src/model/stepmap';
import type { Pack } from '../src/model/types';
import { isLocked } from '../src/player/Player';

/** A linear pack of two days, a location between them and a dated event. */
function linear(): Pack {
  let pack = { ...createPack('linear'), sheets: [] } as Pack;
  pack = addSkeletonSheet(pack, 'simpleDay').pack;
  pack = addLocation(pack).pack;
  pack = addSkeletonSheet(pack, 'simpleDay').pack;
  return addEventSkeleton(pack).pack;
}

/** A hub of two dated events, with a day sheet. */
const hub = () => addSkeletonSheet(addEvent(createPack('hub')).pack, 'simpleDay').pack;

describe('sheets of every type in one pack', () => {
  it('offers every role, a return only with a hub to come back to', () => {
    expect(sheetRoles(createPack('linear'))).toEqual(['day', 'location', 'event', 'reference']);
    expect(sheetRoles(createPack('hub'))).toEqual(['location', 'event', 'reference', 'day']);
    expect(sheetRoles(createPack('expedition'))).toEqual(['day', 'return', 'replacement', 'location', 'event', 'reference']);
  });

  it('counts the days over the day sheets and the events', () => {
    const pack = linear();
    // The event comes after the days, and is not « L'arrivée ».
    expect(pack.data.events.map((e) => [e.day, e.code, e.name])).toEqual([[3, 'E1', 'Nouvel événement']]);
    expect(technicalSheet(pack)).toEqual({ days: 3, sheets: 4 });
    expect(lastDay(hub())).toBe(3);
    expect(technicalSheetText(hub())).toContain('3 jours');
  });

  it('keeps the order of a linear pack, and gives a hub its days after its events', () => {
    const pack = linear();
    expect(readingSheets(pack).map((s) => sheetLabel(pack, s))).toEqual(['Jour 1', 'Lieu 1 · Nouveau lieu', 'Jour 2', 'E1 · Nouvel événement', 'Chemise']);
    expect(hubGroups(hub()).map((g) => g.label)).toEqual(['Référence', 'Lieux', 'Événements', 'Jours']);
  });

  it('shows on the map the faces of the locations next to the steps of the days', () => {
    const pack = linear();
    const columns = mapUnits(pack).map((u) => u.column.label ?? `§${u.column.number}`);
    expect(columns).toEqual(['§1', '1 R', '1 V', '§2', 'E1 R', 'E1 V']);
    expect(mapUnits(hub()).map((u) => u.column.group)).toContain('Jour 3');
  });

  it('checks the locks of a linear pack, and finds nothing new in what the sheets bring', () => {
    const errors = (p: Pack) => runChecks(p).filter((i) => i.level === 'error').map((i) => i.message);
    let pack = { ...createPack('linear'), sheets: [] } as Pack;
    pack = addSkeletonSheet(pack, 'simpleDay').pack;
    const before = errors(pack);
    pack = addEventSkeleton(pack).pack;
    expect(errors(pack)).toEqual(before);
    const locked = addLocation(pack).pack;
    Object.assign(locked.data.locations[0], { lockKind: 'day', lockDay: 9 });
    expect(errors(locked).join()).toContain('hors du pack (jours 1 à 2)');
  });

  it('opens a location once its day is read, in any pack', () => {
    const pack = linear();
    const place = { ...pack.data.locations[0], lockKind: 'day' as const, lockDay: 2 };
    const play = (day: number) => ({ get: (k: string) => (k === 'dayRead' ? day : undefined), set: () => {} });
    expect(isLocked(pack, play(1), place)).toBe(true);
    expect(isLocked(pack, play(2), place)).toBe(false);
  });

  it('plays a day sheet of a hub in place of the visits and the night of its day', () => {
    const gold = (quantity: string) => [{ id: `g${quantity}`, verb: 'gives' as const, target: { kind: 'resource' as const, id: 'game:or' }, quantity, certainty: 'always' as const }];
    let pack = addLocation(createPack('hub')).pack;
    pack.sheets.find((s) => s.role === 'location')!.faces.forEach((f) => f.blocks.push({ ...createBlock('step'), effects: gold('1') }));
    const added = addSkeletonSheet(pack, 'simpleDay');
    pack = added.pack;
    pack.sheets.find((s) => s.id === added.sheet.id)!.faces[0].blocks.push({ ...createBlock('step'), effects: gold('10') });
    const sim = simulateHub(pack, 5);
    const or = sim.series.find((s) => s.key === 'game:or')!;
    // One visit on day 1, then the day sheet alone.
    expect(or.points[1].mid - or.points[0].mid).toBe(10);
  });

  it('keeps its sheets when the type changes', () => {
    const pack = linear();
    expect(setPackType(pack, 'hub').sheets).toBe(pack.sheets);
  });
});
