import '@fontsource/alegreya-sans/400.css';
import '@fontsource/alegreya-sans/400-italic.css';
import '@fontsource/alegreya-sans/500.css';
import '@fontsource/alegreya-sans/700.css';
import '@fontsource/alegreya-sc/700.css';
import '@fontsource/barlow/400.css';
import '@fontsource/barlow/400-italic.css';
import '@fontsource/barlow/500.css';
import '@fontsource/barlow/700.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/eb-garamond/400.css';
import '@fontsource/eb-garamond/400-italic.css';
import '@fontsource/eb-garamond/500.css';
import '@fontsource/eb-garamond/700.css';
import '@fontsource/im-fell-english-sc/400.css';
import '@fontsource/courier-prime/400.css';
import '@fontsource/courier-prime/400-italic.css';
import '@fontsource/courier-prime/700.css';
import '@fontsource/special-elite/400.css';
import '@fontsource/nunito/400.css';
import '@fontsource/nunito/400-italic.css';
import '@fontsource/nunito/500.css';
import '@fontsource/nunito/700.css';
import '@fontsource/baloo-2/700.css';
import './styles/components.css';
import './styles/player.css';
import './styles/app.css';

import { h, render } from 'preact';
import { loadPack, notify, redo, showPage, undo } from './editor/actions';
import { restore, startAutosave } from './editor/autosave';
import { restoreCampaign } from './editor/campaign';
import { migrationNotice, save } from './editor/fileActions';
import { loadSavedGame, startGameSave } from './editor/game';
import { onBlockKey } from './editor/shortcuts';
import { getState, setState } from './editor/store';
import { App } from './editor/ui/App';
import { requestSearchFocus } from './editor/ui/TextPage';
import { setSuggestProvider } from './editor/suggest';
import { suggestItems } from './editor/suggestions';
import { loadExample } from './samples/creuxval';

setSuggestProvider(suggestItems);

// Keyboard shortcuts: the editor's own history replaces the fields' undo.
document.addEventListener(
  'keydown',
  (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    // A dialog blocks the editor, shortcuts included: its fields keep the browser's own.
    if (getState().online || document.querySelector('dialog[open]')) {
      if (e.key.toLowerCase() === 's') e.preventDefault();
      return;
    }
    const key = e.key.toLowerCase();
    if (key === 'z') {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
    } else if (key === 'y') {
      e.preventDefault();
      redo();
    } else if (key === 'f' && e.shiftKey) {
      e.preventDefault();
      showPage('text');
      requestSearchFocus();
    } else if (key === 's') {
      e.preventDefault();
      void save();
    }
  },
  true,
);
document.addEventListener('keydown', onBlockKey);

async function start(): Promise<void> {
  // The game first: packs read their character flap from it.
  const gameNote = loadSavedGame();
  const saved = await restore();
  if (saved?.campaign) {
    restoreCampaign(saved.campaign);
    setState({ remote: saved.remote });
  } else if (saved) {
    loadPack(saved.pack, saved.assets, saved.folder);
    setState({ dirty: saved.dirty, remote: saved.remote });
  } else {
    const { pack, assets } = await loadExample();
    loadPack(pack, assets);
  }
  const migrated = saved && migrationNotice(saved.migrated);
  if (migrated || gameNote) notify(`Travail en cours repris.${migrated || ''} ${gameNote}`.trim());
  startAutosave();
  startGameSave();
  render(h(App, null), document.getElementById('app')!);
}

void start();
