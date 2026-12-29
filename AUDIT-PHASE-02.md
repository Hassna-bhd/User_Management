# AUDIT — PHASE 02

Audit initial réalisé le 2026-12-27 et complété le 2026-12-29 sur la branche Git `phase-02` (56 commits au moment de cette mise à jour ; dossier `.bolt` ignoré).

> Mise à jour : le dépôt est bien un dépôt Git sur la branche `phase-02` (`origin/phase-02`). Les constats initiaux encore valides ont été conservés, et les éléments corrigés ou ajoutés depuis l'audit initial (sécurité RLS, Edge Function `delete-user`, audit des secrets, `.gitignore`, flux de réinitialisation de mot de passe) sont intégrés ci-dessous.

---

## 1. Stack, structure et pages / routes

### Stack

| Élément | Détail |
|---|---|
| Framework | React 18.3 (JSX/JS, sans TypeScript) |
| Build | Vite 5.4 + `@vitejs/plugin-react` |
| Routage | `react-router-dom` 6.26 |
| Backend | Supabase (`@supabase/supabase-js` 2.45) : Auth, base PostgreSQL, Edge Functions |
| CSS | Un seul fichier global `Frontend/Src/Index.css` (classes utilitaires + dashboard, aucun framework UI) |
| Hébergement | Vercel (`Frontend/vercel.json` avec rewrite SPA `/(.*)` → `/index.html`) ; fichier `netlify.toml` également présent à la racine |
| État global | Aucun Context global (pas de Redux, pas de `onAuthStateChange` global ; un écouteur local `onAuthStateChange` existe uniquement dans `ResetPassword.jsx`) |

### Arborescence utile (hors `.bolt`, `node_modules`, `dist`)

```text
.gitignore                      # ignore node_modules/, .env, .env.local, Frontend/.env.local, Frontend/dist/
AUDIT-PHASE-02.md
netlify.toml
package.json                    # scripts racine déléguant à Frontend/
README.md
Frontend/
  .gitignore                    # ignore dist
  .env.example                  # modèle public (suivi par Git)
  .env                          # configuration locale (non suivie par Git)
  index.html
  package.json
  vite.config.js
  vercel.json
  Src/
    Main.jsx                    # point d'entrée React
    App.jsx                     # toutes les routes
    Index.css                   # tout le style
    lib/supabase.js             # client Supabase (anon key publique)
    components/
      ProtectedRoute.jsx        # garde de route (session + statut + option admin)
    Pages/
      Login.jsx
      Register.jsx
      ForgotPassword.jsx
      ResetPassword.jsx         # ajouté le 2026-12-28 (commit 7422bf4)
      Dashboard.jsx
      Profile.jsx
      Admin.jsx
supabase/
  config.toml                   # config Edge Functions (verify_jwt = true pour delete-user)
  security.sql                  # script RLS / trigger / is_admin() appliqué via SQL Editor
  functions/
    delete-user/index.ts        # suppression utilisateur côté serveur (déployée)
  migrations/
    20261226205420_create_profiles_table_with_rls.sql
    20261226205434_tighten_profiles_grants.sql
```

### Routes / pages existantes (`Frontend/Src/App.jsx`)

| Route | Page | Accès | Contenu |
|---|---|---|---|
| `/` | — | publique | Redirection `<Navigate to="/login" replace />` |
| `/login` | `Login.jsx` | publique | Connexion email + mot de passe, bouton œil, détection compte suspendu, redirection selon rôle |
| `/register` | `Register.jsx` | publique | Nom, email, mot de passe fort (jauge 5 critères), confirmation, case conditions |
| `/forgot-password` | `ForgotPassword.jsx` | publique | Envoi d'un email de réinitialisation avec `redirectTo` vers `/reset-password` |
| `/reset-password` | `ResetPassword.jsx` | publique (session de récupération requise) | Définition du nouveau mot de passe (`updateUser`), déconnexion et redirection vers `/login` |
| `/dashboard` | `Dashboard.jsx` | connectée | Cartes (rôle / statut / date), tableau d'infos, sidebar, création de la fiche `Profiles` au premier passage |
| `/profile` | `Profile.jsx` | connectée | Modification du nom complet (insertion si fiche absente) |
| `/admin` | `Admin.jsx` | ADMIN uniquement | Création de comptes, recherche/filtres (rôle/statut), bascule rôle et statut, suppression via Edge Function `delete-user` |

**Protection des routes** :
- `/dashboard` et `/profile` passent par `ProtectedRoute` : vérifie la session via `getUser()`, lit `role` et `status` dans `Profiles`, déconnecte et affiche « Compte suspendu » si `status === "SUSPENDED"`.
- `/admin` passe par `ProtectedRoute needAdmin={true}` **et** refait sa propre vérification interne (`prof?.role !== 'ADMIN'` → redirection `/dashboard`).
- La sidebar de `Dashboard.jsx` n'affiche le lien « Gérer les utilisateurs » que si `profile?.role === 'ADMIN'`.
- Si `VITE_SUPABASE_URL` ou `VITE_SUPABASE_ANON_KEY` est absente, `App.jsx` affiche un écran « Configuration requise ».

---

## 2. Schéma Supabase : tables, enums, fonctions, triggers, policies RLS

### Tables

Une seule table métier dans le schéma `public` : **`"Profiles"`** (avec guillemets pour respecter la casse côté client). `auth.users` est géré uniquement par Supabase Auth et par l'Edge Function `delete-user`.

| Colonne | Type | Contraintes / défaut |
|---|---|---|
| `id` | `uuid` | `PRIMARY KEY`, `REFERENCES auth.users(id) ON DELETE CASCADE` |
| `full_name` | `text` | nullable |
| `email` | `text` | nullable |
| `role` | `text` | `NOT NULL DEFAULT 'USER'` (`USER` ou `ADMIN` actuellement ; `MENTOR`/`INTERN` prévus en Phase 02) |
| `status` | `text` | `NOT NULL DEFAULT 'ACTIVE'` (`ACTIVE` ou `SUSPENDED`) |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` |

### Enums

- **Aucun enum PostgreSQL** défini dans les migrations ni dans `supabase/security.sql`.
- `role` et `status` sont des colonnes `text NOT NULL` (sans contrainte `CHECK` explicite dans les migrations versionnées).

### Fonctions et triggers

| Objet | Source | Rôle |
|---|---|---|
| `public.is_admin()` (version initiale) | `20261226205420_...sql` | `SQL SECURITY DEFINER STABLE`, `SET search_path = public`, vérifie `role = 'ADMIN'`; `EXECUTE` retiré à `PUBLIC`/`anon`, accordé à `authenticated` |
| `public.is_admin()` (version renforcée) | `supabase/security.sql` (commit `f0c9e6d`) | `PL/pgSQL SECURITY DEFINER`, `SET search_path = public`, vérifie **`role = 'ADMIN' AND status = 'ACTIVE'`** |
| `public.enforce_profile_privileged_columns()` + trigger `profiles_protect_privileged` | `20261226205420_...sql` & `20261226205434_...sql` | `BEFORE UPDATE` : pour un non-ADMIN, réécrit `id`, `email`, `role`, `status`, `created_at` avec les valeurs `OLD.*` ; `EXECUTE` retiré à `PUBLIC`/`anon`/`authenticated` |
| `public.protect_profile_fields()` + trigger `trg_protect_profile` | `supabase/security.sql` (commit `4feb1b7`) | `BEFORE UPDATE`, `SECURITY DEFINER`, `SET search_path = public` : si `auth.uid() IS NOT NULL AND NOT public.is_admin()`, lève une exception si `role` ou `status` change |

> **Point d'attention** : les migrations versionnées et `supabase/security.sql` (appliqué via SQL Editor) définissent deux paires fonction/trigger sur `BEFORE UPDATE`. Il conviendra de les unifier dans une migration propre lors de la Phase 02.

### Policies RLS et droits (`GRANT` / `REVOKE`)

RLS est activée sur `"Profiles"`.

| Opération | Policy | Source | Règle |
|---|---|---|---|
| `SELECT` | `"Users can view own profile"` | `20261226205420_...sql` | `auth.uid() = id OR public.is_admin()` |
| `INSERT` | `"Users can insert own profile"` | `20261226205420_...sql` | `(auth.uid() = id AND role = 'USER' AND status = 'ACTIVE') OR public.is_admin()` |
| `INSERT` | `"Chacun crée son profil"` | `supabase/security.sql` | `auth.uid() = id AND role = 'USER' AND status = 'ACTIVE'` (`TO authenticated`) |
| `UPDATE` | `"Users can update own profile"` | `20261226205420_...sql` | `auth.uid() = id OR public.is_admin()` (colonnes privilégiées protégées par trigger) |
| `DELETE` | Aucune policy client | `20261226205420_...sql` | Suppression uniquement côté serveur via `delete-user` |

- **Anciennes policies supprimées** (`supabase/security.sql`) : `"Enable read access for all users"`, `"insert_profil"`.
- **Grants** :
  - `authenticated` : `SELECT, INSERT, UPDATE` sur `"Profiles"`.
  - `anon` : tous les privilèges révoqués (`REVOKE ALL ON "Profiles" FROM anon;` dans `20261226205434_tighten_profiles_grants.sql`).
  - `service_role` : `SELECT, INSERT, UPDATE, DELETE` (usage serveur uniquement).

### Edge Function `supabase/functions/delete-user/index.ts`

- Configurée avec `verify_jwt = true` (`supabase/config.toml`).
- Vérifie côté serveur l'authentification de l'appelant via son Bearer token (`supabaseAuth.auth.getUser(token)`).
- Lit `role, status` de l'appelant dans `Profiles` et exige (commit `e4f27e9`) : `callerProfile.role === "ADMIN"` **et** `callerProfile.status === "ACTIVE"` (condition `callerProfile.status !== "ACTIVE"` → HTTP `403`).
- Refuse la suppression de son propre compte (`targetId === user.id` → HTTP `400`).
- Utilise un client privilégié alimenté par les variables d'environnement serveur Supabase (`Deno.env.get(...)`) pour appeler `auth.admin.deleteUser(targetId)` ; la ligne `Profiles` est supprimée en cascade (`ON DELETE CASCADE`).

---

## 3. Mécanisme d'authentification et table `Profiles`

- **Auth** : Supabase Auth email / mot de passe (confirmation email désactivée).
- **Client** : `Frontend/Src/lib/supabase.js` initialise Supabase avec `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` (clé publique uniquement).
- **Inscription (`Register.jsx`)** : `supabase.auth.signUp({ email, password, options: { data: { full_name } } })` — seul `full_name` est stocké dans `user_metadata`.
- **Connexion (`Login.jsx`)** : `signInWithPassword`, puis lecture de `Profiles` via `.maybeSingle()` (`status, role`). Si `status === "SUSPENDED"` → `signOut()` immédiat + erreur. Si `role === "ADMIN"` → `/admin`, sinon (ou si profil absent) → `/dashboard`.
- **Mot de passe oublié / réinitialisation** : `resetPasswordForEmail(email, { redirectTo: window.location.origin + "/reset-password" })` dans `ForgotPassword.jsx`, puis `updateUser({ password })` dans `ResetPassword.jsx`.
- **Déconnexion** : `signOut()` dans `Dashboard.jsx`, `Login.jsx` (si suspendu), `ProtectedRoute.jsx` (si suspendu) et `ResetPassword.jsx` (après changement de mot de passe).
- **Création de fiche `Profiles`** : fallback automatique en `role: "USER"` et `status: "ACTIVE"` dans `Dashboard.jsx` et `Profile.jsx` si la fiche n'existe pas encore.
- **Lecture de session** : appels ponctuels à `supabase.auth.getUser()` dans chaque page / `ProtectedRoute` ; pas encore de Context global d'authentification (`onAuthStateChange` n'est utilisé que dans `ResetPassword.jsx`).

---

## 4. Attribution et protection du rôle `ADMIN`

- **Stockage** : colonne `Profiles.role` (jamais dans `user_metadata` ni dans le JWT modifiable côté client).
- **Attribution initiale** : le premier `ADMIN` ne peut être promu qu'en SQL côté serveur (SQL Editor Supabase : `UPDATE "Profiles" SET role = 'ADMIN' WHERE email = '<email>';`), car aucune policy n'autorise l'auto-promotion.
- **Création par défaut** : toute auto-création de fiche côté front ou via RLS `INSERT` impose `role = 'USER'` et `status = 'ACTIVE'`. L'ajout d'utilisateur par un admin dans `Admin.jsx` crée aussi le compte en `USER` / `ACTIVE` (via un client secondaire `persistSession: false` pour ne pas écraser la session de l'admin).
- **Modification du rôle / statut** :
  - Seul un utilisateur pour lequel `public.is_admin()` est vrai (`role = 'ADMIN' AND status = 'ACTIVE'` dans `supabase/security.sql`) peut modifier des rôles/statuts en base.
  - Les triggers `BEFORE UPDATE` (`profiles_protect_privileged` et `trg_protect_profile`) bloquent toute tentative de modification de `role` ou `status` par un non-ADMIN (y compris via appels API directs).
  - Côté interface (`Admin.jsx`), `toggleRole` et `toggleStatus` empêchent l'admin de modifier son propre rôle ou de suspendre son propre compte (`if (me && u.id === me.id)`).
- **Suppression** : réservée aux admins `ACTIVE` via l'Edge Function `delete-user` (aucune policy `DELETE` pour les clients).

---

## 5. Tests existants et bugs connus

### Tests existants

- **Aucun test automatisé** (ni test unitaire, ni test d'intégration, ni test E2E) n'est présent dans le dépôt ; aucun script `test` dans `package.json` ni `Frontend/package.json`.
- Le build de production Vite (`npm run build` dans `Frontend/`) passe sans erreur (86 modules transformés).

### État des bugs relevés lors de l'audit initial

**Corrigés dans le code actuel (vérifiés le 2026-12-29) :**

- ~~`Register.jsx` — test `if (!accept)` après `signUp`~~ : corrigé (`if (!accept)` précède désormais `supabase.auth.signUp` aux lignes 57–63).
- ~~`.env.example` erroné / `Frontend/.env` absent~~ : corrigé (`https://votre-projet.supabase.co` sans espaces autour de `=` ; `Frontend/.env` présent en local et ignoré par Git).
- ~~`Login.jsx` — `.single()` sur fiche absente~~ : corrigé (`.maybeSingle()` ligne 33 et gestion du cas `!profile` lignes 42–46).
- ~~`ProtectedRoute` ne vérifie pas `SUSPENDED` sur `/dashboard` et `/profile`~~ : corrigé (`status === "SUSPENDED"` vérifié avant `if (!needAdmin)` lignes 16–27).
- ~~`Profile.jsx` — sauvegarde silencieuse sans fiche~~ : corrigé (gestion de `hasProfile` avec `INSERT` en `USER`/`ACTIVE` lignes 38–55).
- ~~`Admin.jsx` — auto-rétrogradation / auto-suspension~~ : corrigé côté UI (`if (me && u.id === me.id)` dans `toggleRole` et `toggleStatus`).
- ~~`Index.css` ligne 143 — point manquant devant `dash-info-table`~~ : corrigé (`.dash-info-table th:last-child, .dash-info-table td:last-child`).
- ~~`App.jsx` — redirection `/` sans `replace`~~ : corrigé (`<Navigate to="/login" replace />` ligne 36).

**Toujours présents / à corriger :**

1. **`Admin.jsx` — comptes orphelins possibles** : `addUser` fait `supabaseAdmin.auth.signUp` puis `supabase.from('Profiles').upsert([newUser])`. Si la seconde étape échoue, le compte Auth existe sans fiche `Profiles`.
2. **Détection de doublon fragile (`Register.jsx` / `Admin.jsx`)** : repose sur `error.message.includes("already registered")` (en plus de `identities.length === 0` dans `Register.jsx`), dépendante du libellé exact de Supabase.
3. **`Admin.jsx` ligne 60 — `.single()`** lors de la vérification interne du profil admin (redirection silencieuse vers `/dashboard` en cas d'absence, impact mineur puisque `ProtectedRoute` filtre déjà).
4. **`Admin.jsx` — dernier admin non protégé côté base** : l'UI bloque l'auto-rétrogradation/auto-suspension, mais le trigger SQL ne bloque pas un admin qui se modifie lui-même via l'API directe ni la rétrogradation du dernier admin actif.
5. **Sidebar absente sous 768px** (`Frontend/Src/Index.css` ligne 151 : `.dash-sidebar { display: none; }`) sans menu mobile de substitution.
6. **`ResetPassword.jsx` — politique de mot de passe moins stricte** : vérifie uniquement `password.length >= 8`, alors que `Register.jsx` et `Admin.jsx` imposent les 5 critères (longueur, majuscule, minuscule, chiffre, caractère spécial).
7. **Coexistence de deux jeux de policies/triggers** entre `supabase/migrations/` et `supabase/security.sql` (`users can insert own profile` vs `Chacun crée son profil`, `profiles_protect_privileged` vs `trg_protect_profile`).
8. **`README.md` — identifiants de test en clair** : le fichier `README.md` contient des identifiants de comptes de test (non reproduits ici) ; à retirer du dépôt et à faire tourner si ces comptes existent sur l'environnement de production.

---

## 6. Résultats de l'audit de sécurité

- **Recherche de clés secrètes dans le code actuel et l'historique Git** (hors `.bolt`, `node_modules`, `.git`) :
  - **Aucune clé secrète (`service_role`, `sb_secret_...`) ni aucun JWT (`eyJ...`)** trouvé dans le code actuel ni dans les **53 commits Git** analysés lors de l'audit de sécurité (total de 56 commits après les 3 commits de doc/correctifs qui ont suivi).
  - Les seules occurrences des mots-clés `service_role` / `SUPABASE_SERVICE` dans les sources sont : un appel serveur `Deno.env.get(...)` dans `supabase/functions/delete-user/index.ts` (ligne 65), des commentaires/grants dans la migration SQL (lignes 28 et 124) et la documentation d'audit.
  - La seule occurrence de `sb_secret` dans les bundles compilés (`Frontend/dist/assets/index-D8hWejD_.js` ligne 95 et anciens commits `e234a67`, `36fdc03`) est un préfixe de 10 caractères (`sb_secret_`) appartenant à une vérification interne du SDK `@supabase/supabase-js` (`startsWith(...)`), **aucune valeur de clé**.
- **Fichiers `.env`** :
  - `Frontend/.env` existe en local et **n'est pas suivi par Git**.
  - Seul `Frontend/.env.example` est suivi par Git (`git ls-files | grep env`).
- **Renforcement du `.gitignore`** :
  - `Frontend/.gitignore` créé avec `dist` et fichiers `Frontend/dist/*` retirés du suivi Git (commit `a07c4d7`).
  - `.gitignore` racine complété avec `.env.local`, `Frontend/.env.local` et `Frontend/dist/` (commit `64feeff`), en complément de `.env` et `node_modules/` déjà présents.
- **Durcissement Supabase** :
  - `supabase/security.sql` sauvegardé et versionné (commits `4feb1b7`, `f0c9e6d`) : `is_admin()` exige désormais `role = 'ADMIN' AND status = 'ACTIVE'`.
  - Edge Function `delete-user` durcie (commit `e4f27e9`) : exige désormais `callerProfile.status === "ACTIVE"` (`!== "ACTIVE"` → HTTP `403`).

---

## 7. Correctif « Mot de passe oublié » (2026-12-28)

Commit `7422bf4` (`feat: password reset page`) sur `phase-02` :

- **Nouvelle page** : `Frontend/Src/Pages/ResetPassword.jsx`
  - Écoute la session de récupération (`getSession()` + `onAuthStateChange` pour `PASSWORD_RECOVERY` ou session valide).
  - Affiche « Lien invalide ou expiré » si aucune session de récupération n'est présente.
  - Valide longueur minimale (8 caractères) et confirmation, appelle `supabase.auth.updateUser({ password })`, déconnecte (`signOut()`), puis redirige vers `/login`.
- **Nouvelle route** : `<Route path="/reset-password" element={<ResetPassword />} />` ajoutée dans `Frontend/Src/App.jsx`.
- **Redirection corrigée** : `ForgotPassword.jsx` passe désormais `{ redirectTo: window.location.origin + "/reset-password" }` à `supabase.auth.resetPasswordForEmail(...)`.
- **Configuration Supabase & test** : Site URL Supabase configuré et flux de réinitialisation testé en production.
- **Build vérifié** : `npm run build` dans `Frontend/` réussi (86 modules, 1,95 s).

---

## 8. Conclusion : réutilisable / à corriger / à créer / risques

### Réutilisable tel quel

- Client Supabase (`Frontend/Src/lib/supabase.js`) et logique `supabaseConfigured`.
- `ProtectedRoute.jsx` (base solide à généraliser en `allowedRoles` / `requiredRole`).
- Table `"Profiles"` (`role` en `text` déjà compatible avec `MENTOR` / `INTERN` sans recréer la table).
- Page `Admin.jsx` (création, recherche, filtres, bascule rôle/statut, suppression serveur).
- Flux complet d'authentification incluant `ForgotPassword.jsx` et `ResetPassword.jsx`.
- Edge Function `delete-user` (pattern `verify_jwt = true` + vérification `ADMIN` + `ACTIVE` côté serveur).
- Composants visuels CSS (`card`, `dash-*`, jauge de mot de passe, bouton œil).

### À corriger

- Gestion des comptes orphelins dans `Admin.jsx` (création auth + profil idéalement via Edge Function transactionnelle ou rollback).
- Détection de doublon d'email plus robuste dans `Register.jsx` et `Admin.jsx`.
- Unification des scripts SQL (`supabase/migrations/` vs `supabase/security.sql`) dans une seule source de vérité versionnée.
- Aligner la validation de mot de passe de `ResetPassword.jsx` sur les 5 critères de `Register.jsx` / `Admin.jsx`.
- Ajouter une navigation mobile sous 768px (sidebar actuellement masquée).
- Retirer les identifiants de test en clair de `README.md` et vérifier les comptes concernés.
- Remplacer `.single()` par `.maybeSingle()` dans `Admin.jsx` ligne 60.

### À créer pour la Phase 02

- Généralisation des rôles (`ADMIN` / `MENTOR` / `INTERN`) dans `ProtectedRoute`, la redirection post-login, les filtres et la création de compte dans `Admin.jsx`.
- Un Context global d'authentification (`onAuthStateChange`) pour centraliser session/profil et réagir aux suspensions en cours de session.
- Les nouvelles tables métier Phase 02 avec policies RLS dédiées à chaque rôle.
- Une Edge Function (ou RPC contrôlée) de création de compte côté serveur si l'on veut supprimer le risque de compte orphelin et permettre à l'admin de choisir le rôle à la création.
- Une suite minimale de tests automatisés (au moins sur les helpers/routes critiques et des tests manuels documentés pour les policies RLS).

### Risques

1. **Contrôle des écrans uniquement côté navigateur** : la sécurité réelle dépend des policies RLS et des Edge Functions ; toute nouvelle donnée sensible Phase 02 doit être protégée côté PostgreSQL.
2. **Double définition triggers/policies** entre `supabase/migrations/` et `supabase/security.sql` : risque de divergence entre environnements si un projet est recréé depuis les seules migrations.
3. **Protection du dernier admin non assurée en base** : un admin actif peut théoriquement modifier son propre rôle ou suspendre le dernier admin via appel API direct.
4. **Absence d'écouteur global de session** : un compte suspendu reste actif dans un onglet déjà ouvert jusqu'au prochain changement de route protégée ou rechargement.
5. **Mots de passe forts vérifiés côté client uniquement** (à renforcer côté configuration Supabase Auth si nécessaire).
6. **Absence de tests automatisés** : risque de régression lors de la refactorisation vers `ADMIN` / `MENTOR` / `INTERN`.
7. **Identifiants de comptes de test présents dans `README.md`** : exposition publique sur le dépôt GitHub.

---

## 9. Plan de migration proposé vers `ADMIN` / `MENTOR` / `INTERN` (additif, sans suppression de données)

> Statut : **proposition uniquement — aucune migration SQL appliquée, en attente de validation du mentor.**

Principe directeur : **migrations additives uniquement, zéro suppression de table ou de données existantes, compatibilité ascendante pendant toute la transition.**

1. **Unifier l'état de base de référence (migration additive / idempotente)**
   - Versionner dans une nouvelle migration SQL la définition finale de `public.is_admin()` (`role = 'ADMIN' AND status = 'ACTIVE'`, `search_path = public`) et choisir un seul trigger `BEFORE UPDATE` propre (avec protection supplémentaire empêchant de supprimer/rétrograder/suspendre le dernier `ADMIN` actif).
2. **Élargir les rôles autorisés sans casser `'USER'`**
   - Ajouter (après vérification des valeurs existantes via `SELECT DISTINCT role FROM "Profiles";`) une contrainte `CHECK` additive : `role IN ('USER', 'ADMIN', 'MENTOR', 'INTERN')`, ainsi que `status IN ('ACTIVE', 'SUSPENDED')`.
   - Conserver `'USER'` comme valeur autorisée pendant toute la transition afin qu'aucune session ni aucun ancien client ne casse.
3. **Ajouter les helpers RLS par rôle (additif)**
   - Conserver `public.is_admin()` inchangé.
   - Ajouter `public.is_mentor()` (`SECURITY DEFINER`, `SET search_path = public`, `role = 'MENTOR' AND status = 'ACTIVE'`) et `public.has_role(target_role text)` si utile pour les futures policies métier.
4. **Migration des comptes `'USER'` existants (optionnelle, après validation mentor)**
   - Sauvegarder/exporter la liste `(id, role, status)` avant toute mise à jour.
   - Exécuter un `UPDATE "Profiles" SET role = 'INTERN' WHERE role = 'USER';` explicite uniquement après validation du mentor (aucune ligne supprimée).
   - Mettre à jour le défaut de colonne (`ALTER COLUMN role SET DEFAULT 'INTERN'`) et la policy `INSERT` d'auto-inscription (`role = 'INTERN'`) en même temps que le code frontend.
5. **Adapter le frontend de manière rétrocompatible**
   - Généraliser `ProtectedRoute` (`requiredRole` / `allowedRoles`), tout en acceptant temporairement `'USER'` comme équivalent d'`'INTERN'` si la migration des données n'est pas encore passée.
   - Créer une table de redirection post-login par rôle (`ADMIN` → `/admin`, `MENTOR` → espace mentor, `INTERN` → `/dashboard`).
   - Ajouter `MENTOR` et `INTERN` dans les filtres et dans la création/modification de comptes dans `Admin.jsx`.
   - Ajouter un `AuthContext` global (`onAuthStateChange`).
6. **Vérifications avant retrait éventuel de `'USER'`**
   - Tester en environnement de staging/préproduction les 3 rôles (`ADMIN`, `MENTOR`, `INTERN`) et les cas `SUSPENDED` (login, navigation directe, appel API RLS, Edge Function `delete-user`).
   - Ne retirer `'USER'` de la contrainte `CHECK` et du fallback frontend qu'après validation finale du mentor et confirmation qu'il n'existe plus aucune ligne `role = 'USER'`.

---

*Fin du rapport d'audit — Phase 02 (branche `phase-02`, mis à jour le 2026-12-29).*
