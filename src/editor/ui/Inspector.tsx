/** Parameter panel: the selected component, or the sheet, or the pack. */
import { declaredEffects } from '../../model/effects';
import { sameNameEnemy } from '../../model/enemies';
import { CATALOG, DESCRIPTIONS, EFFECT_TYPES, NIGHT_ROW_FIELDS, type Field } from '../../model/catalog';
import { DATA_SECTIONS, refName } from '../../model/data';
import { allSheets, creationNumbers, faceName, findBlock, packFormat, parseDays, PACK_TYPE_LABELS, ROLE_LABELS, sheetLabel, sheetRoles, stepNumbers, technicalSheetText } from '../../model/pack';
import { PlayerPanel } from './PlayerPanel';
import { UniversePanel } from './UniversePanel';
import { toPlain } from '../../model/richtext';
import { PACK_TYPES, type Block, type Pack, type PackData, type PackType, type Sheet, type SheetRole } from '../../model/types';
import { FORMATS, TEMPLATES, type FormatId } from '../../config/formats';
import * as actions from '../actions';
import { addDefeatFromLibrary, exportGame, importGame, library, publishPackEchoes, removeFromLibrary, moveCreationToGame, resetCharacterFlap, resetCreationSheet, saveBlockToLibrary, saveDefeatToLibrary } from '../game';
import { pdfExporter } from '../../export/pdf';
import { LIBRARY_TYPES } from '../../model/library';
import { getGame } from '../../model/game';
import { campaignIndexOf, useStore } from '../store';
import { CombatSummary } from './CombatEditor';
import { EffectsEditor, TextLinkOfBlock } from './Effects';
import { PackCampaignFields } from './Campaign';
import { FieldEditor, ListField, NumberField, RefTextField, TextField, visibleFields } from './Fields';
import { useRef, useState } from 'preact/hooks';
import { describe } from '../../layout/overflow';

/** Short description of a block, for lists and the tree. */
export function blockSummary(block: Block, numbers: Map<string, number>, data?: PackData): string {
  const p = block.params as Record<string, unknown>;
  switch (block.type) {
    case 'step':
      return `§${numbers.get(block.id) ?? '?'} ${block.params.title}`;
    case 'dayHeader':
      return `Jour ${block.params.day}`;
    case 'paragraph':
    case 'lede':
    case 'turnHint':
      return toPlain(block.params.text).slice(0, 40);
    case 'enemy':
      return block.params.name;
    case 'track':
    case 'counter':
      return block.params.label;
    case 'checkbox':
      return (block.params.ref && data && refName(data, block.params.ref)) || block.params.label;
    case 'list':
      return toPlain(block.params.items[0]?.text ?? []).slice(0, 40);
    case 'defeatBox': {
      const d = data?.defeats.find((x) => x.id === block.params.defeat);
      return d ? `${d.symbol} ${d.title}` : '';
    }
    case 'echoLine':
      return data?.echoes.find((x) => x.id === block.params.echo)?.subject ?? '';
    case 'nextPack':
      return `Pack ${block.params.number} · ${block.params.title}`;
    case 'pocket':
      return block.params.sheetName;
    case 'freeText':
    case 'traitBox':
      return block.params.placeholder.slice(0, 40);
    case 'helpBox':
      return toPlain(block.params.text[0] ?? []).slice(0, 40);
    default:
      return typeof p.title === 'string' ? p.title : typeof p.text === 'string' ? p.text : '';
  }
}

const mm = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });

function ChildSize({ id }: { id: string }) {
  const size = useStore((s) => s.blockSizes.get(id));
  return size === undefined ? null : <small class="muted"> · {mm.format(size)} mm</small>;
}

/** Writing aid: height the block takes on its face, and what is left. */
function BlockSize({ block, faceId }: { block: Block; faceId: string }) {
  const size = useStore((s) => s.blockSizes.get(block.id));
  const face = useStore((s) => s.overflow.get(faceId));
  if (size === undefined || !face) return null;
  const share = Math.round((size / face.availableMm) * 100);
  const left = face.availableMm - face.usedMm;
  return (
    <p class="block-size muted small" title="Hauteur occupée sur la face, marges comprises">
      Occupe {mm.format(size)} mm ({share} % de la face) ·{' '}
      {left >= 0 ? `reste ${mm.format(left)} mm sur la face` : `la face dépasse de ${mm.format(-left)} mm`}
    </p>
  );
}

function BlockFields({ fields, block }: { fields: Field[]; block: Block }) {
  const params = block.params as Record<string, unknown>;
  return (
    <>
      {visibleFields(fields, params).map((field) => (
        <FieldEditor
          key={field.key}
          field={field}
          value={params[field.key]}
          onChange={(value, fieldKey) => actions.updateBlock(block.id, { [field.key]: value }, fieldKey)}
        />
      ))}
    </>
  );
}

/** The settings seldom needed, folded unless the block uses one. */
function RareFields({ fields, block, pack }: { fields: Field[]; block: Block; pack: Pack }) {
  const params = block.params as Record<string, unknown>;
  const [open, setOpen] = useState(() => visibleFields(fields, params).some((f) => f.rare!(params)));
  return (
    <details class="rare-fields" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>Réglages rares</summary>
      {block.type === 'enemy' && <EnemyLink block={block} pack={pack} />}
      <BlockFields fields={fields} block={block} />
    </details>
  );
}

function BlockPanel({ block, pack }: { block: Block; pack: Pack }) {
  const def = CATALOG[block.type];
  const loc = findBlock(pack, block.id)!;
  const numbers = new Map([...creationNumbers(pack), ...stepNumbers(pack)]);
  const [tab, setTab] = useState<'params' | 'effects'>('params');
  const hasEffects = EFFECT_TYPES.includes(block.type);
  const effectsTab = hasEffects && tab === 'effects';
  return (
    <section class="panel" aria-label={`Paramètres : ${def.label}`}>
      <header class="panel-head">
        <h2 title={DESCRIPTIONS[block.type]}>{def.label}</h2>
        <div class="panel-actions">
          <button type="button" class="icon" title="Monter (Alt+↑)" disabled={loc.index === 0} onClick={() => actions.moveSelected(-1)}>
            ↑
          </button>
          <button type="button" class="icon" title="Descendre (Alt+↓)" disabled={loc.index === loc.list.length - 1} onClick={() => actions.moveSelected(1)}>
            ↓
          </button>
          <button type="button" class="small" title="Dupliquer (Ctrl+D)" onClick={actions.duplicateSelected}>
            Dupliquer
          </button>
          <button type="button" class="small danger" title="Supprimer (Suppr)" onClick={actions.removeSelected}>
            Supprimer
          </button>
          {LIBRARY_TYPES.includes(block.type) && (
            <button
              type="button"
              class="small"
              title="Garder ce composant comme modèle, disponible dans la palette de tous les packs"
              onClick={() => {
                const name = prompt('Nom du modèle dans la bibliothèque :', blockSummary(block, numbers, pack.data) || def.label);
                if (name) saveBlockToLibrary(block.id, name);
              }}
            >
              Mettre en bibliothèque
            </button>
          )}
        </div>
        <BlockSize block={block} faceId={loc.face.id} />
        {loc.parent && (
          <button type="button" class="link" title={DESCRIPTIONS[loc.parent.type]} onClick={() => actions.selectBlock(loc.parent!.id)}>
            ← Dans : {CATALOG[loc.parent.type].label} {blockSummary(loc.parent, numbers, pack.data)}
          </button>
        )}
      </header>
      {hasEffects && (
        <div class="tabs" role="tablist">
          <button type="button" role="tab" aria-selected={!effectsTab} onClick={() => setTab('params')}>
            Paramètres
          </button>
          <button type="button" role="tab" aria-selected={effectsTab} onClick={() => setTab('effects')}>
            Effets{declaredEffects(block).length ? ` (${declaredEffects(block).length})` : ''}
          </button>
        </div>
      )}
      {effectsTab ? (
        <EffectsEditor key={`fx:${block.id}`} block={block} pack={pack} />
      ) : (
        <div key={block.id}>
          {def.note && <p class="muted small">{def.note}</p>}
          <p class="muted small">Astuce : double-clique sur un texte de la face pour l'écrire directement dans la page.</p>
          <BlockFields fields={def.fields.filter((f) => !f.rare)} block={block} />
          {def.fields.some((f) => f.rare) && <RareFields fields={def.fields.filter((f) => f.rare)} block={block} pack={pack} />}
          {block.type === 'enemy' && <CombatSummary block={block} pack={pack} onOpen={() => setTab('effects')} />}
          <TextLinkOfBlock block={block} pack={pack} />
        </div>
      )}
      {!effectsTab && def.accepts && (
        <div class="children">
          <h3>Contenu</h3>
          {block.children?.length ? (
            <ol>
              {block.children.map((c) => (
                <li key={c.id}>
                  <button type="button" class="link" title={DESCRIPTIONS[c.type]} onClick={() => actions.selectBlock(c.id)}>
                    {CATALOG[c.type].label}
                    {blockSummary(c, numbers, pack.data) && <small> · {blockSummary(c, numbers, pack.data)}</small>}
                    <ChildSize id={c.id} />
                  </button>
                </li>
              ))}
            </ol>
          ) : (
            <p class="muted">Vide : ajoute du contenu avec la palette (« Dans ce composant »).</p>
          )}
        </div>
      )}
    </section>
  );
}

function FlapPanel() {
  return (
    <section class="panel" aria-label="Rabat quêtes">
      <header class="panel-head">
        <h2>Rabat quêtes</h2>
      </header>
      <p class="muted">
        Un rabat propre au pack, sur deux colonnes : mention de face, titres de rubrique, compteurs, cases à cocher et pistes de
        cases. Les cases et les compteurs peuvent renvoyer aux données du pack : un renommage s'y reporte.
      </p>
    </section>
  );
}

function CreationPanel({ pack }: { pack: Pack }) {
  return (
    <section class="panel" aria-label="Feuille de création">
      <header class="panel-head">
        <h2>Feuille de création</h2>
      </header>
      <p class="notice-inline">
        Cette feuille est <b>commune à tous les packs</b> : le joueur crée son personnage une seule fois. Elle est enregistrée dans le fichier du
        jeu, pas avec le pack, et le PDF d'un pack ne l'imprime pas.
      </p>
      <p class="muted small">N'y mets rien qui dépende d'un pack : ses repères, ses quêtes et ses environnements n'existent pas dans les autres.</p>
      <div class="panel-actions">
        <button type="button" class="small" onClick={() => void pdfExporter.exportPdf(pack, packFormat(pack), 'creation')}>
          Imprimer / PDF de cette feuille
        </button>
        <button
          type="button"
          class="small"
          onClick={() => {
            if (confirm('Remplacer la feuille de création par celle par défaut ? (Ctrl+Z pour annuler)')) resetCreationSheet();
          }}
        >
          Rétablir la feuille par défaut
        </button>
      </div>
    </section>
  );
}

function CharacterFlapPanel() {
  const gameInput = useRef<HTMLInputElement>(null);
  const published = getGame().echoes;
  const packs = [...new Set(published.map((e) => e.pack))];
  return (
    <section class="panel" aria-label="Rabat personnage">
      <header class="panel-head">
        <h2>Rabat personnage</h2>
      </header>
      <p class="notice-inline">
        Ce rabat est <b>commun à tous les packs</b> : il n'est pas enregistré avec le pack, mais dans le fichier du jeu (gardé
        par le navigateur). Une modification s'applique à tous les packs.
      </p>
      <p class="muted small">
        Il montre les éléments du joueur (PV, Fatigue, Force, Or…), que tu déclares une fois pour toute la campagne.
      </p>
      <div class="panel-actions">
        <button type="button" class="small" onClick={actions.showPlayer}>
          Éléments du joueur
        </button>
        <button type="button" class="small" onClick={() => exportGame()}>
          Exporter le fichier du jeu
        </button>
        <button type="button" class="small" onClick={() => gameInput.current?.click()}>
          Importer un fichier du jeu…
        </button>
        <button
          type="button"
          class="small"
          title="Remplacer ce rabat par le rabat par défaut (version imprimée). Annulable."
          onClick={() => {
            if (confirm('Remplacer le rabat personnage par le rabat par défaut ? (Ctrl+Z pour annuler)')) resetCharacterFlap();
          }}
        >
          Rétablir le rabat par défaut
        </button>
        <input
          ref={gameInput}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(e) => {
            void importGame(e.currentTarget.files);
            e.currentTarget.value = '';
          }}
        />
      </div>
      <h3>Échos des packs publiés</h3>
      <p class="muted small">
        Le renvoi d'écho (« @ » dans un texte) propose les échos de ce pack et ceux des packs publiés.
        {packs.length ? ` Bibliothèque : ${packs.join(', ')}.` : ' La bibliothèque est vide.'}
      </p>
      <button type="button" class="small" onClick={publishPackEchoes}>
        Ajouter les échos de ce pack à la bibliothèque
      </button>
    </section>
  );
}

function FolderPanel() {
  return (
    <section class="panel" aria-label="Chemise">
      <header class="panel-head">
        <h2>Chemise</h2>
      </header>
      <p class="muted">
        Créée d'office, impossible à supprimer. Ses quatre faces ont un rôle fixe : couverture, défaite, bilan (lue une fois
        toutes les feuilles jouées, ses étapes suivent celles des feuilles ; pour un hub, le départ vers une expédition, la chemise restant
        ouverte) et dos. Chaque face n'accepte que ses composants.
      </p>
      <p class="muted small">
        Le numéro, le titre, le synopsis et la fiche technique viennent de la fiche du pack ; les encarts de défaite et les lignes
        d'écho, des données du pack.
      </p>
    </section>
  );
}

/** How a sheet of each role is played, for the author. */
const ROLE_NOTES: Partial<Record<SheetRole, string>> = {
  day: 'Se joue dans l’ordre, recto puis verso.',
  creation: 'Se joue avant le premier jour.',
  reference: 'Ne se joue pas : se consulte à tout moment (règles, carte, index des lieux, calendrier, nuits).',
  location: 'Recto à la première visite, verso aux visites suivantes ; les lieux se visitent dans n’importe quel ordre.',
  event: 'Rattachée à un jour du calendrier : recto lu ce jour-là avant la première visite, verso le lendemain matin.',
  return: 'Appartient à l’expédition mais se joue dans le hub, au retour.',
  replacement: 'Prend la place d’une feuille de lieu du hub, au retour dans le hub. Pour un petit changement, fais plutôt réagir la feuille du hub à un écho.',
};

/** The sheets that need a section of the pack data, before it has any item. */
const SECTION_ROLES: Partial<Record<keyof PackData, SheetRole>> = { locations: 'location', events: 'event' };

/** Choice of the location or event a sheet is for. */
function ItemSelect(props: { label: string; value?: string; items: { id: string; label: string }[]; note: string; onChange: (id: string) => void }) {
  return (
    <div class="field">
      <label for="sheet-item">{props.label}</label>
      <select id="sheet-item" value={props.value ?? ''} onChange={(e) => props.onChange(e.currentTarget.value)}>
        <option value="">Choisir…</option>
        {props.items.map((i) => (
          <option key={i.id} value={i.id}>
            {i.label}
          </option>
        ))}
      </select>
      <p class="muted small">{props.note}</p>
    </div>
  );
}

/** Replacement sheet: the hub's location it is for, and the outcome of an echo it depends on, if any. */
function ReplacementFields({ sheet, pack }: { sheet: Sheet; pack: Pack }) {
  const campaign = useStore((s) => campaignIndexOf(s));
  const hub = pack.links.hub ? campaign?.packs.get(pack.links.hub.pack) : undefined;
  const items = [...(hub?.data.locations ?? [])].sort((a, b) => a.number - b.number).map((l) => ({ id: l.id, label: `${l.number} · ${l.name}` }));
  // The hub is absent, or no longer has the location: the choice stays shown under the name kept.
  if (sheet.item && !items.some((i) => i.id === sheet.item)) items.push({ id: sheet.item, label: `${sheet.location ? `${sheet.location.number} · ${sheet.location.name}` : '?'} (${hub ? 'supprimé' : 'hub absent'})` });
  const outcomes = (data: PackData | undefined, group: string, other?: string) =>
    (data?.echoes ?? []).flatMap((e) =>
      e.outcomes.map((outcome) => ({ group, label: `${e.subject} : ${outcome}`, condition: { ...(other ? { pack: other } : {}), id: e.id, outcome, subject: e.subject } })),
    );
  const choices = [...outcomes(pack.data, 'Échos de cette expédition'), ...outcomes(hub?.data, `Échos de ${hub?.shortTitle ?? 'la ville'}`, hub?.id)];
  const keyOf = (c: Sheet['condition']) => (c ? JSON.stringify([c.pack ?? '', c.id, c.outcome]) : '');
  const current = keyOf(sheet.condition);
  return (
    <>
      <ItemSelect
        label="Lieu remplacé"
        value={sheet.item}
        items={items}
        onChange={(id) => actions.setReplacedLocation(sheet.id, id)}
        note={
          !pack.links.hub
            ? 'Choisis d’abord le hub dont part ce pack, dans la fiche du pack.'
            : hub
              ? 'La feuille garde le numéro et le nom du lieu. La consigne de remplacement s’écrit toute seule sur la feuille de retour.'
              : 'Le hub n’est pas ouvert : ouvre la campagne pour choisir un lieu.'
        }
      />
      <div class="field">
        <label for="sheet-condition">Condition (facultative)</label>
        <select
          id="sheet-condition"
          value={current}
          onChange={(e) => {
            const key = e.currentTarget.value;
            actions.setReplacementCondition(sheet.id, choices.find((c) => keyOf(c.condition) === key)?.condition);
          }}
        >
          <option value="">Aucune : remplace à chaque retour</option>
          {current && !choices.some((c) => keyOf(c.condition) === current) && (
            <option value={current}>
              {sheet.condition!.subject} : {sheet.condition!.outcome} (introuvable)
            </option>
          )}
          {[...new Set(choices.map((c) => c.group))].map((group) => (
            <optgroup key={group} label={group}>
              {choices
                .filter((c) => c.group === group)
                .map((c) => (
                  <option key={keyOf(c.condition)} value={keyOf(c.condition)}>
                    {c.label}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </div>
    </>
  );
}

function SheetPanel({ sheet, pack }: { sheet: Sheet; pack: Pack }) {
  const [days, setDays] = useState(sheet.days.join(', '));
  if (sheet.role === 'questFlap') return <FlapPanel />;
  if (sheet.role === 'characterFlap') return <CharacterFlapPanel />;
  if (sheet === pack.creationSheet) return <CreationPanel pack={pack} />;
  if (sheet.role === 'folder') return <FolderPanel />;
  const index = pack.sheets.indexOf(sheet);
  return (
    <section class="panel" aria-label="Paramètres de la feuille" key={sheet.id}>
      <header class="panel-head">
        <h2>
          {sheetLabel(pack, sheet)} · {TEMPLATES[sheet.template].label.toLowerCase()}
        </h2>
        <div class="panel-actions">
          <button type="button" class="icon" title="Monter la feuille" disabled={index === 0} onClick={() => actions.moveSheet(sheet.id, index - 1)}>
            ↑
          </button>
          <button type="button" class="icon" title="Descendre la feuille" disabled={index === pack.sheets.length - 1} onClick={() => actions.moveSheet(sheet.id, index + 1)}>
            ↓
          </button>
          <button
            type="button"
            class="small danger"
            onClick={() => {
              if (confirm('Supprimer cette feuille et tout son contenu ?')) actions.removeSheet(sheet.id);
            }}
          >
            Supprimer la feuille
          </button>
        </div>
      </header>
      {sheet.role === 'creation' && (
        <p class="notice-inline">
          La feuille de création est <b>commune à tous les packs</b>.{' '}
          <button
            type="button"
            class="small"
            onClick={() => {
              if (confirm('Remplacer la feuille de création commune par celle-ci, et la retirer du pack ? (Ctrl+Z pour annuler)')) moveCreationToGame(sheet.id);
            }}
          >
            Ranger celle-ci dans le jeu
          </button>
        </p>
      )}
      <div class="field">
        <label for="sheet-role">Rôle de la feuille</label>
        <select id="sheet-role" value={sheet.role} onChange={(e) => actions.setSheetRole(sheet.id, e.currentTarget.value as SheetRole)}>
          {[...new Set([...sheetRoles(pack), sheet.role])].map((role) => (
            <option key={role} value={role}>
              {ROLE_LABELS[role]}
            </option>
          ))}
        </select>
        <p class="muted small">{ROLE_NOTES[sheet.role]}</p>
      </div>
      {(sheet.role === 'day' || sheet.role === 'creation') && (
        <TextField
          label="Jours couverts (ex. 1, ou 2-4)"
          value={days}
          onChange={(v) => {
            setDays(v);
            actions.setSheetDays(sheet.id, parseDays(v));
          }}
        />
      )}
      {(sheet.role === 'reference' || sheet.role === 'return') && (
        <TextField label="Nom dans l'arborescence" value={sheet.name ?? ''} onChange={(v) => actions.setSheetName(sheet.id, v)} />
      )}
      {sheet.role === 'location' && (
        <ItemSelect
          label="Lieu"
          value={sheet.item}
          items={[...pack.data.locations].sort((a, b) => a.number - b.number).map((l) => ({ id: l.id, label: `${l.number} · ${l.name}` }))}
          onChange={(id) => actions.setSheetItem(sheet.id, id)}
          note="Numéro, nom, symbole de défaite et condition d'accès se déclarent dans « Données du pack », rubrique Lieux."
        />
      )}
      {sheet.role === 'replacement' && <ReplacementFields sheet={sheet} pack={pack} />}
      {sheet.role === 'event' && (
        <ItemSelect
          label="Événement"
          value={sheet.item}
          items={[...pack.data.events].sort((a, b) => a.day - b.day).map((e) => ({ id: e.id, label: `Jour ${e.day} · ${e.code ? `${e.code} · ` : ''}${e.name}` }))}
          onChange={(id) => actions.setSheetItem(sheet.id, id)}
          note="Jour, code, nom et effet résumé se déclarent dans « Données du pack », rubrique Événements datés."
        />
      )}
      <p class="muted">Sélectionne un composant sur la face pour le paramétrer, ou ajoute-en un avec la palette.</p>
      <FaceSpace sheet={sheet} pack={pack} />
    </section>
  );
}

/** Writing aid: what takes room on each face of the sheet, largest first. */
function FaceSpace({ sheet, pack }: { sheet: Sheet; pack: Pack }) {
  const sizes = useStore((s) => s.blockSizes);
  const overflow = useStore((s) => s.overflow);
  const numbers = stepNumbers(pack);
  return (
    <div class="face-space">
      <h3>Place occupée</h3>
      {sheet.faces.map((face, i) => {
        const result = overflow.get(face.id);
        if (!result) return null;
        const rows = face.blocks
          .map((b) => ({ block: b, size: sizes.get(b.id) ?? 0 }))
          .filter((r) => r.size > 0)
          .sort((a, b) => b.size - a.size);
        return (
          <details key={face.id} open={!result.fits}>
            <summary>
              {faceName(sheet, i)} · {describe(result)}
            </summary>
            <ol>
              {rows.map(({ block, size }) => (
                <li key={block.id}>
                  <button type="button" class="link" onClick={() => actions.selectBlock(block.id)}>
                    <span class="face-space-bar" style={{ width: `${Math.min(100, (size / result.availableMm) * 100)}%` }} />
                    {CATALOG[block.type].label}
                    {blockSummary(block, numbers, pack.data) && <small> · {blockSummary(block, numbers, pack.data).slice(0, 30)}</small>}
                    <small class="muted"> · {mm.format(size)} mm</small>
                  </button>
                </li>
              ))}
            </ol>
          </details>
        );
      })}
    </div>
  );
}

function PackPanel({ pack }: { pack: Pack }) {
  return (
    <section class="panel" aria-label="Fiche du pack">
      <header class="panel-head">
        <h2>Fiche du pack</h2>
      </header>
      <div class="field">
        <label for="pack-format">Format des pages</label>
        <select id="pack-format" value={packFormat(pack).id} onChange={(e) => actions.setFormat(e.currentTarget.value as FormatId)}>
          {Object.values(FORMATS).map((f) => (
            <option key={f.id} value={f.id}>
              {f.label}
            </option>
          ))}
        </select>
        <p class="muted small">Toutes les faces du pack, l'aperçu, le contrôle de débordement et l'impression suivent ce format.</p>
      </div>
      <div class="field">
        <label for="pack-type">Type du pack</label>
        <select id="pack-type" value={pack.type} onChange={(e) => actions.setPackType(e.currentTarget.value as PackType)}>
          {PACK_TYPES.map((t) => (
            <option key={t} value={t}>
              {PACK_TYPE_LABELS[t]}
            </option>
          ))}
        </select>
        <p class="muted small">
          Décide de la face 3 de la chemise : bilan (linéaire), départ vers une expédition (hub), bilan puis renvoi vers la feuille de retour
          (expédition). Les feuilles se mélangent : un pack linéaire peut avoir des lieux, un hub des feuilles de jours.
        </p>
      </div>
      <NumberField label="Numéro" value={pack.number} min={1} onChange={(v) => actions.updatePack({ number: v }, 'number')} />
      <TextField label="Titre" value={pack.title} onChange={(v) => actions.updatePack({ title: v }, 'title')} />
      <TextField label="Synopsis" multiline value={pack.synopsis} onChange={(v) => actions.updatePack({ synopsis: v }, 'synopsis')} />
      <RefTextField field={{ label: pack.type === 'hub' ? 'Règles nouvelles' : 'Règle nouvelle' }} value={pack.newRule} onChange={(v) => actions.updatePack({ newRule: v }, 'newRule')} />
      {pack.type === 'hub' && (
        <TextField label="Cadre du hub (fiche technique)" value={pack.setting} placeholder="ville semi-ouverte" onChange={(v) => actions.updatePack({ setting: v }, 'setting')} />
      )}
      <NumberField
        label="Numéro de la première étape"
        value={pack.firstStepNumber}
        min={0}
        onChange={(v) => actions.updatePack({ firstStepNumber: v }, 'firstStepNumber')}
      />
      <PackCampaignFields pack={pack} />
      <ListField
        field={{
          kind: 'list',
          key: 'nightRows',
          label: 'Lignes communes de la nuit',
          itemLabel: 'Ligne',
          fields: NIGHT_ROW_FIELDS.filter((f) => f.key !== 'quest'),
          newItem: () => ({ action: 'Action', status: 'optional', effect: '', quest: false }),
        }}
        value={pack.nightRows as unknown as Record<string, unknown>[]}
        onChange={(v, key) => actions.setNightRows(v as unknown as Pack['nightRows'], key)}
      />
      <p class="muted small">Elles ouvrent chaque liste de nuit qui le demande (case « lignes communes »).</p>
      <p class="tech">Fiche technique : {technicalSheetText(pack)}</p>
      <p class="muted small">Calculée : jours et feuilles (la feuille de création n'est pas comptée).</p>
      <LibraryPanel />
    </section>
  );
}

/** Encarts de défaite: keep one in the game library, or take one from it. */
function DefeatLibrary({ pack }: { pack: Pack }) {
  useStore((s) => s.gameRevision);
  const models = library().filter((x) => x.kind === 'defeat');
  return (
    <div class="library-box">
      <h4>Bibliothèque du jeu</h4>
      <div class="panel-actions">
        {pack.data.defeats.map((d) => (
          <button type="button" class="small" key={d.id} title="Garder cet encart pour les autres packs" onClick={() => saveDefeatToLibrary(d.id)}>
            Garder {d.symbol} {d.title}
          </button>
        ))}
      </div>
      {models.length ? (
        <ul>
          {models.map((m) => (
            <li key={m.id}>
              {m.name}{' '}
              <button type="button" class="link" onClick={() => addDefeatFromLibrary(m.id)}>
                Ajouter à ce pack
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p class="muted small">Aucun encart gardé pour l'instant.</p>
      )}
    </div>
  );
}

/** The game library: models kept for every pack. */
function LibraryPanel() {
  useStore((s) => s.gameRevision);
  const items = library();
  return (
    <div class="library-box">
      <h3>Bibliothèque du jeu</h3>
      <p class="muted small">
        Ennemis et encarts gardés comme modèles, disponibles dans tous les packs : les composants dans la palette, les encarts de défaite
        dans les données du pack. Elle est gardée par le navigateur avec le fichier du jeu (Exporter le fichier du jeu, dans le rabat
        personnage, pour la transporter).
      </p>
      {items.length ? (
        <ul>
          {items.map((m) => (
            <li key={m.id}>
              {m.kind === 'block' ? CATALOG[m.block.type].label : 'Encart de défaite'} · {m.name}{' '}
              <button
                type="button"
                class="link danger"
                onClick={() => {
                  if (confirm(`Retirer « ${m.name} » de la bibliothèque ?`)) removeFromLibrary(m.id);
                }}
              >
                Retirer
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p class="muted small">Vide : sélectionne un Bloc ennemi ou un encart et clique « Mettre en bibliothèque ».</p>
      )}
    </div>
  );
}

/** Pack data: repères, quêtes, pistes, ressources, environnements, encarts de défaite, échos. */
function DataPanel({ pack }: { pack: Pack }) {
  return (
    <section class="panel" aria-label="Données du pack">
      <header class="panel-head">
        <h2>Données du pack</h2>
      </header>
      <p class="muted small">
        Déclarés une fois, les éléments sont repris par les composants (mots-clés avec « @ », cases, compteurs, pistes, en-têtes
        de jour, effets). Un renommage se reporte partout.
      </p>
      {DATA_SECTIONS.map((section) => {
        const items = pack.data[section.kind] as unknown as Record<string, unknown>[];
        // Sections usual in another type of pack (locations, events…) are hidden until the pack uses them.
        const used = items.length > 0 || pack.sheets.some((s) => s.role === SECTION_ROLES[section.kind]);
        if (section.types && !section.types.includes(pack.type) && !used) return null;
        return (
          <details class="data-section" key={section.kind} open={section.kind === 'landmarks'}>
            <summary>
              {section.label} <small>{items.length}</small>
            </summary>
            <ListField
              field={{ kind: 'list', key: section.kind, label: section.label, itemLabel: section.itemLabel, fields: section.fields, newItem: section.newItem }}
              value={items}
              onChange={(v, key) => actions.updateData(section.kind, v as unknown as PackData[typeof section.kind], key)}
            />
            {section.kind === 'defeats' && <DefeatLibrary pack={pack} />}
          </details>
        );
      })}
    </section>
  );
}

export function Inspector() {
  const pack = useStore((s) => s.history.present);
  const selectedId = useStore((s) => s.selectedBlockId);
  const sheetId = useStore((s) => s.inspectSheetId);
  const dataPanel = useStore((s) => s.dataPanel);
  const revision = useStore((s) => s.externalRevision);
  const block = selectedId ? findBlock(pack, selectedId)?.block : undefined;
  if (block) return <BlockPanel block={block} pack={pack} />;
  if (dataPanel === 'player') return <PlayerPanel key={revision} pack={pack} />;
  if (dataPanel === 'universe') return <UniversePanel key={revision} pack={pack} />;
  if (dataPanel) return <DataPanel pack={pack} />;
  const sheet = allSheets(pack).find((s) => s.id === sheetId);
  // One panel per sheet: its fields start from that sheet's values (and again after an undo).
  if (sheet) return <SheetPanel key={`${sheet.id}:${revision}`} sheet={sheet} pack={pack} />;
  return <PackPanel pack={pack} />;
}

/**
 * Bloc ennemi: declare its card in the pack data, or (an enemy copied from
 * the library, or written before lot 9) link it to the declared enemy of
 * the same name.
 */
function EnemyLink({ block, pack }: { block: Extract<Block, { type: 'enemy' }>; pack: Pack }) {
  if (block.params.enemy) {
    const declared = pack.data.enemies.find((e) => e.id === block.params.enemy);
    return <p class="muted small">{declared ? `Carte lue dans les données du pack (« ${declared.name} ») : modifie-la dans « Données du pack ».` : "L'ennemi visé n'est plus déclaré."}</p>;
  }
  const same = sameNameEnemy(block.params, pack.data);
  return (
    <div class="field">
      {same ? (
        <button type="button" class="small" onClick={() => actions.linkEnemyOfBlock(block.id, same.id)}>
          « {same.name} » est déclaré : convertir en renvoi
        </button>
      ) : (
        <button type="button" class="small" onClick={() => actions.declareEnemyOfBlock(block.id)}>
          Déclarer dans les données et y renvoyer
        </button>
      )}
    </div>
  );
}
