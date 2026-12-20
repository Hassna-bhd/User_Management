# User_Management

Application web complete de gestion des utilisateurs avec authentification sécurisée, gestion des rôles (RBAC) et console d'administration.


 🛠️ Stack Technique

 Frontend :  React 18 + Vite ,  CSS, JavaScript
 Backend : Supabase
 Base de données : PostgreSQL via Supabase
 Authentification : Supabase Auth (Email /Password)
 Sécurité : Row Level Security (RLS) + Edge Functions 
 Déploiement :Vercel

⚙️ Installation et Démarrage

Suivez ces étapes pour installer et lancer le projet en local.

  Prérequis
   - Node.js version 18+
   - un  compte  Supabase

  Étapes d'installation

1. Cloner le dépôt
   bash
   git clone https://github.com[votre-utilisateur]/usermanagement.git
   cd usermanagement
   

2. Configurer les variables d'environnement
   VITE_SUPABASE_URL= https://ton-projet-Supabase
   VITE_SUPABASE_ANON_KEY= ta_cle_anon_publique
   


 📂 Structure du Projet

User_Management/
├── frontend/                 
│   ├── .env.example          
|   ├── index.html
|   ├── package.json
|   ├── vercel.json
|   ├── vite.config.js
│   └── src/
│       ├── components/           
|       |    ├── ProtectedRoute.jsx 
│       ├── pages/                
|       |    ├── Admin.jsx         
|       |    ├── Dashboard.jsx
|       |    ├── ForgotPassword.jsx
|       |    ├── Login.jsx
|       |    ├── Profile.jsx
│       |    └── Register.jsx
│       ├── lib/             
|       |    ├── supabase.js
│       ├── App.jsx               
|       ├── Index.css
|       └── Main.jsx
└── README.md                      


 🔐 Architecture des Rôles et Permissions

L'application repose sur un système de contrôle d'accès basé sur les rôles (RBAC) sécurisé via  des routes protégées .

| Fonctionnalité / Accès                                      | Utilisateur (USER)   | Administrateur (ADMIN)   |
| Consulter son profil et modifier ses infos                  |        ✅            |              ✅          |
| Créer et gérer ses propres données                          |        ✅            |              ✅          |
| Accéder au tableau de bord d'administration                 |        ❌            |              ✅          |
| Gérer l'ensemble des utilisateurs (créer, supprimer, éditer)|        ❌            |              ✅          |


🧪 Identifiants de Test


 👑 Compte Administrateur 
Email :test@admin.com
Mot de passe :1A2z3E4r@

👤 Compte Utilisateur Standard 
Email :test1@gmail.com
Mot de passe :WXC123v.

