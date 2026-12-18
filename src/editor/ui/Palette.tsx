/** Component palette, by family. Offers only what the current position accepts. */
import { CATALOG, DESCRIPTIONS, FAMILIES } from '../../model/catalog';
import { findBlock, findFace } from '../../model/pack';
import { allowedTypes, surfaceOf } from '../../model/placement';
import type { BlockType } from '../../model/types';
import * as actions from '../actions';
import { useStore } from '../store';
import { endDrag, startDrag } from './drag';

function Group({ title, types, into }: { title: string; types: BlockType[]; into: boolean }) {
  return (
    <div class="palette-group">
      <h3>{title}</h3>
      {FAMILIES.map((family) => {
        const inFamily = types.filter((t) => CATALOG[t].family === family);
        if (!inFamily.length) return null;
        return (
          <div class="palette-family" key={family}>
            <span>{family}</span>
            {inFamily.map((t) => {
              // Not « disabled »: a component that cannot go here may still be dragged elsewhere.
              const here = actions.canInsert(t, into);
              return (
                <button
                  type="button"
                  key={t}
                  class="small"
                  title={`${DESCRIPTIONS[t]}\nClique pour l'ajouter ici, ou glisse-le sur la face.`}
                  aria-disabled={!here}
                  draggable
                  onDragStart={(e) => startDrag(e as unknown as DragEvent, t)}
                  onDragEnd={endDrag}
                  onClick={() => here && actions.insert(t, into)}
                >
                  {CATALOG[t].label}
                </button>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

export function Palette() {
  const pack = useStore((s) => s.history.present);
  const selectedId = useStore((s) => s.selectedBlockId);
  const activeFaceId = useStore((s) => s.activeFaceId);
  // Re-render on selection and pack changes (canInsert reads the store).
  void pack;
  const loc = selectedId ? findBlock(pack, selectedId) : undefined;
  const face = loc ? { sheet: loc.sheet, faceIndex: loc.faceIndex } : activeFaceId ? findFace(pack, activeFaceId) : undefined;
  if (!face) return null;
  const surface = surfaceOf(face.sheet, face.faceIndex);
  const container = loc && CATALOG[loc.block.type].accepts ? loc.block : undefined;
  const sameLevel = loc?.parent ? allowedTypes(surface, loc.parent) : allowedTypes(surface);
  return (
    <section class="palette" aria-label="Palette de composants">
      {container && <Group title={`Dans ce composant (${CATALOG[container.type].label})`} types={allowedTypes(surface, container)} into />}
      <Group title={loc ? 'Après la sélection' : 'À la fin de la face'} types={sameLevel} into={false} />
    </section>
  );
}
