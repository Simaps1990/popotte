# Base de données — référence interne

Ce document décrit l'état **réel** de la base Supabase (projet `xtjzuqyvyzkzchwtjpeo`), vérifié directement dans la base (schéma, RLS, GRANTs, triggers, fonctions) et croisé avec le code du site (`src/`). Il remplace la section schéma de `SUPABASE_SETUP.md`, qui décrivait un état obsolète et partiellement faux.

Usage du site : outil associatif interne, utilisateurs de confiance (collègues), pas d'exposition publique/SEO. Les constats de sécurité listés ici sont documentés pour la compréhension du système, pas comme alertes à traiter en urgence — voir la section [Bugs confirmés](#bugs-de-liaison-confirmés) pour ce qui affecte réellement l'usage quotidien (argent, données).

**Dernière vérification complète : 2026-07-31**, via introspection directe (`information_schema`, `pg_catalog`, `pg_policies`) — pas de lecture de la documentation existante, qui s'est révélée partiellement fausse (voir [Écart avec les migrations](#écart-entre-les-migrations-versionnées-et-létat-réel)).

## Tables clés

| Table | Rôle | Particularité |
|---|---|---|
| `profiles` | Profil applicatif d'un utilisateur | PK = `id` (FK → `auth.users.id`). **Pas de colonne `user_id`** — voir [bug #4](#bugs-de-liaison-confirmés). UNIQUE sur `username`. |
| `orders` | Commandes | `status` est un `text` libre, **aucune contrainte CHECK** — voir [bug #1](#bugs-de-liaison-confirmés). |
| `order_items` | Lignes de commande | FK CASCADE vers `orders`, FK SET NULL vers `products`. |
| `debts` | Dettes (montant dû par utilisateur) | `order_id` nullable. Index unique partiel `debts_order_id_unique_idx` → **une seule dette par commande, garanti par la base**. |
| `payment_notifications` | Déclarations de paiement par un utilisateur | `debt_ids` est un `uuid[]` — aucune FK possible nativement sur un array. `user_id` référence `profiles(id)`, pas `auth.users(id)`. |
| `products` | Catalogue | `category_id` nullable (FK SET NULL) — voir [bug #7](#bugs-de-liaison-confirmés). |
| `product_stock_variants` | Variantes de stock d'un produit | UNIQUE `(product_id, name)`. |
| `categories` | Catégories de produits | `slug` UNIQUE. |

Tables historiques présentes mais non utilisées par le code actuel (0 ligne, mais policies/triggers encore actifs dessus) : `user_debts`, `user_profiles`, `notifications`, `reviews`, `product_variants`. Tables actives hors périmètre métier : `_keepalive`/`heartbeat` (mécanisme anti-pause Supabase, voir `KEEPALIVE_SETUP.md`), `news`/`news_posts`/`test_news` (actualités, `news` est la table réellement utilisée par `src/services/newsService.ts`).

Vues : `secure_profiles` et `secure_products` sont de simples passe-plats (`SELECT *` sans filtre) sur `profiles`/`products` — **aucune policy RLS propre**, elles héritent des policies de la table sous-jacente. Le nom ne reflète donc aucune protection supplémentaire.

## Sécurité au niveau moteur (RLS + GRANTs)

RLS est **activé** (`relrowsecurity=true`) sur les 8 tables clés, mais **non forcé** (`relforcerowsecurity=false`) — un accès via le rôle propriétaire de la table contourne RLS (comportement Postgres par défaut).

Le rôle `anon` (non authentifié) a des **GRANTs SQL complets** (SELECT/INSERT/UPDATE/DELETE) sur `categories`, `order_items`, `orders`, `product_stock_variants`, `products` — seule la policy RLS protège ces tables d'un accès non authentifié. `anon` n'a aucun GRANT sur `debts`, `payment_notifications`, `profiles`.

3 buckets Storage, **tous publics** : `product-images`, `public`, `news`.

## Triggers actifs (tous confirmés `tgenabled='O'`)

| Trigger | Table | Fonction | Comportement |
|---|---|---|---|
| `trg_create_debt_on_order_insert` | `orders` AFTER INSERT | `create_debt_on_order_insert()` | Crée une dette si `user_id` et `total_amount` non nuls (`total_amount = 0` accepté). Idempotent (`IF NOT EXISTS`). Description générée : `'Commande #<id> - <date> - <montant> €'` ou `orders.notes` si renseigné. |
| `trg_decrement_stock_on_order` | `order_items` AFTER INSERT | `decrement_stock_on_order()` | Décrémente `products.stock_quantity` si `stock_enabled=true`. **Ne vérifie pas que le stock reste positif. Ne touche jamais `product_stock_variants`.** |
| `trg_profiles_guard_role_change` | `profiles` BEFORE INSERT/UPDATE | `profiles_guard_role_change()` | Force `role='user'` pour un non-admin, restreint chacun à `auth.uid() = id`. |
| `update_debts_updated_at`, `update_orders_updated_at`, `update_product_stock_variants_updated_at`, `set_products_updated_at` + `update_products_updated_at` (doublon) | horodatage | `update_debt_timestamp()` / `update_updated_at_column()` | `updated_at = now()`. `products` a 2 triggers redondants pour la même chose. |

## Fonctions RPC — qui est réellement appelée par le site

**Appelées par le frontend** (confirmé par grep de `src/`) :
`get_user_debts`, `rpc_payments_to_verify` (source : `src/lib/supabase-rpc-payments-to-verify.sql`), `validate_payment_notification`, `cancel_payment_notification`, `get_user_debt_balance`, `update_user_admin_role` (source : `sql/update_user_admin_role.sql`), `batch_update_products`, `get_sales_stats`.

**Appelées mais inexistantes en base** — `begin`, `commit`, `rollback` (dans `src/services/productService.ts`, fonction `deleteProduct`). Confirmé : aucune fonction portant ces noms n'existe dans aucun schéma. Voir [bug #3](#bugs-de-liaison-confirmés).

**Existent en base mais ne sont jamais appelées par le site** (fonctions de rattrapage orphelines) : `admin_create_debt`, `create_debt_for_order`, `create_debts_for_all_confirmed_orders`, `create_debt`, `mark_debt_as_paid`, `pay_all_debts`. Deux fonctions supplémentaires existent comme *candidats trigger* mais ne sont attachées à aucun trigger réel : `create_debt_from_order`, `create_user_debt_on_order_insert`.

## Bugs de liaison confirmés

Chaque point ci-dessous est vérifié empiriquement (requête + résultat), pas une hypothèse.

1. **`orders.status` n'a pas de vocabulaire cohérent.** 5 valeurs coexistent sans contrainte CHECK : `en_attente` (546), `paid` (894), `confirmed` (11), `payment_notified` (1), `pending` (5). Chaque valeur vient d'un chemin de code différent, jamais harmonisé.
2. **La page admin `/admin/orders/old`** (`src/pages/admin/Orders.tsx:86`, toujours routée) écrit `status='confirmed'` mais n'appelle **aucune** des fonctions de rattrapage de dette (`admin_create_debt`, `create_debt_for_order`, `create_debts_for_all_confirmed_orders`). Résultat : les 11 commandes `confirmed` n'ont **jamais** de dette associée, et ça continuera tant que cette page est utilisée.
3. **`deleteProduct()` (`src/services/productService.ts`) échoue systématiquement.** Elle appelle `.rpc('begin')` avant toute suppression — cette fonction n'existe pas → erreur PostgREST immédiate, avant même la suppression.
4. **`AuthContext.tsx` interroge une colonne qui n'existe pas.** `.eq('user_id', ...)` sur `profiles`, qui n'a que `id`. Chaque appel échoue avec une erreur PostgREST `42703`. Le reste du code (`lib/auth.ts`, `services/settingsService.ts`, `admin/Users.tsx`) utilise correctement `.eq('id', ...)`.
5. **`orderService.notifyPayment()` (bouton réel dans `Dettes.tsx:562`) échoue silencieusement à 100%.** Elle tente `UPDATE orders SET status='payment_pending'`, mais la policy RLS `orders_update_self_notify` exige que le statut soit **déjà** `unpaid`/`payment_pending`/`cancelled` avant d'autoriser la mise à jour — valeurs qui n'existent jamais sur `orders` en pratique. Confirmé : **1457/1457 commandes** ont `payment_notified_at IS NULL`. Le toast de succès s'affiche avant l'appel réseau (pattern optimiste), donc cet échec est invisible pour l'utilisateur.
6. **`batch_update_products()` et `rpc_payments_to_verify()` n'ont aucune vérification de rôle admin en interne** — elles sont `SECURITY DEFINER` et contournent RLS ; seul `auth.role()='authenticated'` est vérifié (n'importe quel utilisateur connecté peut les appeler).
7. **`products.category_id` nullable + jointure INNER côté client** = tout produit sans catégorie devient invisible dans le site et dans l'admin (1 produit concerné actuellement).
8. **Policies Storage incohérentes sur `product-images`.** Les policies `Only admins can update/delete/upload product images` vérifient `auth.jwt() ->> 'role' = 'admin'` — un claim jamais peuplé nulle part dans la base. Le reste du système (`news`, `update_user_admin_role`) utilise `raw_app_meta_data ->> 'roles'`. Ces 3 policies sont donc probablement mortes (jamais vraies).
9. **7 `auth.users` sans profil `profiles`** (dont 2 ayant déjà passé commande), car aucun trigger `on auth.users insert` n'existe réellement — voir section suivante.

## Écart entre les migrations versionnées et l'état réel

`supabase/migrations/20230705180000_initial_schema.sql` définit bien `public.handle_new_user()` et le trigger `on_auth_user_created` (`AFTER INSERT ON auth.users`) censé créer automatiquement un profil à l'inscription. **Ce trigger n'existe pas dans la base réelle aujourd'hui** (confirmé par introspection directe : absent de `information_schema.triggers`). La migration n'a donc jamais été appliquée telle quelle sur ce projet Supabase, ou son résultat a été retiré depuis — sans que le dépôt Git ne soit mis à jour en conséquence. C'est la cause directe du [bug #9](#bugs-de-liaison-confirmés).

Le même écart existe pour d'autres migrations du dossier (`20230706151000_create_notification_tokens.sql`, `20230706151200_create_blog_notification_subscriptions.sql`) qui définissent des tables/triggers (`notification_tokens`, `notification_preferences`) non confirmés comme actifs dans l'audit live — à vérifier au cas par cas avant de s'y fier.

**Conclusion pratique : ce fichier (`docs/DATABASE.md`) et une introspection directe de la base font foi, pas le contenu de `supabase/migrations/`, qui documente une intention historique et non l'état réel.**

## Comment mettre à jour cette doc

Toute vérification a été faite en lecture seule via un audit Supabase direct (schéma, RLS, GRANTs, triggers, fonctions, storage), croisé avec `grep` du code frontend pour savoir quels chemins sont réellement empruntés. Pour rafraîchir : ré-auditer la base (schéma/RLS/GRANTs/fonctions/storage), puis re-vérifier chaque fonction RPC/trigger contre `grep -rn "\.rpc(\|\.from(" src/` pour confirmer ce qui est encore appelé.

Un graphe de connaissance du projet (code + doc) a été généré via `graphify` — voir `graphify-out/GRAPH_REPORT.md` et `graphify-out/graph.html` (interactif). Utile pour retrouver rapidement quel composant/service touche quelle table.
