# Artemis Coating — administration en ligne sur Cloudflare

Ce site peut maintenant modifier les tarifs **directement en ligne** depuis
`estimateur/admin.html`, sans republier le site.

Le principe :

- le prix est stocké dans une **KV Cloudflare** (clé `prices.json`) ;
- une **Pages Function** `/api/prices` lit et écrit cette valeur ;
- l'écriture est protégée par un **mot de passe** stocké comme *secret* Cloudflare ;
- l'estimateur lit `/api/prices` quand il est en ligne, et `estimateur/prices.json`
  quand il est en local (WAMP / serveur Node fourni).

---

## 1. Créer la base KV

1. Dans Cloudflare, allez dans **Workers & Pages** → **KV**.
2. Cliquez sur **Create a namespace**.
3. Nom : `artemis-prices` (ou ce que vous voulez).
4. Notez l'**ID** affiché.

---

## 2. Déployer le site sur Cloudflare Pages

Vous étiez sur un **Worker** ; il faut maintenant créer un projet **Pages** avec ces fichiers.

### Option A — Upload direct (le plus simple)

1. **Workers & Pages** → **Create** → **Pages** → **Upload direct**.
2. Nom du projet : `artemis-coating`.
3. Glissez **tout le contenu** de ce dossier (pas le dossier lui-même).
4. Build command : **laisser vide**. Output directory : **/**.
5. Déployez. Vous obtenez `https://artemis-coating.pages.dev`.

### Option B — Git (recommandé pour les futures mises à jour)

1. Poussez ce dossier sur GitHub/GitLab.
2. **Create** → **Pages** → **Connect to Git** → choisissez le dépôt.
3. Build command vide, output directory `/`.
4. Déployez.

> Vous pouvez garder l'ancien Worker actif pendant la transition. Ensuite,
> dans **Workers & Pages**, changez le domaine personnalisé pour qu'il pointe
> vers le projet Pages (ou supprimez l'ancien Worker).

---

## 3. Relier la KV au projet Pages

Dans votre projet Pages → **Settings** → **Functions** → **KV namespace bindings** :

| Variable name | KV namespace |
|---|---|
| `PRICES_KV` | le namespace créé à l'étape 1 |

Cliquez sur **Add binding**, puis **Save** et **redeployez** le site pour que la
liaison soit active.

---

## 4. Définir le mot de passe admin

Dans votre projet Pages → **Settings** → **Environment variables** → **Secret** :

| Name | Value |
|---|---|
| `ADMIN_PASSWORD` | choisissez un mot de passe solide |

Ajoutez le secret **aussi pour la production et la preview** si vous voulez
tester sur les deux environnements, puis **redeployez**.

> Le mot de passe n'est jamais écrit dans les fichiers du site.

---

## 5. Initialiser les tarifs dans la KV

Deux façons :

### A. Automatique (au premier chargement)

Le function `/api/prices` sait lire `estimateur/prices.json` si la KV est vide.
Ouvrez une fois `https://votre-site.pages.dev/api/prices` : vous devez voir le
JSON des tarifs avec `"source": "static-fallback"`.

Ensuite, ouvrez l'admin, cliquez sur **Enregistrer dans prices.json** : les
tarifs sont copiés dans la KV (`"source": "kv"`).

### B. Avec Wrangler (optionnel)

```bash
wrangler kv key put --binding=PRICES_KV prices.json ./estimateur/prices.json
```

---

## 6. Utilisation quotidienne

1. Ouvrez `https://votre-site.pages.dev/estimateur/admin.html`.
2. Une carte **Accès administration en ligne** apparaît.
3. Saisissez le mot de passe et cliquez sur **Vérifier l'accès**
   (il reste mémorisé pour la session du navigateur).
4. Modifiez les prix, puis cliquez sur **Enregistrer dans prices.json**.
5. Message : **« Enregistré en ligne — l'estimateur est à jour »**.
6. Rechargez `https://votre-site.pages.dev/estimateur.html` : les nouveaux
   prix s'affichent immédiatement, sans nouveau déploiement.

---

## 7. Sécurité recommandée

Le mot de passe protège l'**API d'écriture**. Pour protéger aussi la **page admin**
elle-même, ajoutez une règle **Cloudflare Access (Zero Trust)** sur :

- `/estimateur/admin.html`
- `/api/prices` (uniquement la méthode POST si possible)

Ainsi, seuls vos e-mails pourront ouvrir l'admin.

Si vous ne voulez pas configurer Access, supprimez simplement
`estimateur/admin.html` du dossier public et gardez l'admin en local.

---

## Dépannage

| Symptôme | Cause probable | Solution |
|---|---|---|
| « API Cloudflare non disponible » | Pages Functions pas déployées | Vérifiez que `functions/api/prices.js` est bien dans le dossier publié et redeployez |
| « La liaison KV PRICES_KV est manquante » | Binding oublié | Settings → Functions → KV namespace bindings, puis redeploy |
| « Mot de passe admin incorrect » | Secret absent ou différent | Settings → Environment variables → Secret `ADMIN_PASSWORD`, puis redeploy |
| Les prix ne changent pas dans l'estimateur | Cache navigateur | Rechargez avec Ctrl+F5 ; l'API renvoie `Cache-Control: no-store` |
| `wrangler pages dev .` ne voit pas le KV | `wrangler.toml` absent | Copiez `wrangler.toml.example` en `wrangler.toml` et remplacez l'ID KV |

---

## Fichiers ajoutés/modifiés

- `functions/api/prices.js` — API GET/POST protégée, lit/écrit dans KV.
- `estimateur/admin.html` — carte de connexion + enregistrement dans KV.
- `estimateur.html` — lit `/api/prices` en ligne, `prices.json` en local.
- `wrangler.toml.example` — exemple pour le développement local avec Wrangler.
- `CLOUDFLARE-DEPLOY.md` — ce guide.
