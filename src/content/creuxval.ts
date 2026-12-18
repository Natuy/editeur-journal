/**
 * Lot 0: two surfaces of « Le chant sous Creuxval », hard-coded from the
 * prototype (docs/prototype/creuxval.html) without an editor. Lot 1 replaces
 * this file with the pack's JSON model.
 */
import {
  dayHeader,
  enemy,
  illustration,
  keyword as k,
  list,
  pageTitle,
  paragraph,
  resultTable,
  shop,
  step,
  testTag,
  turnHint,
  type Html,
} from '../components';
import type { TemplateId } from '../config/formats';
import verChantre from '../assets/ver-chantre.svg';

export interface FaceContent {
  /** Folio, generated in the face footer. */
  folio: string;
  body: Html;
}

export interface Surface {
  id: string;
  /** Sheet name and which faces are shown, as in the prototype's strip. */
  label: string;
  template: TemplateId;
  /** Faces shown together: one face, or two for a spread shown open. */
  faces: FaceContent[];
}

const day1Faces23: Surface = {
  id: 'j1-faces-2-3',
  label: 'Jour 1 · double page · faces 2–3',
  template: 'double',
  faces: [
    {
      folio: 'Face 2',
      body: [
        step(2, 'Bertille', [
          paragraph(
            'Une jeune femme te tend un portrait au fusain. Son frère Joris est descendu chercher les disparus il y a quatre jours, avec la lanterne de leur père.',
          ),
          paragraph(
            `Si tu acceptes de le retrouver, coche la quête ${k('La lanterne de Joris')}. Son compte à rebours commence ce soir.`,
          ),
          paragraph(
            "<b>Mais une promesse engage.</b> Aux jours 2, 3 et 4, chaque soir, tu choisis : avoir fouillé les galeries latérales (+2 fatigue, 1 case au compte à rebours) ou non (2 cases). Et si tu arrives trop tard, Creuxval s'en souviendra.",
          ),
          paragraph('Tu peux aussi refuser. Bertille range le portrait sans un mot.'),
        ]),
        step(3, 'Le magasin de la veuve Ferrand', [
          paragraph(
            "Elle compte ta monnaie sans lever les yeux. « Mon mari disait : tant que la montagne chante, Creuxval mange. »",
          ),
          shop([
            { name: 'Ration', price: '1 or' },
            { name: 'Torche', detail: '3 charges', price: '2 or' },
            { name: 'Bandage', detail: 'soigne 3 PV, à tout moment', price: '2 or' },
            { name: 'Corde', price: '2 or' },
            { name: 'Poudre noire', price: '4 or' },
          ]),
        ]),
      ].join('\n'),
    },
    {
      folio: 'Face 3',
      body: [
        step(4, "L'auberge du Pic", [
          paragraph(
            "Au comptoir, un vieux mineur parle à son verre : « Ils veulent tous le faire taire. Les anciens, eux, le berçaient. Ils savaient ce qu'on perdrait. » Personne ne lui répond.",
            { editable: true },
          ),
          paragraph('Les mineurs boivent en silence. Paie 1 or pour une tournée et lance 1d6 pour la rumeur que tu entends :'),
          resultTable([
            { range: '1–2', text: `« Ce qui rôde en bas déteste la lumière. » Coche ${k('Rumeur : lumière')}.` },
            { range: '3–4', text: `« Aubin a fermé la vanne de la pompe pour économiser. » Coche ${k('Rumeur : pompe')}.` },
            { range: '5–6', text: `« Le chant vient des fresques du vieux sanctuaire. » Coche ${k('Rumeur : chant')}.` },
          ]),
          paragraph('Tu peux payer une deuxième tournée. Si la rumeur est la même, relance.'),
        ]),
        turnHint('Quand tu as fini tes achats et tes visites, retourne la feuille.'),
      ].join('\n'),
    },
  ],
};

const day7Recto: Surface = {
  id: 'j7-recto',
  label: 'Jour 7 · simple page · recto',
  template: 'single',
  faces: [
    {
      folio: 'Recto',
      body: [
        dayHeader({ day: 7, environment: { icon: '◐', name: 'Obscur' }, defeatSymbol: '■' }),
        pageTitle('Le Ver-Chantre'),
        illustration(verChantre, 'Un ver gigantesque couvert de cristaux surgit de la roche'),
        step(16, 'Le réveil', [
          paragraph(
            "La caverne s'ouvre sur un lac de cristal. Le Ver-Chantre lève sa tête aveugle, et sa gemme frontale s'allume.",
            { editable: true },
          ),
          list([
            `Si tu as ${k('Charge posée')}, l'arche s'effondre sur lui : coche 5 cases de ses PV (ou 7) avant le premier tour.`,
            `Si tu as ${k('Ver furieux')}, il commence directement en Rage.`,
            `Si tu as ${k('Berceuse')} et ${k('Lanterne de Joris')}, tu peux, à chaque tour, chanter au lieu d'attaquer : ${testTag('Esprit', 9)}. Au bout de 3 réussites, il se rendort et le combat s'arrête.`,
          ]),
        ]),
        enemy({
          name: 'Le Ver-Chantre',
          hp: 18,
          attack: `2d6 + Force ≥ 8 inflige 2 dégâts. Avec ${k('Point faible')}, il suffit de ≥ 7 et tu infliges +1 dégât.`,
          sideTracks: [{ label: 'Berceuse', boxes: 3 }],
          intentDie: '1d6',
          intentTitle: '<b>Son intention</b>, à lancer après ton action',
          intents: [
            { range: '1', text: 'Il chante : tu perds 1 PV et ta prochaine attaque prend −1.' },
            { range: '2–3', text: 'Morsure : tu perds 3 PV.' },
            { range: '4–5', text: 'Coup de queue : tu perds 2 PV.' },
            { range: '6', text: "Il s'enfouit et regagne 2 PV (efface 2 cases)." },
            { range: 'Rage', text: "Quand il ne lui reste que 8 PV ou moins, chacune de ses attaques inflige +1 dégât." },
          ],
        }),
        turnHint("Le combat fini, quelle qu'en soit l'issue, retourne la page. À 0 PV, lis d'abord l'encart ■."),
      ].join('\n'),
    },
  ],
};

export const SURFACES: Surface[] = [day1Faces23, day7Recto];
