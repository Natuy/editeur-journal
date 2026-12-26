/** Choice of a player element; for one of a group, a second menu says which copy it is about. */
import { aimAt, aimChoices, baseId, elementName, menuName, whoOf } from '../../model/player';
import type { PackData, PlayerElement } from '../../model/types';

export function WhoSelect({ data, use, value, onChange }: { data: PackData; use: 'test' | 'effect' | 'life'; value: string; onChange: (id: string) => void }) {
  const who = whoOf(value);
  if (!who) return null;
  const choices = aimChoices(data, value, use);
  return (
    <select aria-label="Qui" value={who} onChange={(e) => onChange(aimAt(value, e.currentTarget.value))}>
      {!choices.some((c) => c.who === who) && <option value={who}>{/\(([^)]*)\)$/.exec(elementName(value, data))?.[1] ?? 'introuvable'}</option>}
      {choices.map((c) => (
        <option key={c.who} value={c.who}>
          {c.label}
        </option>
      ))}
    </select>
  );
}

export function ElementSelect(props: {
  label: string;
  data: PackData;
  /** As the menus list them: once each. */
  elements: PlayerElement[];
  use: 'test' | 'life';
  value: string;
  onChange: (id: string) => void;
  /** First line of the menu, for no element. */
  none?: string;
}) {
  const { data, elements, use, value, onChange, none } = props;
  const listed = elements.find((e) => baseId(e.id) === baseId(value));
  // On a sheet where one attacks and the same is hit, « celui qui attaque » is the usual choice.
  const pick = (id: string) => onChange(use === 'life' && whoOf(id) ? aimAt(id, 'actor') : id);
  return (
    <>
      <select aria-label={props.label} value={listed?.id ?? value} onChange={(e) => pick(e.currentTarget.value)}>
        {none !== undefined && <option value="">{none}</option>}
        {value && !listed && <option value={value}>{elementName(value, data)}</option>}
        {elements.map((e) => (
          <option key={e.id} value={e.id}>
            {menuName(e)}
          </option>
        ))}
      </select>
      <WhoSelect data={data} use={use} value={value} onChange={onChange} />
    </>
  );
}
