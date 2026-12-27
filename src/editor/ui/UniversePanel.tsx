/**
 * « Univers »: what the packs that share one character have in common,
 * besides that character: a name, the words the editor prints by itself,
 * the look of the faces and the night rows of a new pack.
 */
import { useId, useRef } from 'preact/hooks';
import { NIGHT_ROW_FIELDS } from '../../model/catalog';
import { blankGame, getGame, knownGames, newGame } from '../../model/game';
import type { Look, Pack, Universe, Words } from '../../model/types';
import { BOXES, COLOR_GROUPS, DEFAULT_COLORS, DEFAULT_WORDS, FONTS, FRAMES, logoWidthMm, poorContrasts, WORD_GROUPS, type FontId } from '../../model/universe';
import { PRINT } from '../../config/formats';
import * as actions from '../actions';
import { ACCEPTED_IMAGES } from '../assets';
import { exportGame, importGame } from '../game';
import { isVector, LOGO_ROOM, logoResolution, readLogo } from '../logo';
import { pack as openPack, useStore } from '../store';
import { enterUniverse } from '../universe';
import { ListField, TextField } from './Fields';
import { Leftovers } from './Leftovers';
import { UniverseSample } from './UniverseSample';

type Change = (patch: Partial<Universe>, field: string) => void;

function ColorField({ label, value, usual, onChange }: { label: string; value: string; usual: string; onChange: (v: string) => void }) {
  return (
    <div class="color-field">
      <label>
        <input type="color" value={value} onInput={(e) => onChange(e.currentTarget.value)} />
        {label}
      </label>
      {value !== usual && (
        <button type="button" class="small" aria-label={`Couleur d'origine : ${label}`} title="Revenir à la couleur d'origine" onClick={() => onChange(usual)}>
          ↺
        </button>
      )}
    </div>
  );
}

function ShapeField({ label, value, choices, onChange }: { label: string; value: string; choices: Record<string, string>; onChange: (v: string) => void }) {
  const id = useId();
  return (
    <div class="field">
      <label for={id}>{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.currentTarget.value)}>
        {Object.entries(choices).map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </div>
  );
}

const mm = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });

function LogoField({ look, onChange }: { look: Look; onChange: Change }) {
  const file = useRef<HTMLInputElement>(null);
  const { logo } = look;
  const check = logo && logoResolution(logo);
  const choose = async (f: File | undefined) => {
    if (!f) return;
    const { id } = openPack().data.universe;
    try {
      const read = await readLogo(f);
      const now = openPack().data.universe;
      // The author may have left this universe while the image was read.
      if (now.id === id) onChange({ look: { ...now.look, logo: read } }, 'logo');
    } catch (e) {
      actions.notify(e instanceof Error ? e.message : String(e), 'error');
    }
  };
  return (
    <div class="field logo-field">
      <span class="field-label">Logo</span>
      {logo && <img src={logo.image} alt="Logo de l'univers" style={{ background: look.colors.cover }} />}
      <p class="muted small">
        Sur la couverture, au-dessus du numéro du pack, et en haut de la feuille de création, où il prend de la hauteur. {LOGO_ROOM}.
      </p>
      {logo && isVector(logo) && <p class="muted small">Image vectorielle : nette à toutes les tailles.</p>}
      {logo && check && (
        <p class={check.ok ? 'muted small' : 'warning small'} role={check.ok ? undefined : 'alert'}>
          {logo.width} × {logo.height} px, imprimé sur {mm.format(logoWidthMm(logo))} mm de large : {mm.format(check.dpi)} ppp.
          {check.ok ? ' Résolution suffisante pour l’impression.' : ` Trop petit pour l’impression (${PRINT.minDpi} ppp au moins) : il faudrait ${check.neededPx} px de large.`}
        </p>
      )}
      <div class="panel-actions">
        <button type="button" class="small" onClick={() => file.current?.click()}>
          {logo ? 'Changer de logo…' : 'Choisir un logo…'}
        </button>
        {logo && (
          <button type="button" class="small" onClick={() => onChange({ look: { ...look, logo: undefined } }, 'logo')}>
            Retirer le logo
          </button>
        )}
      </div>
      <input
        ref={file}
        type="file"
        accept={ACCEPTED_IMAGES}
        aria-label="Image du logo"
        hidden
        onChange={(e) => {
          void choose(e.currentTarget.files?.[0]);
          e.currentTarget.value = '';
        }}
      />
    </div>
  );
}

function LookFields({ look, onChange }: { look: Look; onChange: Change }) {
  const poor = poorContrasts(look);
  return (
    <details class="data-section" open>
      <summary>Apparence</summary>
      <div class="field">
        <label for="universe-font">Police</label>
        <select id="universe-font" value={look.font} onChange={(e) => onChange({ look: { ...look, font: e.currentTarget.value as FontId } }, 'font')}>
          {Object.entries(FONTS).map(([id, f]) => (
            <option key={id} value={id}>
              {f.label}
            </option>
          ))}
        </select>
        <p class="muted small">Une autre police ne prend pas la même place : regarde les débordements après l'avoir changée.</p>
      </div>
      <ShapeField label="Cadres" value={look.frames ?? ''} choices={FRAMES} onChange={(v) => onChange({ look: { ...look, frames: (v || undefined) as Look['frames'] } }, 'frames')} />
      <ShapeField label="Cases à cocher" value={look.boxes ?? ''} choices={BOXES} onChange={(v) => onChange({ look: { ...look, boxes: (v || undefined) as Look['boxes'] } }, 'boxes')} />
      <LogoField look={look} onChange={onChange} />
      {COLOR_GROUPS.map((g) => (
        <fieldset class="color-group" key={g.title}>
          <legend>{g.title}</legend>
          {g.colors.map((c) => (
            <ColorField
              key={c.key}
              label={c.label}
              value={look.colors[c.key]}
              usual={DEFAULT_COLORS[c.key]}
              onChange={(v) => onChange({ look: { ...look, colors: { ...look.colors, [c.key]: v } } }, `color:${c.key}`)}
            />
          ))}
        </fieldset>
      ))}
      {poor.length > 0 && <p class="notice-inline">Difficile à lire une fois imprimé : {poor.join(', ')}.</p>}
    </details>
  );
}

function WordFields({ words, onChange }: { words: Words; onChange: Change }) {
  return (
    <details class="data-section" id="universe-words">
      <summary>Mots imprimés</summary>
      <p class="muted small">
        Ceux que l'éditeur écrit tout seul sur les pages. Un mot laissé vide reprend celui d'origine. Les textes que tu as écrits ne changent pas.
      </p>
      {WORD_GROUPS.map((g) => (
        <fieldset class="word-group" key={g.title}>
          <legend>{g.title}</legend>
          {g.words.map((w) => (
            <div key={w.key}>
              <TextField label={w.label} value={words[w.key]} placeholder={DEFAULT_WORDS[w.key]} onChange={(v) => onChange({ words: { ...words, [w.key]: v } }, `word:${w.key}`)} />
              <p class="muted small">{w.where}</p>
            </div>
          ))}
        </fieldset>
      ))}
    </details>
  );
}

export function UniversePanel({ pack }: { pack: Pack }) {
  useStore((s) => s.gameRevision);
  const campaign = useStore((s) => s.campaign);
  const gameInput = useRef<HTMLInputElement>(null);
  const { universe } = pack.data;
  const games = knownGames();
  const foreign = universe.id !== getGame().universe.id;
  const what = campaign ? 'Cette campagne' : 'Ce pack';
  const change: Change = (patch, field) => actions.updateUniverse(patch, field);

  const go = (id: string) => {
    const game = games.find((g) => g.universe.id === id);
    if (!game) return;
    if (confirm(`${what} quitte l'univers « ${universe.name} » pour « ${game.universe.name} » : sa fiche du joueur, ses mots et ses couleurs changent. Continuer ?`)) enterUniverse(game);
  };
  const copy = () => {
    const name = prompt(`Nom du nouvel univers (une copie de « ${universe.name} ») :`, '')?.trim();
    if (name) enterUniverse(newGame(name));
  };
  const startBlank = () => {
    const name = prompt(`Nom du nouvel univers, vide. ${what} y passe et quitte la fiche du joueur de « ${universe.name} » :`, '')?.trim();
    if (name) enterUniverse(blankGame(name));
  };

  return (
    <section class="panel" aria-label="Univers">
      <header class="panel-head">
        <h2>Univers</h2>
      </header>
      <p class="muted small">
        Un univers réunit les packs qui partagent le même personnage : sa fiche, ses mots, ses couleurs. Il est gardé dans le fichier du jeu, pas dans
        les packs. Une modification s'applique à tous ses packs.
      </p>
      {foreign && (
        <p class="notice-inline">
          Ce navigateur ne connaît pas l'univers « {universe.name} » de ce pack : importe son fichier du jeu (jeu.json) pour retrouver sa fiche du joueur.
        </p>
      )}
      {(games.length > 1 || foreign) && (
        <div class="field">
          <label for="universe-choice">{what} est dans l'univers</label>
          <select
            id="universe-choice"
            value={universe.id}
            onChange={(e) => {
              go(e.currentTarget.value);
              // Refused: the list goes back to the universe of the pack.
              e.currentTarget.value = universe.id;
            }}
          >
            {foreign && !games.some((g) => g.universe.id === universe.id) && <option value={universe.id}>{universe.name} (inconnu ici)</option>}
            {games.map((g) => (
              <option key={g.universe.id} value={g.universe.id}>
                {g.universe.name || 'Sans nom'}
              </option>
            ))}
          </select>
        </div>
      )}
      {!foreign && (
        <>
          <UniverseSample data={pack.data} />
          <TextField label="Nom de l'univers" value={universe.name} onChange={(v) => change({ name: v }, 'name')} />
          <Leftovers pack={pack} />
          <LookFields look={universe.look} onChange={change} />
          <WordFields words={universe.words} onChange={change} />
          <details class="data-section" id="universe-night">
            <summary>
              Nuit d'un nouveau pack <small>{universe.nightRows.length} lignes</small>
            </summary>
            <p class="muted small">Les lignes communes de la nuit que reçoit un pack à sa création. Les packs déjà créés gardent les leurs, dans leur fiche du pack.</p>
            <ListField
              field={{
                kind: 'list',
                key: 'nightRows',
                label: 'Lignes de nuit de départ',
                itemLabel: 'Ligne',
                fields: NIGHT_ROW_FIELDS.filter((f) => f.key !== 'quest'),
                newItem: () => ({ action: 'Action', status: 'optional', effect: '', quest: false }),
              }}
              value={universe.nightRows as unknown as Record<string, unknown>[]}
              onChange={(v, key) => change({ nightRows: v as unknown as Universe['nightRows'] }, `nightRows:${key}`)}
            />
          </details>
        </>
      )}
      <div class="panel-actions">
        <button type="button" class="small" title="Tous ceux de ce navigateur, et leurs sauvegardes" onClick={() => actions.showPage('universes')}>
          Mes univers
        </button>
        {!foreign && (
          <>
            <button type="button" class="small" title="Copier cet univers sous un autre nom, et y passer" onClick={copy}>
              Copier en un nouvel univers…
            </button>
            <button type="button" class="small" title="Créer un univers sans élément du joueur, et y passer" onClick={startBlank}>
              Nouvel univers vide…
            </button>
          </>
        )}
        <button type="button" class="small" onClick={() => exportGame()}>
          Exporter le fichier du jeu
        </button>
        <button type="button" class="small" onClick={() => gameInput.current?.click()}>
          Importer un fichier du jeu…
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
    </section>
  );
}
