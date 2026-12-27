/** « Mes univers »: every universe of this browser, and where each is saved outside it. */
import { useRef } from 'preact/hooks';
import { getGame, knownGames, newGame, type Game } from '../../model/game';
import { PACK_TYPE_LABELS } from '../../model/pack';
import type { Look, PackType } from '../../model/types';
import { CREUXVAL } from '../../model/universe';
import * as actions from '../actions';
import { newPack } from '../fileActions';
import { exportAllGames, exportGame, importGame } from '../game';
import { openOnline, saveUniverseOnline } from '../online';
import { useStore } from '../store';
import { isUntouched, keep, removeUniverse } from '../universe';
import { describeCopy, isSaved, lastCopy, linkOf } from '../universeSaves';

const SWATCHES: (keyof Look['colors'])[] = ['paper', 'ink', 'acc', 'ore', 'card', 'cover', 'coverAcc'];

const count = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`;

/** What is lost with the browser's copy: said before it is forgotten. */
function forgetQuestion(game: Game): string {
  const last = lastCopy(game.universe.id);
  const state = isSaved(game)
    ? `Une sauvegarde à jour existe : ${describeCopy(last!)}.`
    : last
      ? `Attention : il a changé depuis sa dernière sauvegarde (${describeCopy(last)}). Ces changements seront perdus.`
      : "Attention : il n'a jamais été sauvegardé hors de ce navigateur. Sa fiche du joueur, ses mots et ses couleurs seront perdus.";
  return `Oublier l'univers « ${game.universe.name} » dans ce navigateur ?\n\n${state}`;
}

function SaveState({ game }: { game: Game }) {
  const { id } = game.universe;
  const last = lastCopy(id);
  const link = linkOf(id);
  const saved = isSaved(game);
  if (!last && isUntouched(game)) return <p class="muted small">Celui de l'éditeur, sans changement : rien à sauvegarder.</p>;
  return (
    <>
      {last && <p class="small">Dernière sauvegarde : {describeCopy(last)}</p>}
      {!saved && <p class="universe-warning">{last ? 'Il a changé depuis.' : 'Jamais sauvegardé : il n’existe que dans ce navigateur.'}</p>}
      {saved && link && link.mark !== last!.mark && <p class="universe-warning">La version enregistrée seule en ligne, dans « {link.dir} », n'est pas la même.</p>}
    </>
  );
}

function Card({ game, open }: { game: Game; open: boolean }) {
  const { id, name, look } = game.universe;
  const label = name || 'Sans nom';
  const copy = () => {
    const given = prompt(`Nom du nouvel univers (une copie de « ${label} ») :`, '')?.trim();
    if (!given) return;
    keep(newGame(given, game));
    actions.notify(`Univers « ${given} » créé, copie de « ${label} ». Crée-lui un pack pour l'adapter.`);
  };
  return (
    <li class="universe-card">
      <h3>
        {label} {open && <small>ouvert</small>}
      </h3>
      {look.logo && <img class="universe-logo" src={look.logo.image} alt="" style={{ background: look.colors.cover }} />}
      <div class="universe-swatches" aria-hidden="true">
        {SWATCHES.map((c) => (
          <span key={c} style={{ background: look.colors[c] }} />
        ))}
      </div>
      <p class="muted small">Fiche du joueur : {game.player.length ? count(game.player.length, 'élément') : 'vide'}</p>
      <SaveState game={game} />
      <div class="universe-actions">
        <select
          aria-label={`Créer un pack dans « ${label} »`}
          value=""
          onChange={(e) => {
            const type = e.currentTarget.value as PackType;
            e.currentTarget.value = '';
            newPack(type, id);
          }}
        >
          <option value="" disabled>
            Créer un pack…
          </option>
          {(Object.keys(PACK_TYPE_LABELS) as PackType[]).map((t) => (
            <option key={t} value={t}>
              {PACK_TYPE_LABELS[t]}
            </option>
          ))}
        </select>
        <button type="button" onClick={copy}>
          Copier…
        </button>
        <button type="button" title="Télécharger son fichier du jeu" onClick={() => exportGame(game)}>
          Exporter
        </button>
        <button type="button" title="Dans ton dépôt GitHub, sans ses packs" onClick={() => void saveUniverseOnline(id)}>
          Enregistrer en ligne
        </button>
        {!open && id !== CREUXVAL && (
          <button
            type="button"
            title="Effacer la copie de ce navigateur, et elle seule"
            onClick={() => {
              if (confirm(forgetQuestion(game))) removeUniverse(id);
            }}
          >
            Oublier
          </button>
        )}
      </div>
    </li>
  );
}

export function UniversesPage() {
  useStore((s) => s.gameRevision);
  const input = useRef<HTMLInputElement>(null);
  const games = knownGames();
  const current = getGame().universe.id;
  return (
    <div class="page">
      <section class="checks universes" aria-label="Mes univers">
        <h2>Mes univers</h2>
        <p class="lede">
          Les univers gardés par ce navigateur : leur fiche du joueur, leurs mots et leur apparence. Les packs n'y sont pas : ils s'enregistrent à part. Vider les
          données du navigateur efface aussi les univers, garde donc une sauvegarde de chacun.
        </p>
        <div class="universe-actions">
          <button type="button" onClick={exportAllGames}>
            Tout exporter
          </button>
          <button type="button" title="Un fichier du jeu, ou celui de « Tout exporter »" onClick={() => input.current?.click()}>
            Importer…
          </button>
          <button type="button" title="Les univers enregistrés seuls sont à la fin de la liste" onClick={() => void openOnline()}>
            Ouvrir en ligne…
          </button>
          <input
            ref={input}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={(e) => {
              void importGame([...(e.currentTarget.files ?? [])]);
              e.currentTarget.value = '';
            }}
          />
        </div>
        <ul class="universe-cards">
          {[...games.filter((g) => g.universe.id === current), ...games.filter((g) => g.universe.id !== current)].map((g) => (
            <Card key={g.universe.id} game={g} open={g.universe.id === current} />
          ))}
        </ul>
      </section>
    </div>
  );
}
