# Project memory

## Product intent & audience

- Application de gestion d'utilisateurs (React, code dans `Frontend/`) avec authentification Supabase.
- Audience : utilisateurs finaux connectés + administrateurs. Extension prévue vers trois rôles : ADMIN / MENTOR / INTERN.

## Brand personality & voice

- Interface simple et fonctionnelle, libellés en français.

## Visual design & UX direction

- Pages publiques : `/login` (email + mot de passe, bouton œil), `/register` (nom, email, mot de passe fort avec jauge, conditions), `/forgot-password`.
- Pages connectées : `/dashboard` (cartes rôle/statut/date, tableau d'infos, sidebar), `/profile` (modification du nom).
- Page admin `/admin` : créer des comptes, recherche/filtres, bascule de rôle, suspension/activation, suppression.
- La sidebar du Dashboard n'affiche le lien admin que pour les ADMIN.
- Pattern de route protégée réutilisable acceptant un rôle requis.

## Decisions, constraints & rationale

- Supabase Auth email/mot de passe (`signInWithPassword`, `signUp`, `resetPasswordForEmail`, `signOut`) ; le nom est stocké dans les métadonnées (`full_name`).
- Table `Profiles` : colonnes `id` (= id auth), `full_name`, `email`, `role`, `status`, `created_at`. Valeurs de rôle : `USER` / `ADMIN` (extension possible pour `MENTOR` / `INTERN` sans changer la structure) ; statuts `ACTIVE` / `SUSPENDED`.
- La ligne `Profiles` n'est pas créée à l'inscription mais au premier chargement du Dashboard (rôle `USER`, statut `ACTIVE`).
- Un compte `SUSPENDED` est déconnecté immédiatement à la connexion ; redirection `/admin` si ADMIN, sinon `/dashboard`.
- La protection de `/admin` est double (route + page). Le client Supabase « admin » de la page Admin utilise en réalité la clé publique → mêmes restrictions qu'une inscription normale.
- La suppression d'utilisateur repose sur une fonction serveur `delete-user` (non déployée actuellement).
- Audit effectué en lecture seule, sans lancement de serveur ni modification de code (instruction de l'utilisateur du 1er tour).

## Open questions & assumptions

- La base Supabase reliée au projet ne contient actuellement aucune table ni fonction `delete-user` — probablement une base de démo distincte du code. À (re)créer avant toute exécution.
- Contrôles de rôle uniquement côté navigateur : RLS à configurer sur `Profiles` avant une mise en production.
- Extension prévue mais non confirmée : rôles MENTOR et INTERN (généraliser la route protégée, ajouter les options dans la page Admin, destinations de redirection par rôle).