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
- La ligne `Profiles` est créée au premier chargement du Dashboard (ou désormais à la sauvegarde du profil si absente), rôle `USER`, statut `ACTIVE`.
- Un compte `SUSPENDED` est déconnecté à la connexion et désormais aussi via `ProtectedRoute` (déconnexion + écran dédié + retour `/login`) ; redirection `/admin` si ADMIN, sinon `/dashboard`.
- Protection de `/admin` double (route + page) ; client Supabase de la page Admin avec clé publique.
- RLS activée sur `Profiles` (2 migrations détaillées dans l'audit) : lecture de sa fiche seulement (ADMIN : toutes), création limitée à sa fiche avec rôle/statut forcés, modification limitée au nom, déclencheur bloquant auto-changement de rôle/statut/email/id, aucun accès `anon`.
- Fonction serveur `delete-user` déployée : suppression effective depuis l'Admin (vérifications serveur : ADMIN non suspendu, auto-suppression interdite, supprime auth + `Profiles`).
- 8 bugs de l'audit corrigés sur demande explicite de l'utilisateur (sans toucher au design ni à Supabase, sans migration SQL, sans nouvelle page) : (1) case « conditions » vérifiée avant `signUp` dans Register ; (2) `.maybeSingle()` dans Login avec gestion de fiche Profiles absente ; (3) `ProtectedRoute` bloque les comptes `SUSPENDED` (déconnexion + écran dédié) ; (4) Profile crée la fiche (insert) si absente au lieu d'un `update` inefficace, sans succès mensonger ; (5) Admin empêche l'admin de changer son propre rôle ou de se suspendre ; (6) sélecteur CSS `dash-info-table` réparé (point manquant) ; (7) redirection `/` → `/login` avec `replace` ; (8) `.env.example` corrigé (domaine `supabase.co`, espaces autour des `=` retirés). Build vérifié après corrections.
- Consignes récurrentes de l'utilisateur : audits/corrections en lecture seule ou ciblées, jamais de serveur lancé ni de migration SQL ; pas de modification du design sauf demande explicite.

## Open questions & assumptions

- **Premier compte ADMIN à nommer manuellement** : aucune auto-promotion possible (voulu) ; une commande SQL reste à fournir à exécuter dans l'éditeur Supabase.
- Risque principal noté : les contrôles de rôle restent côté navigateur pour les écrans ; toute nouvelle donnée Phase 02 devra avoir ses propres règles RLS.
- Extension MENTOR/INTERN prévue mais non confirmée (généraliser `ProtectedRoute`, options Admin, redirection par rôle).