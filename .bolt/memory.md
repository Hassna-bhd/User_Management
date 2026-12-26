# Project memory

## Product intent & audience

- Application de gestion d'utilisateurs (React, code dans `Frontend/`) avec authentification Supabase.
- Audience : utilisateurs finaux connectés + administrateurs. Extension prévue vers trois rôles : ADMIN / MENTOR / INTERN.

## Brand personality & voice

- Interface simple et fonctionnelle, libellés en français.

## Visual design & UX direction

- Pages publiques : `/login` (email + mot de passe, bouton œil), `/register` (nom, email, mot de passe fort avec jauge, conditions), `/forgot-password`.
- Pages connectées : `/dashboard` (cartes rôle/statut/date, tableau d'infos, sidebar), `/profile` (modification du nom).
- Page admin `/admin` : créer des comptes, recherche/filtres, bascule de rôle, suspension/activation, suppression (avec confirmation).
- La sidebar du Dashboard n'affiche le lien admin que pour les ADMIN.
- Pattern de route protégée réutilisable acceptant un rôle requis.

## Decisions, constraints & rationale

- Supabase Auth email/mot de passe (`signInWithPassword`, `signUp`, `resetPasswordForEmail`, `signOut`) ; le nom est stocké dans les métadonnées (`full_name`).
- Table `Profiles` : colonnes `id` (= id auth), `full_name`, `email`, `role`, `status`, `created_at`. Rôles : `USER` / `ADMIN` (extension `MENTOR` / `INTERN` possible sans changer la structure) ; statuts `ACTIVE` / `SUSPENDED`.
- La ligne `Profiles` n'est pas créée à l'inscription mais au premier chargement du Dashboard (rôle `USER`, statut `ACTIVE`).
- Un compte `SUSPENDED` est déconnecté immédiatement à la connexion ; redirection `/admin` si ADMIN, sinon `/dashboard`.
- La protection de `/admin` est double (route + page). Le client Supabase « admin » de la page Admin utilise la clé publique.
- **RLS activée sur `Profiles` (migration appliquée, la base ayant dû être créée car vide)** :
  - Chaque utilisateur connecté ne lit que sa fiche ; seuls les ADMIN lisent toutes les fiches (vérification côté base, la page Admin continue de fonctionner).
  - Création limitée à sa propre fiche, avec rôle `USER` et statut `ACTIVE` forcés (auto-promotion impossible).
  - Modification limitée au nom ; un déclencheur annule toute tentative de changer son propre rôle/statut/email/id.
  - Aucun accès pour `anon` ; droits par défaut de `anon` retirés ; la fonction du déclencheur n'est pas appelable de l'extérieur.
- **Fonction serveur `delete-user` déployée** : la suppression depuis la page Admin est effective (aucune modification du code front nécessaire). Vérifications côté serveur : appelant connecté avec rôle ADMIN et non suspendu ; auto-suppression interdite ; supprime le compte auth et la fiche `Profiles` liée.
- Audit initial effectué en lecture seule, sans lancement de serveur ni modification de code (consigne du 1er tour).

## Open questions & assumptions

- **Premier compte ADMIN à nommer manuellement** : aucune règle ne permet l'auto-promotion (voulu). Une commande SQL est à exécuter dans l'éditeur Supabase une fois le compte créé — à fournir à l'utilisateur.
- Extension prévue mais non confirmée : rôles MENTOR et INTERN (généraliser la route protégée, options dans la page Admin, redirection par rôle).