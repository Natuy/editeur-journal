/**
 * The single « pack → web » interface: a standalone, playable HTML file.
 * The implementation takes the built player (dist/player, see
 * vite.player.config.ts) and inlines its script, its stylesheet (fonts
 * included) and the pack with its images into one page. A campaign makes
 * one page too, with every pack and a tab per pack (lot 10).
 */
import type { Pack } from '../model/types';
import { FONTS, savedUniverse, wordsOf, type FontId } from '../model/universe';
import { embedJson, type Embedded } from '../player/embed';

export interface WebExporter {
  readonly label: string;
  readonly campaignLabel: string;
  /** `file`: the self-contained pack file (pack.json with images as data URLs). */
  exportWeb(pack: Pack, file: string): Promise<Blob>;
  /** `files`: the self-contained files of the packs, in the order of the campaign. */
  exportCampaignWeb(title: string, files: string[], common: Pick<Pack, 'characterFlap' | 'creationSheet' | 'data'>): Promise<Blob>;
}

export class WebExportError extends Error {}

/** `</script` closes the element it is in: written `<\/script`, which JavaScript reads the same. */
const safeScript = (code: string) => code.replace(/<\/script/gi, '<\\/script');

/** An untouched Creuxval is not written: the player has it. */
const ownUniverse = (data: Pack['data']): Pick<Embedded, 'universe'> => (savedUniverse(data.universe) ? { universe: data.universe } : {});

/** The player's stylesheet without the fonts its faces do not use (they are inlined, and heavy). Creuxval's are kept: the page around the faces uses them. */
export function withoutFonts(css: string, font: FontId = 'alegreya'): string {
  const unused = Object.entries(FONTS).filter(([id]) => id !== font && id !== 'alegreya').flatMap(([, f]) => [f.text, f.title] as string[]);
  return css.replace(/@font-face\s*\{[^}]*\}/g, (rule) => {
    const family = /font-family:\s*["']?([^;"'}]+)/.exec(rule)?.[1].trim();
    return family && unused.includes(family) ? '' : rule;
  });
}

export class InlinedPlayerExporter implements WebExporter {
  readonly label = 'Version web jouable (.html)';
  readonly campaignLabel = 'Version web jouable de la campagne (.html)';
  /** Address of the built player, next to the editor's page. */
  private get playerUrl(): string {
    return new URL(`${import.meta.env.BASE_URL}player/player.html`, location.href).href;
  }

  private async text(url: string): Promise<string> {
    const response = await fetch(url);
    if (!response.ok) throw new WebExportError(`HTTP ${response.status}`);
    return response.text();
  }

  exportWeb(pack: Pack, file: string): Promise<Blob> {
    return this.page({ file, characterFlap: pack.characterFlap, creationSheet: pack.creationSheet, player: pack.data.player, ...ownUniverse(pack.data) }, `${wordsOf(pack.data).pack} ${pack.number} · ${pack.title}`);
  }

  exportCampaignWeb(title: string, files: string[], { characterFlap, creationSheet, data }: Pick<Pack, 'characterFlap' | 'creationSheet' | 'data'>): Promise<Blob> {
    return this.page({ files, title, characterFlap, creationSheet, player: data.player.filter((e) => !e.absent), ...ownUniverse(data) }, title);
  }

  private async page(data: Embedded, title: string): Promise<Blob> {
    let html: string;
    try {
      html = await this.text(this.playerUrl);
    } catch {
      throw new WebExportError(
        "Le lecteur de l'export web est introuvable. Il fait partie du site construit (npm run build) : l'export web ne marche pas avec le serveur de développement.",
      );
    }
    const resolve = (path: string) => new URL(path, this.playerUrl).href;
    const scripts = [...html.matchAll(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/g)];
    const styles = [...html.matchAll(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g)];
    if (!scripts.length) throw new WebExportError("Le lecteur de l'export web est incomplet (script manquant).");
    for (const [tag] of scripts) html = html.replace(tag, () => '');
    for (const [tag, href] of styles) {
      const css = withoutFonts(await this.text(resolve(href)), data.universe?.look.font);
      html = html.replace(tag, () => `<style>${css.replace(/<\/style/gi, '<\\/style')}</style>`);
    }
    const code = (await Promise.all(scripts.map(([, src]) => this.text(resolve(src))))).map(safeScript);
    const json = embedJson(data);
    html = html.replace(/<script type="application\/json" id="pack"><\/script>/, () => `<script type="application/json" id="pack">${json}</script>`);
    html = html.replace('</body>', () => `${code.map((c) => `<script type="module">${c}</script>`).join('\n')}\n</body>`);
    html = html.replace(/<title>[^<]*<\/title>/, () => `<title>${escapeHtml(title)}</title>`);
    return new Blob([html], { type: 'text/html' });
  }
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}

export const webExporter: WebExporter = new InlinedPlayerExporter();
