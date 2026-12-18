import { describe, expect, it } from 'vitest';
import { runChecks } from '../src/model/checks';
import { parse, serialize } from '../src/model/file';
import { findBlock, listSteps } from '../src/model/pack';
import { linkRich, linkText, refIndex, refNumbers, showRefs } from '../src/model/refs';
import { examplePack } from '../src/samples/creuxval/pack';
import { createBlock, insertBlock } from '../src/model/pack';

describe('renvois written in texts', () => {
  it('links « §N » and « jour N » to the step and the day header, and shows their numbers', () => {
    const pack = examplePack();
    const index = refIndex(pack);
    const linked = linkText('Voir §12 ; jours 2 à 4, puis jours 5, 6 et 7. Jour 9 : rien.', index);
    expect(linked).toContain(`{§:${index.steps.get(12)}}`);
    expect(linked).toContain(`{jour:${index.days.get(2)}} à {jour:${index.days.get(4)}}`);
    expect(linked).toContain('Jour 9');
    expect(showRefs(linked, refNumbers(pack))).toBe('Voir §12 ; jours 2 à 4, puis jours 5, 6 et 7. Jour 9 : rien.');
    expect(linkText(linked, index)).toBe(linked);
    const rt = linkRich([{ type: 'text', text: 'Va au §3 au jour 2.', marks: ['bold'] }], index);
    expect(rt.map((i) => i.type)).toEqual(['text', 'stepRef', 'text', 'dayRef', 'text']);
  });

  it('the example pack has its reminders, banners and notes linked; they follow a renumbering', () => {
    const pack = examplePack();
    const landmark = pack.data.landmarks.find((l) => l.name === 'Chemin du sanctuaire')!;
    expect(landmark.reminder).toMatch(/\{§:/);
    expect(showRefs(landmark.reminder, refNumbers(pack))).toBe('Pas de test au boyau effondré (§12).');
    // A new step before §12: the reminder reads §13.
    const first = listSteps(pack)[1];
    const loc = findBlock(pack, first.id)!;
    const next = insertBlock(pack, createBlock('step'), { faceId: loc.face.id, index: loc.index });
    expect(showRefs(landmark.reminder, refNumbers(next))).toBe('Pas de test au boyau effondré (§13).');
    // Saved and opened again: unchanged.
    expect(parse(serialize(pack)).pack.data.landmarks.find((l) => l.id === landmark.id)!.reminder).toBe(landmark.reminder);
  });

  it('reports the renvois that point nowhere', () => {
    const pack = examplePack();
    pack.data.landmarks[0].reminder = 'Voir §99.';
    const note = pack.questFlap.faces[0].blocks.find((b) => b.type === 'faceNote')!;
    (note.params as { text: string }).text = 'Au jour 12.';
    const messages = runChecks(pack).map((i) => `${i.where} : ${i.message}`);
    expect(messages).toContain(`Données du pack · Repère « ${pack.data.landmarks[0].name} » : « §99 » ne renvoie à aucune étape du pack.`);
    expect(messages).toContain("Rabat quêtes : « jour 12 » ne renvoie à aucun jour du pack (pas d'en-tête de jour 12).");
  });
});
