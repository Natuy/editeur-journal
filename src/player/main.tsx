/**
 * Entry of the web export: a standalone page that plays the pack embedded
 * in it (#pack). Built apart from the editor (vite.player.config.ts) into a
 * single script and a single stylesheet, fonts included, which the export
 * inlines into one HTML file.
 */
import '@fontsource/alegreya-sans/latin-400.css';
import '@fontsource/alegreya-sans/latin-400-italic.css';
import '@fontsource/alegreya-sans/latin-500.css';
import '@fontsource/alegreya-sans/latin-700.css';
import '@fontsource/alegreya-sc/latin-700.css';
import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-400-italic.css';
import '@fontsource/barlow/latin-500.css';
import '@fontsource/barlow/latin-700.css';
import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/eb-garamond/latin-400.css';
import '@fontsource/eb-garamond/latin-400-italic.css';
import '@fontsource/eb-garamond/latin-500.css';
import '@fontsource/eb-garamond/latin-700.css';
import '@fontsource/im-fell-english-sc/latin-400.css';
import '@fontsource/courier-prime/latin-400.css';
import '@fontsource/courier-prime/latin-400-italic.css';
import '@fontsource/courier-prime/latin-700.css';
import '@fontsource/special-elite/latin-400.css';
import '@fontsource/nunito/latin-400.css';
import '@fontsource/nunito/latin-400-italic.css';
import '@fontsource/nunito/latin-500.css';
import '@fontsource/nunito/latin-700.css';
import '@fontsource/baloo-2/latin-700.css';
import '../styles/components.css';
import '../styles/player.css';

import { render } from 'preact';
import { applyFormat } from '../config/formats';
import { parse } from '../model/file';
import { refreshPlayer } from '../model/player';
import { completeUniverse, wordsOf } from '../model/universe';
import { packFormat } from '../model/pack';
import type { ResolvedAsset } from '../render/context';
import { embeddedFiles, readEmbedded } from './embed';
import { Player, type PlayedPack } from './Player';

function start(): void {
  const root = document.getElementById('player')!;
  const embedded = readEmbedded(document.getElementById('pack')?.textContent ?? '');
  if (!embedded) {
    root.textContent = 'Aucun pack dans cette page : elle est produite par « Exporter ▾ → Version web jouable » dans l’éditeur.';
    root.style.cssText = 'color:#f2efe8;font:16px system-ui;padding:2rem';
    return;
  }
  const packs: PlayedPack[] = embeddedFiles(embedded).map((text) => {
    const file = parse(text);
    const pack = file.pack;
    pack.characterFlap = embedded.characterFlap;
    if (embedded.creationSheet) pack.creationSheet = embedded.creationSheet;
    if (embedded.universe) pack.data.universe = completeUniverse(embedded.universe);
    if (embedded.player) pack.data.player = refreshPlayer(embedded.player, pack);
    const assets = new Map<string, ResolvedAsset>();
    for (const [path, url] of Object.entries(file.assets ?? {})) {
      const svg = url.startsWith('data:image/svg+xml') ? decodeSvg(url) : undefined;
      assets.set(path, { url, svg });
    }
    return { pack, resolveAsset: (path: string) => assets.get(path) };
  });
  const first = packs[0].pack;
  const campaign = packs.length > 1;
  document.title = campaign ? embedded.title || first.title : `${wordsOf(first.data).pack} ${first.number} · ${first.title}`;
  render(
    <Player
      packs={packs}
      title={embedded.title}
      characterFlap={embedded.characterFlap}
      storageKey={campaign ? `editeur-journal/play-campaign/${embedded.title ?? ''}` : undefined}
      onPack={(pack) => applyFormat(packFormat(pack))}
    />,
    root,
  );
}

function decodeSvg(url: string): string | undefined {
  const comma = url.indexOf(',');
  const meta = url.slice(0, comma);
  const body = url.slice(comma + 1);
  try {
    if (meta.endsWith(';base64')) return new TextDecoder().decode(Uint8Array.from(atob(body), (c) => c.charCodeAt(0)));
    return decodeURIComponent(body);
  } catch {
    return undefined;
  }
}

start();
