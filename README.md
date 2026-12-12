# Claude

Applications web hébergées avec GitHub Pages : <https://alexandre42000456.github.io/Claude/>

## Cent arrêts (`jurisprudences/`)

Entraînement au nom, à l'année et à la portée de 100 décisions de droit public (concours d'officier et de commissaire de police).

- Application : <https://alexandre42000456.github.io/Claude/jurisprudences/>
- HTML, CSS et JavaScript sans dépendance ni étape de compilation. Fonctionne hors connexion.
- La progression est enregistrée sur l'appareil (`localStorage`), jamais envoyée.

### Modifier le contenu

| Fichier | Contenu |
|---|---|
| `data/decisions-1.js`, `data/decisions-2.js` | Les décisions : histoire, question, portée, éléments clés, repères |
| `data/fils.js` | Les fils rouges |
| `data/cas.js` | Les mises en situation |
| `js/srs.js` | Le calendrier des révisions (FSRS 4.5) |

L'identifiant (`id`) d'une décision relie la progression enregistrée à son contenu : ne pas le changer.
À chaque modification, changer `VERSION` dans `sw.js` : sans cela, les appareils gardent l'ancienne version. Si un fichier est ajouté ou renommé, mettre aussi à jour la liste `FILES`.

### Lancer en local

```bash
python3 -m http.server 8000
```
