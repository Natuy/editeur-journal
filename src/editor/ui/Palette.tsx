/**
 * Component palette, by family. Folded by default; open, it takes the place
 * of the tree, over its whole height: the faces do not move and stay in
 * full view to drop on. Offers only what the current position accepts.
 */
import { CATALOG, DESCRIPTIONS, FAMILIES } from '../../model/catalog';
import { findBlock, findFace } from '../../model/pack';
import { allowedTypes, surfaceOf } from '../../model/placement';
import type { BlockType } from '../../model/types';
import * as actions from '../actions';
import { isCompact } from '../compact';
import { setState, useStore } from '../store';
import { endDrag, startDrag } from './drag';
import { library, placeFromLibrary } from '../game';

/** In the compact layout the palette covers the faces: once a component is placed, the face is shown again. */
function closeIfCompact(): void {
  if (isCompact()) setState({ paletteOpen: false });
}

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
                  onClick={() => {
                    if (!here) return;
                    actions.insert(t, into);
                    closeIfCompact();
                  }}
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

/** Where a library model goes from the current selection: inside the container, else after. */
function modelPosition(type: BlockType) {
  for (const into of [true, false]) {
    const at = actions.insertionPoint(type, into);
    if (at && actions.validAt(type, at)) return at;
  }
  return undefined;
}

/** Models of the game library (enemies, encarts), reused between packs. */
function LibraryGroup() {
  useStore((s) => s.gameRevision);
  const models = library().filter((x) => x.kind === 'block');
  if (!models.length) return null;
  return (
    <div class="palette-group">
      <h3>Bibliothèque</h3>
      <div class="palette-family">
        <span>Modèles</span>
        {models.map((m) => {
          if (m.kind !== 'block') return null;
          const at = modelPosition(m.block.type);
          return (
            <button
              type="button"
              key={m.id}
              class="small palette-model"
              title={`${CATALOG[m.block.type].label} de la bibliothèque du jeu.\nClique pour l'ajouter ici, ou glisse-le sur la face.`}
              aria-disabled={!at}
              draggable
              onDragStart={(e) => startDrag(e as unknown as DragEvent, m.block.type, m.id)}
              onDragEnd={endDrag}
              onClick={() => {
                if (!at) return;
                placeFromLibrary(m.id, at);
                closeIfCompact();
              }}
            >
              {m.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** The button above the faces. */
export function PaletteBar() {
  const open = useStore((s) => s.paletteOpen);
  return (
    <div class="palette-bar">
      <button type="button" class="palette-toggle" aria-expanded={open} aria-controls="palette" onClick={actions.togglePalette}>
        {open ? '− Composants' : '+ Composants'}
      </button>
      <span class="palette-hint">
        {open ? 'Clique pour ajouter, ou glisse sur la face.' : 'Ouvre la palette, ou tape « / » dans un texte de la face.'}
      </span>
    </div>
  );
}

export function Palette() {
  const pack = useStore((s) => s.history.present);
  const selectedId = useStore((s) => s.selectedBlockId);
  const activeFaceId = useStore((s) => s.activeFaceId);
  const open = useStore((s) => s.paletteOpen);
  // Re-render on selection and pack changes (canInsert reads the store).
  void pack;
  const loc = selectedId ? findBlock(pack, selectedId) : undefined;
  const face = loc ? { sheet: loc.sheet, faceIndex: loc.faceIndex } : activeFaceId ? findFace(pack, activeFaceId) : undefined;
  if (!face || !open) return null;
  const surface = surfaceOf(face.sheet, face.faceIndex);
  const container = loc && CATALOG[loc.block.type].accepts ? loc.block : undefined;
  const sameLevel = loc?.parent ? allowedTypes(surface, loc.parent) : allowedTypes(surface);
  return (
    <section class="palette" id="palette" aria-label="Palette de composants">
      <div class="palette-head">
        <h2>Composants</h2>
        <button type="button" class="palette-toggle" title="Fermer la palette" aria-label="Fermer la palette" onClick={actions.togglePalette}>
          ×
        </button>
      </div>
      {container && <Group title={`Dans ce composant (${CATALOG[container.type].label})`} types={allowedTypes(surface, container)} into />}
      <Group title={loc ? 'Après la sélection' : 'À la fin de la face'} types={sameLevel} into={false} />
      <LibraryGroup />
    </section>
  );
}
