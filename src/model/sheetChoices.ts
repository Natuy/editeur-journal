/**
 * The sheets an author can add to a pack, by type of pack: the day skeletons
 * for a linear pack or an expedition, the locations, events and references of
 * a hub, the return of an expedition. The « Ajouter une feuille » dialog shows
 * this list, with a preview of each sheet.
 */
import { addLocation, addSheet, createRoleSheet, ROLE_TEMPLATES, SHEET_ROLES } from './pack';
import { addEventSkeleton, addReturnSkeleton, addSkeletonSheet, DAY_SKELETONS, SKELETON_GROUPS } from './skeletons';
import type { Pack, PackType, Sheet, SheetRole, TemplateId } from './types';

export interface SheetChoice {
  id: string;
  group: string;
  label: string;
  /** What the sheet holds, in one sentence. */
  description: string;
  template: TemplateId;
  /** The choice this one is a variant of. */
  variantOf?: string;
  add: (pack: Pack) => { pack: Pack; sheet: Sheet };
}

/** A sheet of a role without skeleton: empty, or with the headers of its role. */
const roleSheet = (role: SheetRole, template: TemplateId) => (pack: Pack) => {
  const sheet = createRoleSheet(pack, role, template);
  return { pack: addSheet(pack, sheet), sheet };
};

const DAYS: SheetChoice[] = SKELETON_GROUPS.flatMap((group) =>
  DAY_SKELETONS.filter((s) => s.group === group).map((s) => ({
    id: s.id,
    group,
    label: s.label,
    description: s.description,
    template: s.template,
    ...(s.variantOf ? { variantOf: s.variantOf } : {}),
    add: (pack: Pack) => addSkeletonSheet(pack, s.id),
  })),
);

const BY_ROLE: Partial<Record<SheetRole, SheetChoice[]>> = {
  day: DAYS,
  location: [
    {
      id: 'location',
      group: 'La ville',
      label: 'Lieu',
      description: 'Simple page : la première visite au recto, les visites courantes au verso. Le lieu est ajouté aux données du pack.',
      template: 'single',
      add: addLocation,
    },
  ],
  event: [
    {
      id: 'event',
      group: 'La ville',
      label: 'Événement',
      description: "Simple page : ce qui arrive ce jour-là au recto, ses conséquences au verso. L'événement est ajouté aux données du pack.",
      template: 'single',
      add: addEventSkeleton,
    },
  ],
  reference: (ROLE_TEMPLATES.reference ?? []).map((template) => ({
    id: `reference-${template}`,
    group: 'Référence',
    label: template === 'single' ? 'Référence simple' : 'Référence double',
    description: `${template === 'single' ? 'Simple page' : 'Double page'} sans composant, à consulter pendant tout le séjour : carte, règles, liste des nuits.`,
    template,
    add: roleSheet('reference', template),
  })),
  return: [
    {
      id: 'return',
      group: 'Retour au hub',
      label: 'Retour',
      description: "Double page jouée de retour au hub : l'arrivée, ce que tes échos ont changé, deux nuits et le départ.",
      template: 'double',
      add: addReturnSkeleton,
    },
  ],
  replacement: [
    {
      id: 'replacement',
      group: 'Retour au hub',
      label: 'Remplacement',
      description: "Simple page : la nouvelle feuille d'un lieu du hub, qui remplace l'ancienne au retour. Pour les expéditions qui bouleversent un lieu.",
      template: 'single',
      add: roleSheet('replacement', 'single'),
    },
  ],
};

/** The groups of a hub in the order an author needs them: the city first. */
const ORDER: SheetRole[] = ['day', 'location', 'event', 'reference', 'return', 'replacement'];

export function sheetChoices(type: PackType): SheetChoice[] {
  return ORDER.filter((role) => SHEET_ROLES[type].includes(role)).flatMap((role) => BY_ROLE[role] ?? []);
}
