# Éditeur de packs — jeu d'aventure papier journalier

Éditeur web statique qui met en page les packs du jeu. Voir `CLAUDE.md` et `docs/cahier-des-charges.md` ; le prototype de référence est `docs/prototype/creuxval.html`.

État actuel : **lot 0 · essai de mise en page** (deux surfaces de Creuxval rendues en faces A4, détection du débordement en direct, sélecteur de format, impression navigateur).

## En local

Node 22 ou plus récent.

```bash
npm install
```

```bash
npm run dev
```

Le site s'ouvre sur http://localhost:5173/editeur-journal/.

## Compiler et tester

```bash
npm test
```

```bash
npm run build
```

Le site compilé est dans `dist/` ; `npm run preview` le sert en local.

## Site déployé

Chaque push sur `main` compile et déploie le site par GitHub Actions (`.github/workflows/deploy.yml`) sur https://natuy.github.io/editeur-journal/.

Une seule fois, dans les réglages du dépôt : *Settings → Pages → Build and deployment → Source : GitHub Actions*.

## Organisation du code

| Chemin | Rôle |
| --- | --- |
| `src/config/formats.ts` | Formats (A4, A5), marges, zone de sécurité, gabarits : seul endroit où sont écrites les dimensions |
| `src/styles/components.css` | Charte graphique des composants, reprise du prototype, en pt et mm |
| `src/styles/app.css` | Interface autour des faces (écran seulement) |
| `src/components/` | Rendu des composants à partir de leurs paramètres |
| `src/content/creuxval.ts` | Contenu du lot 0, codé en dur |
| `src/layout/overflow.ts` | Mesure du débordement des faces |
| `src/export/pdf.ts` | Interface unique « pack → PDF » (impression navigateur pour l'instant) |
