# AUDIT — PHASE 02

Audit en lecture seule effectué le 2026-12-27. Aucun fichier modifié, aucune migration SQL exécutée, aucun lancement de serveur.

> Note : le dépôt n'est pas un repo git et aucune branche « phase-02 » n'a été trouvée sur le disque. L'audit porte sur l'état actuel du projet importé (dossier `Frontend/` + `supabase/`).

---

## 1. Stack et structure des dossiers

**Stack**

| Élément | Détail |
|---|---|
| Framework | React 18.3 (JSX, sans TypeScript) |
| Build | Vite 5.4 + `@vitejs/plugin-react` |
| Routage | `react-router-dom` 6.26 |
| Backend | Supabase (`@supabase/supabase-js` 2.45) : Auth, base, Edge Functions |
| CSS | Un seul fichier global `Frontend/Src/Index.css` (classes utilitaires + dashboard, aucun framework UI) |
| Hébergement | Vercel (`vercel.json` avec rewrite SPA `/(.*)` → `/index.html`) |
| État global | Aucun (pas de Context, pas de Redux, pas de `onAuthStateChange` global) |

**Arborescence**

```
Frontend/
  index.html
  package.json
  vite.config.js
  vercel.json
  .env.example                  # modèle de variables (à ne pas copier tel quel, voir bugs)
  Src/
    Main.jsx                    # point d'entrée React
    App.jsx                     # toutes les routes
    Index.css                   # tout le style
    lib/supabase.js             # client Supabase (anon key)
    components/
      ProtectedRoute.jsx        # garde de route (avec option admin)
    Pages/
      Login.jsx
      Register.jsx
      ForgotPassword.jsx
      Dashboard.jsx
      Profile.jsx
      Admin.jsx
supabase/
  config.toml                   # config Edge Functions
  functions/
    delete-user/index.ts        # suppression utilisateur (déployée)
  migrations/
    20261226205420_create_profiles_table_with_rls.sql
    20261226205434_tighten_profiles_grants.sql
```

---

## 2. Routes / pages existantes

| Route | Page | Accès | Contenu |
|---|---|---|---|
| `/` | — | publique | Redirection vers `/login` |
| `/login` | `Login.jsx` | publique | Connexion email + mot de passe, bouton œil, détection compte suspendu, redirection selon rôle |
| `/register` | `Register.jsx` | publique | Nom, email, mot de passe fort (jauge 5 critères), confirmation, case conditions |
| `/forgot-password` | `ForgotPassword.jsx` | publique | Envoi d'un email de réinitialisation |
| `/dashboard` | `Dashboard.jsx` | connectée | Cartes (rôle / statut / date), tableau d'infos, sidebar, création de la fiche Profiles au premier passage |
| `/profile` | `Profile.jsx` | connectée | Modification du nom complet |
| `/admin` | `Admin.jsx` | ADMIN uniquement | Création de comptes, recherche/filtres, bascule rôle et statut, suppression via fonction serveur |

**Protection** : `/dashboard` et `/profile` passent par `ProtectedRoute` (vérifie seulement que l'utilisateur est connecté). `/admin` passe par `ProtectedRoute needAdmin={true}` **et** refait sa propre vérification interne (double protection). La sidebar du Dashboard n'affiche le lien « Gérer les utilisateurs » que si `role === 'ADMIN'`.

---

## 3. Fonctionnement de l'Auth Supabase et stockage du rôle

**Auth** : Supabase Auth email/mot de passe, confirmation email désactivée.

- Inscription : `supabase.auth.signUp({ email, password, options: { data: { full_name } } })` — le **nom** est stocké dans `user_metadata.full_name` de `auth.users`.
- Connexion : `signInWithPassword`, puis lecture de la fiche `Profiles` de l'utilisateur : si `status === 'SUSPENDED'` → `signOut()` immédiat + message d'erreur ; sinon redirection `/admin` si `role === 'ADMIN'`, `/dashboard` sinon.
- Mot de passe oublié : `resetPasswordForEmail` (lien par email).
- Déconnexion : `signOut` (Dashboard).
- Session : lue ponctuellement via `supabase.auth.getUser()` dans chaque page ; **aucun écouteur global `onAuthStateChange`** (pas de Context d'auth).

**Où est stocké le rôle** : dans la table `Profiles` (colonne `role`), **pas** dans le JWT ni dans `user_metadata`. `user_metadata` ne contient que `full_name` — c'est le bon choix, car `user_metadata` est modifiable par l'utilisateur alors que `Profiles` est protégé par RLS. Le rôle est donc vérifié côté base, mais **le contrôle d'accès côté client repose sur ce que le navigateur lit** (voir §5 risques).

---

## 4. Tables Supabase utilisées et policies RLS

**Une seule table métier : `Profiles`** (le code ne touche à aucune autre table ; `auth.users` est géré uniquement par Supabase Auth et par la fonction `delete-user`).

Colonnes : `id` (uuid, PK, = id auth, CASCADE), `full_name`, `email`, `role` (défaut `USER`), `status` (défaut `ACTIVE`), `created_at`.

**RLS (définies dans les migrations ci-dessous, appliquées en base)**

Fichier `20261226205420_create_profiles_table_with_rls.sql` :

| Élément | Détail |
|---|---|
| RLS | Activée sur `Profiles` |
| Fonction `is_admin()` | `SECURITY DEFINER`, lit le rôle de l'appelant sans récursion ; EXECUTE retiré à PUBLIC/anon, donné à `authenticated` |
| Déclencheur `profiles_protect_privileged` | Avant chaque UPDATE : un non-ADMIN ne peut changer ni `id`, ni `email`, ni `role`, ni `status`, ni `created_at` (valeurs écrasées par l'ancien état) |
| SELECT | `auth.uid() = id OR is_admin()` — chacun lit sa fiche, l'ADMIN lit tout |
| INSERT | `auth.uid() = id AND role = 'USER' AND status = 'ACTIVE'` — auto-création forcée en simple utilisateur actif ; l'ADMIN peut créer des fiches pour les comptes qu'il gère |
| UPDATE | `auth.uid() = id OR is_admin()` (colonnes privilégiées protégées par le déclencheur) |
| DELETE | Aucune policy pour les clients : la suppression passe uniquement par la fonction serveur `delete-user` (clé `service_role`) |
| Grants | `authenticated` : SELECT/INSERT/UPDATE ; `service_role` : tout ; `anon` : aucun (voir migration suivante) |

Fichier `20261226205434_tighten_profiles_grants.sql` : retire tous les droits de `anon` sur `Profiles` et l'EXECUTE de la fonction du déclencheur pour PUBLIC/anon/authenticated.

**Edge Function `delete-user`** (déployée, `verify_jwt = true`) : vérifie côté serveur que l'appelant est connecté, ADMIN et non suspendu ; refuse l'auto-suppression ; supprime le compte auth (la fiche `Profiles` part en cascade). Le front l'appelle déjà via `supabase.functions.invoke('delete-user')`.

---

## 5. Phase 02 — réutilisable, à corriger, à créer, risques

### Réutilisable tel quel

- **Le client Supabase** (`lib/supabase.js`) et le pattern de connexion/déconnexion.
- **`ProtectedRoute`** : il suffit de généraliser le booléen `needAdmin` en `requiredRole` ("ADMIN" | "MENTOR" | "INTERN") pour protéger n'importe quelle page par rôle.
- **La structure de la table `Profiles`** : la colonne `role` est du texte, les valeurs `MENTOR`/`INTERN` rentrent sans aucune migration de structure.
- **Page Admin** : la création de compte, la recherche/filtres, la bascule de statut et la suppression fonctionnent et serviront de modèle pour toute gestion de contenu.
- **Les composants visuels** (`card`, `dash-*`, jauge de mot de passe, bouton œil) directement réutilisables pour les nouvelles pages.
- **La fonction `delete-user`** et le pattern Edge Function + CORS + vérification ADMIN côté serveur.
- **La double protection de route** (route + page) et la redirection post-login par rôle (à transformer en table de correspondance rôle → page).

### À corriger (voir aussi §6)

- Ordre des vérifications dans `Register.jsx` (case conditions testée après l'appel réseau).
- `.env.example` contient un nom de domaine erroné et des espaces autour de `=`.
- `Login.jsx` : `.single()` au lieu de `.maybeSingle()` — un utilisateur dont la fiche n'existe pas encore provoque une erreur silencieuse.
- La page Admin crée le compte auth puis insère la fiche : si la seconde étape échoue, il reste un compte sans fiche (orphelin).
- La sidebar disparaît entièrement sous 768px sans menu de substitution (navigation impossible sur mobile).

### À créer pour la Phase 02

- **Généralisation des rôles** : `requiredRole` dans `ProtectedRoute`, options MENTOR/INTERN dans les filtres et dans un sélecteur de rôle à la création de compte, redirection post-login par rôle.
- **Un Context d'authentification global** (`onAuthStateChange`) pour éviter de refetcher l'utilisateur dans chaque page et réagir aux déconnexions/suspensions en cours de session.
- **Éventuellement** : fonction SQL RPC `get_all_profiles()` côté base si la Phase 02 doit lister des utilisateurs hors rôle ADMIN (la policy SELECT actuelle ne renvoie que sa propre fiche aux non-admins).

### Risques

1. **Les rôles ne sont contrôlés que dans le navigateur** pour l'accès aux pages (RLS protège les données, pas les écrans). Toute donnée sensible de Phase 02 doit être protégée par de nouvelles policies RLS, jamais seulement par une page.
2. **Un ADMIN peut se retirer lui-même son rôle ou se suspendre** (le déclencheur ne bloque que les non-admins) — risque de blocage si c'est le dernier admin.
3. **Pas d'écouteur de session** : un compte suspendu en cours de session n'est pas déconnecté tant qu'il ne se reconnecte pas.
4. **Mots de passe forts exigés côté client uniquement** ; Supabase accepte des mots de passe faibles via d'autres canaux (invitations, dashboard).
5. **Aucun test automatisé** : toute la Phase 02 reposera sur des vérifications manuelles.

---

## 6. Bugs constatés

1. **`Register.jsx` — conditions acceptées après l'inscription** : le test `if (!accept)` est placé *après* `supabase.auth.signUp(...)`. Le bouton est bien désactivé tant que la case n'est pas cochée, mais si elle est décochée pendant la requête, un compte est créé sans conditions acceptées. Le test doit précéder l'appel réseau.
2. **`.env.example` erroné** : domaine mal orthographié (`https://votre-projet.sapabase.co`) et espaces autour de `=` (`VITE_SUPABASE_URL = ...`). Si quelqu'un copie ce fichier, la config échoue. De plus, `Frontend/.env` n'existe pas : l'application ne peut pas démarrer correctement tant qu'il n'est pas créé avec les vraies valeurs.
3. **`Login.jsx` — `.single()` sur une fiche absente** : si l'utilisateur connecté n'a pas encore de fiche `Profiles` (inscription sans passage par le Dashboard), `.single()` renvoie une erreur, `profile` vaut `null` : la vérification « suspendu » est sautée et l'utilisateur part vers `/dashboard`. Utiliser `.maybeSingle()` et gérer le cas null.
4. **`Admin.jsx` — comptes orphelins possibles** : la création fait `signUp` (auth) puis insère la fiche `Profiles`. Si l'insertion échoue (réseau, policy), le compte auth existe sans fiche : l'utilisateur peut se connecter mais la page Admin ne le listera jamais, et `Login`/`Dashboard` géreront mal son profil.
5. **`ProtectedRoute` ne vérifie pas le statut sur `/dashboard` et `/profile`** : la vérification « non suspendu » n'existe qu'à la connexion et sur `/admin`. Un utilisateur suspendu en cours de session garde l'accès au Dashboard.
6. **`Profile.jsx` — sauvegarde silencieuse sans fiche** : si l'utilisateur n'a pas de fiche `Profiles`, l'UPDATE ne modifie zéro ligne sans erreur visible ; le nom saisi est perdu à la navigation (l'alerte de succès est mensongère).
7. **`Admin.jsx` — l'admin peut se rétrograder/suspendre lui-même** (et le dernier admin) : `toggleRole`/`toggleStatus` ne vérifient pas `u.id === user.id`.
8. **CSS — sélecteur cassé** : `Index.css` ligne 143, `.dash-info-table th:last-child, dash-info-table td:last-child` — il manque le point devant la deuxième classe ; la règle ne s'applique pas aux cellules.
9. **`App.jsx` — redirection sans `replace`** : `<Navigate to="/login" />` depuis `/` laisse `/` dans l'historique ; bouton « retour » du navigateur ramène à `/` qui redirige à nouveau (mineur).
10. **Détection de doublon fragile dans Register/Admin** : le message « email existe déjà » est détecté par `error.message.includes("already registered")` — dépend du libellé exact renvoyé par Supabase, qui peut changer selon la version/locale.

---

*Fin de l'audit — aucune modification appliquée.*
