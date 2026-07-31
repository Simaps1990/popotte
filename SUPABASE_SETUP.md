# Configuration de Supabase pour Popotte

Ce guide vous explique comment configurer Supabase pour l'application Popotte.

## 1. Créer un projet Supabase

1. Allez sur [Supabase](https://supabase.com/) et connectez-vous ou créez un compte
2. Créez un nouveau projet
3. Notez l'URL du projet et la clé d'API anonyme (anon key)

## 2. Configurer la base de données

Le schéma réel (tables, RLS, GRANTs, triggers, fonctions) est documenté et tenu à jour dans **[`docs/DATABASE.md`](docs/DATABASE.md)** — vérifié par introspection directe de la base, pas déduit du code.

⚠️ Le SQL qui figurait auparavant dans cette section décrivait un trigger `on_auth_user_created` / `handle_new_user()` censé créer un profil à l'inscription. Ce trigger est bien défini dans `supabase/migrations/20230705180000_initial_schema.sql`, mais **n'existe pas dans la base réelle du projet** — voir [Écart entre les migrations versionnées et l'état réel](docs/DATABASE.md#écart-entre-les-migrations-versionnées-et-létat-réel). Pour appliquer le schéma sur une nouvelle instance Supabase, exécutez les fichiers de `supabase/migrations/` dans l'ordre chronologique de leur nom, puis vérifiez chaque trigger/fonction attendu directement dans le SQL Editor plutôt que de supposer qu'une migration a été appliquée.

## 3. Configurer l'authentification

1. Allez dans l'onglet "Authentication" de Supabase
2. Activez l'authentification par email/mot de passe
3. Désactivez la confirmation d'email pour le développement (optionnel)
4. Ajoutez l'URL de redirection après connexion : `http://localhost:3000`
5. Ajoutez l'URL de redirection après déconnexion : `http://localhost:3000/auth`

## 4. Créer l'utilisateur administrateur

Ne pas insérer directement dans `auth.users` par SQL brut (le mot de passe doit passer par le hachage géré par Supabase Auth — un `INSERT` manuel produit un compte dont le mot de passe ne fonctionnera pas). Créez le compte via l'inscription normale de l'app ou via le Dashboard Supabase (Authentication → Users → Invite/Create user), puis passez son rôle à `admin` :

```sql
select public.update_user_admin_role('<uuid-utilisateur>', 'admin');
```

Cette fonction (source : `sql/update_user_admin_role.sql`) met à jour à la fois `profiles.role` et `auth.users.raw_app_meta_data`, ce qui est le mécanisme réellement utilisé par le reste de l'application — voir `docs/DATABASE.md`.

## 5. Configurer les variables d'environnement

Créez un fichier `.env` à la racine du projet avec les informations suivantes :

```env
VITE_SUPABASE_URL=votre_url_supabase
VITE_SUPABASE_ANON_KEY=votre_anon_key
```

## 6. Démarrer l'application

```bash
npm install
npm run dev
```

## 7. Accès aux comptes

- **Administrateur** :
  - Email : admin@popotte.fr
  - Mot de passe : popotteGIGN78!
  - Identifiant : popotteadmin

- **Utilisateur de test** :
  - Email : thomas@example.com
  - Mot de passe : thomas
  - Identifiant : thomas

## 8. Sécurité

En production, assurez-vous de :
1. Activer la confirmation d'email
2. Configurer correctement les politiques RLS
3. Utiliser HTTPS
4. Mettre à jour régulièrement les dépendances
5. Configurer un nom de domaine personnalisé pour Supabase
