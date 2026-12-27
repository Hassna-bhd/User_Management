# Project memory

## Product intent & audience

- Application de gestion d'utilisateurs (React 18 + Vite, react-router, code dans `Frontend/`), authentification Supabase, hébergement Vercel.
- Audience : utilisateurs finaux connectés + administrateurs. Extension prévue vers trois rôles : ADMIN / MENTOR / INTERN.
- Phase 02 en préparation : un audit complet a été livré dans `AUDIT-PHASE-02.md` (branche demandée « pahse-02 » non existante — pas de dépôt git ; audit porté sur l'état des fichiers importés).

## Brand personality & voice

- Interface simple et fonctionnelle, libellés en français.

## Visual design & UX direction

- Pages publiques : `/login` (email + mot de passe, bouton œil), `/register` (nom, email, mot de passe fort avec jauge, conditions), `/forgot-password`.
- Pages connectées : `/dashboard` (cartes rôle/statut/date, tableau d'infos, sidebar), `/profile` (modification du nom).
- Page admin `/admin` : créer des comptes, recherche/filtres, bascule de rôle, suspension/activation, suppression (avec confirmation).
- La sidebar du Dashboard n'affiche le lien admin que pour les ADMIN ; pattern de route protégée réutilisable acceptant un rôle requis.
- Un seul fichier CSS global ; aucun état global (pas de store).

## Decisions, constraints & rationale

- Supabase Auth email/mot de passe (`signInWithPassword`, `signUp`, `resetPasswordForEmail`, `signOut`) ; le nom est stocké dans les métadonnées (`full_name`) ; le rôle vit dans la colonne `role` de la table `Profiles` (ni JWT ni métadonnées — choix validé).
- Table `Profiles` : `id` (= id auth), `full_name`, `email`, `role`, `status`, `created_at`. Rôles `USER` / `ADMIN` (structure prête pour `MENTOR` / `INTERN`) ; statuts `ACTIVE` / `SUSPENDED`.
- La ligne `Profiles` est créée au premier chargement du Dashboard (rôle `USER`, statut `ACTIVE`), pas à l'inscription.
- Un compte `SUSPENDED` est déconnecté à la connexion ; redirection `/admin` si ADMIN, sinon `/dashboard`.
- Protection de `/admin` double (route + page) ; client Supabase de la page Admin avec clé publique.
- RLS activée sur `Profiles` (2 migrations dans le projet, détaillées dans l'audit) : lecture de sa fiche seulement (ADMIN : toutes), création limitée à sa fiche avec rôle/statut forcés, modification limitée au nom, déclencheur bloquant auto-changement de rôle/statut/email/id, aucun accès `anon`.
- Fonction serveur `delete-user` déployée : suppression effective depuis l'Admin (vérifications serveur : ADMIN non suspendu, auto-suppression interdite, supprime auth + `Profiles`).
- Audit initial et audit Phase 02 effectués en lecture seule, sans serveur, sans modification de code ni migration SQL (consignes récurrentes de l'utilisateur).

## Open questions & assumptions

- **Premier compte ADMIN à nommer manuellement** : aucune auto-promotion possible (voulu) ; une commande SQL reste à fournir à exécuter dans l'éditeur Supabase.
- Bugs identifiés à l'audit (10) à corriger en Phase 02, dont : case « conditions » vérifiée après création du compte, exemple d'environnement erroné, risque de comptes orphelins à la création admin, utilisateur suspendu gardant l'accès au dashboard en cours de session.
- Risque principal noté : les contrôles de rôle sont côté navigateur pour les écrans ; toute nouvelle donnée Phase 02 devra avoir ses propres règles RLS.
- Extension MENTOR/INTERN prévue mais non confirmée (généraliser `ProtectedRoute`, options Admin, redirection par rôle).