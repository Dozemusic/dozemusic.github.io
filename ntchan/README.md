# 🍾 N'TCHAN · Gestion

Application des producteurs N'TCHAN : commandes reçues sur les réseaux, stock, factures avec logo (PDF à envoyer au client), ventes, tableau de bord, bilans hebdomadaires et mensuels, rappels du soir sur téléphone avec **ntfy**.

- Site : hébergé sur GitHub Pages
- Données : **Supabase** (base privée, synchronisée en temps réel entre les téléphones)
- Rappels : **ntfy** (application gratuite, sans compte)

## Mise en route (une seule fois)

### 1. Créer la base Supabase
1. Crée un compte gratuit sur [supabase.com](https://supabase.com), puis **New project** (nom : `ntchan`, région : la plus proche, par exemple *West EU*).
2. Ouvre **SQL Editor → New query**, colle tout le contenu de [`supabase.sql`](supabase.sql), puis **Run**.
3. Ouvre **Authentication → Sign In / Providers** et **désactive « Allow new users to sign up »** : seuls les comptes que tu crées pourront entrer.
4. Ouvre **Authentication → Users → Add user** et crée un compte (e-mail + mot de passe) pour **chaque producteur**.

### 2. Relier l'application à la base
Dans **Project Settings → API** (ou *Data API*), copie :
- **Project URL**, par exemple `https://abcdxyz.supabase.co`
- la clé **anon / publishable**, une longue clé qui commence par `eyJ…` ou `sb_publishable_…`

Colle-les dans [`config.js`](config.js) :

```js
window.NTCHAN_CONFIG = {
  supabaseUrl: 'https://abcdxyz.supabase.co',
  supabaseKey: 'eyJ…',
};
```

La clé *anon / publishable* est faite pour être publique : sans e-mail et mot de passe d'un producteur, personne ne peut lire ni écrire les données. **Ne mets jamais la clé `service_role` / `secret`** dans ce fichier.

### 3. Sur les téléphones des producteurs
1. Ouvre le lien du site, connecte-toi, puis ajoute-le à l'écran d'accueil (Safari : *Partager → Sur l'écran d'accueil* ; Chrome : *⋮ → Installer l'application*).
2. Installe **ntfy** (App Store / Google Play) et abonne-toi au canal affiché dans **⚙️ Réglages** de l'application.

## Fichiers
| Fichier | Rôle |
|---|---|
| `index.html` | page et styles |
| `app.js` | l'application (commandes, stock, factures, bilans, rappels) |
| `store.js` | synchronisation avec Supabase |
| `config.js` | adresse et clé publique du projet Supabase |
| `supabase.sql` | création de la base et des droits d'accès |
| `produits/` | photos des bouteilles |
