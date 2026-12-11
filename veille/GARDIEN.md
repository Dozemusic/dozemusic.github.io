# Gardien DOZE : registre des risques et réponses prévues

Le gardien, c'est le robot DOZE quand il contrôle la santé de l'appli au lieu de l'améliorer. À chaque passage (nuit et midi), il lance `python3 -I veille/outils/sante.py`, lit ce registre, applique la réponse prévue, puis note dans JOURNAL.md ce qu'il a vu et fait.

Règles du gardien :
1. **D'abord ne pas nuire** : une réparation n'est publiée qu'après les tests (node --check, Playwright 390×844 et 1280×860, aucune erreur). Dans le doute, on prévient Charles plutôt que de publier.
2. **Chercher la cause avant de corriger** : reproduire, mesurer, une seule hypothèse à la fois (méthode « débogage systématique »). Une correction qui ne s'appuie pas sur une cause observée n'est pas une correction.
3. **Toujours un plan B** : chaque dépendance extérieure (Suno, CDN, Supabase, GitHub) doit avoir une solution de repli écrite ici.
4. **Prévenir Charles seulement quand il doit agir**, avec des étapes simples. Jamais de mot de passe demandé dans la discussion.
5. **Tenir ce registre à jour** : chaque incident réel ajoute ou corrige une ligne.

## Contrôles automatiques (sante.py)

| Code | Ce qui est vérifié | Seuil d'alerte |
|---|---|---|
| CODE | Syntaxe d'app.js et de sw.js, même numéro de version dans app.js, index.html, sw.js et README | toute erreur |
| PAGES | Dernière publication GitHub Pages réussie | échec |
| BASE | Supabase répond, nombre de titres visibles et masqués | pas de réponse |
| DEPENDANCE | Part des titres lus chez un tiers (Suno…) au lieu du stockage DOZE | plus de 10 % = attention, plus de 50 % = panne |
| NOUVEAUTES | Âge du dernier titre ajouté | 3 jours ou plus (synchronisation peut-être bloquée) |
| SUNO / ROBOT | Version de suno-sync déployée, et adresses audio que Suno accepte vu du serveur | aucune adresse acceptée |
| SITEMAP | sitemap.xml couvre tous les titres | titres manquants |

## Registre des risques

| # | Risque | Signe | Réponse prévue | Qui |
|---|---|---|---|---|
| R1 | **Suno ferme ou change l'accès à ses fichiers** (1er déc. 2026 : MP4 et MP3 → 403, .m4a CHIFFRÉ donc muet) | DEPENDANCE, lecture « Ce titre ne se lit pas » | **NE PAS migrer le .m4a (chiffré, muet — vérifié)**. Lecture assurée par le lecteur officiel de Suno intégré (embed, 6.16.7). Indépendance réelle = réimporter les fichiers d'origine : Studio « Créer » ou « Remplacer les sons » (fichiers que Charles télécharge depuis son compte Suno). Déchiffrement exclu | Lecture auto (embed) + Charles pour les fichiers |
| R2 | Suno change la structure de ses pages | synchronisation « 0 ajout » alors que Charles a publié, ou relais « suno-import » vide | Relever une page via le relais, adapter `parseSongs` (suno-sync et suno-import), tester avec une page enregistrée | Robot, redéploiement par Charles |
| R3 | Fonction Supabase (suno-sync, suno-import) pas redéployée après une correction du dépôt | ROBOT « ancienne version » | Rappeler à Charles les 4 étapes PC (copier le fichier brut, coller, Deploy) | Charles |
| R4 | Quotas gratuits Supabase dépassés (stockage 1 Go, trafic 5 Go/mois, base 500 Mo) | erreurs 402/429, téléversements refusés | Surveiller le tableau « Usage » ; au-delà de 70 % : compresser (AAC 128 kb/s), ne garder qu'une copie par titre, puis proposer l'offre payante à Charles | Robot alerte, Charles décide |
| R5 | Projet Supabase mis en pause (inactivité de l'offre gratuite) | BASE ne répond pas | Prévenir Charles : bouton « Restore project » dans le tableau de bord | Charles |
| R6 | Publication GitHub Pages en échec | PAGES en échec | Lire le journal de l'action, corriger, republier | Robot |
| R7 | Version cassée publiée | erreurs JavaScript aux tests, plaintes | Revenir au commit précédent (git revert), republier, puis corriger à part | Robot |
| R8 | Anciennes versions restées sur les téléphones | utilisateur sans la dernière fonction | Contrôle de version de l'appli (rechargement auto), page servie par le service worker mise à jour en arrière-plan | Automatique |
| R9 | Mise à jour d'iOS ou d'Android qui change l'audio (écran verrouillé, mode silencieux, Web Audio) | plaintes iPhone | Veille WebKit (bugs.webkit.org, notes de version Safari), test sur iPhone réel par Charles | Robot + Charles |
| R10 | Lecteurs SoundCloud / YouTube des Tendances modifiés ou bloqués | Tendances muettes | Masquer automatiquement les titres en erreur (déjà fait pour les titres bloqués par pays), revoir l'intégration | Robot |
| R11 | Clé publique Supabase changée ou révoquée | BASE : erreur 401 | Demander à Charles la nouvelle clé « publishable » (elle est publique, pas un secret) et la mettre dans config.js | Charles + Robot |
| R12 | Contenu signalé (abus, droits d'auteur) | signalements dans le Studio | Masquage automatique à 5 signalements (existant) ; prévenir Charles pour les cas graves | Automatique + Charles |
| R13 | Cache du téléphone vidé, téléchargements perdus | « X/Y disponibles » | Récupération automatique (6.16.0) | Automatique |
| R15 | Une autre appli du même site (ex. /ntchan/) passe par le service worker de DOZE | l'accueil de DOZE affiche une autre appli, page bloquée sur « Chargement… » | Le service worker de DOZE ignore /ntchan/ et ne garde que sa propre page d'accueil (6.19.1) ; toute nouvelle appli dans un sous-dossier doit être ajoutée à cette exclusion | Robot |
| R14 | Perte d'accès du robot à GitHub (push refusé) | push refusé | Le dire clairement dans le compte rendu, ne jamais forcer ; garder le travail dans un commit local | Robot |

## Cap produit (1er déc. 2026)
Pour ne plus jamais dépendre d'un tiers (leçon de la coupure Suno), DOZE devient un **studio** : on génère la musique et on l'héberge soi-même. Démarré en 6.18.0 (écran « Créer », endpoint suno-sync?addtrack). Étape suivante : génération directement dans l'appli via une API de création musicale (clé à fournir par Charles) ; en attendant, l'assistant DOZE génère sur demande et l'admin publie le fichier via « Créer ».

## Historique des incidents

- 2026-12-11 — R15 : sur l'iPhone de Charles, l'adresse de DOZE affichait N'TCHAN bloqué sur « Chargement… ». Cause : le service worker de DOZE (portée « / ») gardait toute page ouverte comme « page d'accueil », y compris /ntchan/ ; DOZE rouvrait ensuite la page N'TCHAN avec les fichiers de DOZE. Corrigé en 6.19.1 (exclusion de /ntchan/, seule la vraie page d'accueil est gardée ; le changement de version efface la copie abîmée). Testé avec un vrai service worker.

- 2026-12-01 — R1 : Suno refuse ses MP4 (403) ; tous les titres Suno muets sauf téléchargés. Secours .m4a (6.16.2) refusé aussi sur iPhone. Mise à l'abri du catalogue préparée (6.16.3), en attente du redéploiement de suno-sync. Leçon : aucun titre ne doit dépendre d'un seul serveur extérieur.
- 2026-12-01 (soir, suite) — **Erreur du robot, corrigée** : le .m4a CloudFront de Suno est CHIFFRÉ (contenu aléatoire, aucune en-tête « ftyp », entropie 8 bits/octet). Les 60 copies étaient illisibles : « ça joue mais on n'entend rien ». Annulé aussitôt (?revert=1 : 60 adresses d'origine remises, 60 copies effacées). Garde-fous ajoutés : le robot et l'appli vérifient l'en-tête audio avant de garder un fichier ; l'appli s'arrête après 3 titres illisibles d'affilée au lieu de sauter en boucle (6.16.4). Leçon : toujours ÉCOUTER (décoder) un échantillon avant une migration en masse, pas seulement vérifier la réponse 200. R1 : solution durable livrée le 1er déc. au soir — import groupé des fichiers Suno d'origine (Mon compte › admin › « Remplacer les sons »), hébergés dans le stockage DOZE. Le déchiffrement du flux Suno reste exclu (protection d'un tiers). Nouvel outil : suno-sync?setaudio (clé admin vérifiée).
- 2026-12-01 (soir) — (annulé ensuite) suno-sync redéployé par le robot (API de gestion Supabase, clé à durée limitée créée par Charles, droits « Edge Functions » seulement). Diagnostic : Suno refuse cdn1 (MP4 et MP3 → 403) mais accepte le .m4a CloudFront depuis le serveur. Migration : 55 titres copiés dans le stockage DOZE, puis 5 nouvelles chansons synchronisées : 60/60 titres à l'abri. Stockage utilisé ≈ 60 × 4 Mo sur 1 Go : surveiller R4.
- 2026-12-01 — Ouverture lente (page blanche jusqu'à 3 s) : corrigé en 6.16.3 (page servie depuis le téléphone).
