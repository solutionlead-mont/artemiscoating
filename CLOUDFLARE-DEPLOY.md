# Artemis Coating — administration en ligne sur Cloudflare

Ce projet est déployé comme un **Cloudflare Worker avec assets statiques**
(et non comme un projet Pages). Le fichier `worker.js` sert le site et fournit
l'API `/api/prices`.

Le principe :

- le prix est stocké dans une **KV Cloudflare** (clé `prices.json`) ;
- le Worker `/api/prices` lit et écrit cette valeur ;
- l'écriture est protégée par un **mot de passe** stocké comme *secret* Cloudflare ;
- l'estimateur lit `/api/prices` quand il est en ligne, et `estimateur/prices.json`
  quand il est en local (WAMP / serveur Node fourni).

---

## 1. Créer la base KV

1. Cloudflare dashboard → **Workers & Pages** → **KV** → **Create a namespace**.
2. Nom : `artemis-prices`.
3. Notez l'**ID** affiché (ou gardez la fenêtre ouverte).

---

## 2. Le dépôt GitHub est déjà lié

Le fichier `wrangler.toml` contient :

```toml
name = "artemis-coating"
main = "worker.js"
compatibility_date = "2026-12-21"

[assets]
directory = "."
```

Le dossier `functions/` a été supprimé : il n'est plus nécessaire et provoquait
l'erreur de détection Pages lors du build. Tous les fichiers du site restent à la
racine ; .assetsignore empêche les fichiers de configuration d'être publiés
comme pages web.

Chaque `git push` sur `main` redéploie le Worker automatiquement.

---

## 3. Relier la KV au Worker

Dans votre Worker → **Settings** → **Bindings** → **Add binding** → **KV namespace** :

| Variable name | KV namespace |
|---|---|
| `PRICES_KV` | le namespace créé à l'étape 1 |

Cliquez sur **Add binding**, puis **Deploy** pour appliquer.

---

## 4. Définir le mot de passe admin

Dans votre Worker → **Settings** → **Environment variables** → **Add variable** :

| Type | Name | Value |
|---|---|---|
| Secret | `ADMIN_PASSWORD` | choisissez un mot de passe solide |

Ajoutez le secret pour la production (et la preview si vous l'utilisez), puis
**Deploy**.

> Le mot de passe n'est jamais écrit dans les fichiers du site.

---

## 5. Initialiser les tarifs dans la KV

Ouvrez une fois `https://votre-domaine/api/prices` : vous devez voir le JSON
des tarifs avec `"source": "static-fallback"`.

Ensuite, ouvrez l'admin, cliquez sur **Enregistrer dans prices.json** : les
tarifs sont copiés dans la KV (`"source": "kv"`).

Avec Wrangler en local (optionnel) :

```bash
wrangler kv key put --binding=PRICES_KV prices.json ./estimateur/prices.json
```

---

## 6. Utilisation quotidienne

1. Ouvrez `https://votre-domaine/estimateur/admin.html`.
2. Une carte **Accès administration en ligne** apparaît.
3. Saisissez le mot de passe et cliquez sur **Vérifier l'accès**
   (il reste mémorisé pour la session du navigateur).
4. Modifiez les prix, puis cliquez sur **Enregistrer dans prices.json**.
5. Message : **« Enregistré en ligne — l'estimateur est à jour »**.
6. Rechargez `https://votre-domaine/estimateur.html` : les nouveaux prix
   s'affichent immédiatement, sans nouveau déploiement.

---

## 7. Sécurité recommandée

Le mot de passe protège l'**API d'écriture**. Pour protéger aussi la **page admin**
elle-même, ajoutez une règle **Cloudflare Access (Zero Trust)** sur :

- `/estimateur/admin.html`
- `/api/prices` (au moins la méthode POST)

Ainsi, seuls vos e-mails pourront ouvrir l'admin.

Si vous ne voulez pas configurer Access, supprimez `estimateur/admin.html` du
dossier publié et gardez l'admin en local.

---

## Dépannage

| Symptôme | Cause probable | Solution |
|---|---|---|
| Erreur « project has a `functions` directory » | Ancien commit avec `functions/` | Vérifiez que le nouveau commit supprime bien ce dossier, puis repoussez |
| « API Cloudflare non disponible » | Worker pas déployé | Vérifiez les logs de déploiement dans Workers & Pages |
| « La liaison KV PRICES_KV est manquante » | Binding oublié | Worker → Settings → Bindings → KV namespace, puis Deploy |
| « Mot de passe admin incorrect » | Secret absent ou différent | Worker → Settings → Environment variables → Secret `ADMIN_PASSWORD`, puis Deploy |
| Les prix ne changent pas dans l'estimateur | Cache navigateur | Rechargez avec Ctrl+F5 ; l'API renvoie `Cache-Control: no-store` |

---

## Fichiers ajoutés/modifiés

- `worker.js` — Worker : site statique + API GET/POST protégée, lit/écrit dans KV.
- `wrangler.toml` — configuration du Worker avec assets à la racine.
- `.assetsignore` — exclut les fichiers de config de l'assets directory.
- `estimateur/admin.html` — carte de connexion + enregistrement dans KV.
- `estimateur.html` — lit `/api/prices` en ligne, `prices.json` en local.
- `CLOUDFLARE-DEPLOY.md` — ce guide.
