# Project memory

## Product intent & audience

- Application de gestion d'utilisateurs (React 18 + Vite, react-router, code dans `Frontend/`), authentification Supabase, hébergement Vercel.
- Audience : utilisateurs finaux connectés + administrateurs. Extension prévue vers trois rôles : ADMIN / MENTOR / INTERN.
- Phase 02 : un audit complet a été livré dans `AUDIT-PHASE-02.md` (aucun dépôt git ; audit porté sur l'état des fichiers importés).

## Brand personality & voice

- Interface simple et fonctionnelle, libellés en français.

## Visual design & UX direction

- Pages publiques : `/login` (email + mot de passe, bouton œil), `/register` (nom, email, mot de passe fort avec jauge, conditions), `/forgot-password`.
- Pages connectées : `/dashboard` (cartes rôle/statut/date, tableau d'infos, sidebar), `/profile` (modification du nom).
- Page admin `/admin` : créer des comptes, recherche/filtres, bascule de rôle, suspension/activation, suppression (avec confirmation).
- La sidebar du Dashboard n'affiche le lien admin que pour les ADMIN ; pattern de route protégée réutilisable acceptant un rôle requis.
- Un seul fichier CSS global ; aucun état global (pas de store).

## Decisions, constraints & rationale

- Supabase Auth email/mot de passe ; le nom est stocké dans les métadonnées (`full_name`) ; le rôle vit dans la colonne `role` de la table `Profiles` (ni JWT ni métadonnées — choix validé).
- Table `Profiles` : `id` (= id auth), `full_name`, `email`, `role`, `status`, `created_at`. Rôles `USER` / `ADMIN` (structure prête pour `MENTOR` / `INTERN`) ; statuts `ACTIVE` / `SUSPENDED`.
- La ligne `Profiles` est créée au premier chargement du Dashboard (ou à la sauvegarde du profil si absente), rôle `USER`, statut `ACTIVE`.
- Un compte `SUSPENDED` est déconnecté à la connexion et via `ProtectedRoute` (déconnexion + écran dédié + retour `/login`) ; redirection `/admin` si ADMIN, sinon `/dashboard`.
- Protection de `/admin` double (route + page) ; client Supabase de la page Admin avec clé publique.
- RLS activée sur `Profiles` (2 migrations détaillées dans l'audit) : lecture de sa fiche seulement (ADMIN : toutes), création limitée à sa fiche avec rôle/statut forcés, modification limitée au nom, déclencheur bloquant auto-changement de rôle/statut/email/id, aucun accès `anon`.
- Fonction serveur `delete-user` déployée : suppression effective depuis l'Admin (vérifications serveur : ADMIN non suspendu, auto-suppression interdite, supprime auth + `Profiles`).
- 8 bugs de l'audit corrigés sur demande explicite (sans toucher au design ni à Supabase, sans migration SQL, sans nouvelle page) : vérification « conditions » avant `signUp`, `.maybeSingle()` dans Login, blocage des comptes `SUSPENDED` dans `ProtectedRoute`, création de fiche Profiles manquante dans Profile, interdiction pour l'admin de changer son propre rôle/suspension, sélecteur CSS `dash-info-table` réparé, redirection `/` → `/login` avec `replace`, `.env.example` corrigé. Build vérifié après corrections.
- Résilience au démarrage (page blanche corrigée) : le fichier `Frontend/.env` avait été supprimé (à la demande de l'utilisateur), faisant planter le client Supabase au chargement. Corrections : `Frontend/Src/lib/supabase.js` démarre avec des valeurs de secours et expose un indicateur de configuration effective ; `Frontend/Src/App.jsx` affiche un écran « Configuration requise » (instruisant de recréer `Frontend/.env` avec `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`) tant que les clés sont absentes. Ne jamais stocker de valeurs de clés réelles dans la mémoire — l'utilisateur doit recréer son `.env` lui-même.
- Consignes récurrentes de l'utilisateur : audits/corrections en lecture seule ou ciblées, jamais de serveur lancé ni de migration SQL ; pas de modification du design sauf demande explicite.

## Open questions & assumptions

- **Premier compte ADMIN à nommer manuellement** : aucune auto-promotion possible (voulu) ; une commande SQL reste à fournir à exécuter dans l'éditeur Supabase.
- Le `.env` doit être recréé par l'utilisateur ; tant que ce n'est pas fait, l'app montre l'écran de configuration.
- Risque principal noté : les contrôles de rôle restent côté navigateur pour les écrans ; toute nouvelle donnée Phase 02 devra avoir ses propres règles RLS.
- Extension MENTOR/INTERN prévue mais non confirmée (généraliser `ProtectedRoute`, options Admin, redirection par rôle).