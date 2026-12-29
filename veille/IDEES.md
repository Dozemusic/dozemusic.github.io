# Idées d'amélioration DOZE

Format : `- [ ] (priorité) Idée — origine`. Le robot coche `[x]` avec la version quand c'est fait. Priorité : P1 = gros irritant chez les concurrents que DOZE peut battre facilement.

## Veille du 26 novembre 2026 (avis App Store FR et CI : Spotify, Deezer, Apple Music, Audiomack, YouTube Music, SoundCloud)
Plaintes les plus fréquentes : publicités envahissantes (Audiomack, YouTube Music, Spotify gratuit), hors ligne qui ne marche pas ou téléchargements qui disparaissent (Audiomack, Spotify CI, SoundCloud CI, YouTube Music), aléatoire qui rejoue toujours les mêmes titres (Spotify, YouTube Music), playlists perdues sans possibilité de récupération (Apple Music), interface où l'on ne retrouve plus ses playlists après une mise à jour (Deezer, Apple Music), radio qui propose des titres sans rapport (Apple Music), pas d'égaliseur (YouTube Music), musique IA non signalée (YouTube Music), écouter toute la discographie d'un artiste impossible (Deezer), paroles réservées au premium ou absentes (Deezer, Spotify), paiement sans carte Visa impossible (Deezer CI), crashs écran verrouillé et CarPlay (Deezer, YouTube Music), lenteur au lancement en 4G (Deezer).

DOZE a déjà : zéro pub, gratuit, mention « IA », égaliseur, hors ligne, paroles, radio d'un titre.

- [x] (P1) Corbeille : playlists et coups de cœur supprimés récupérables 30 jours — Apple Music (« 400 sons disparus ») — fait en 6.15.0 (Corbeille dans la Bibliothèque)
- [x] (P1) Aléatoire vraiment varié — fait en 6.5.0 (« Aléatoire DOZE », bouton « Hasard pur ») : ne pas rejouer un titre écouté dans les N derniers, mélange équilibré entre artistes — Spotify, YouTube Music
- [x] (P1) Vérification des téléchargements hors ligne au démarrage (titres manquants re-téléchargés, compteur clair « 34/34 disponibles ») — Audiomack, YouTube Music — fait en 6.16.0
- [ ] (P1) « Tout écouter » d'un artiste (discographie en un appui, aléatoire ou dans l'ordre) bien visible sur sa page — Deezer
- [ ] (P2) Mode économie de données (qualité réduite en 3G/4G, préchargement du titre suivant en Wi-Fi seulement, compteur de Mo) — Audiomack CI, Deezer 4G
- [ ] (P2) Radio plus pertinente : même genre, tempo proche (BPM déjà analysé), énergie proche — Apple Music
- [ ] (P2) Sauvegarde / transfert de la bibliothèque entre appareils par code ou QR (sans compte obligatoire) — Apple Music synchro
- [ ] (P2) Ouverture instantanée : afficher la dernière liste en cache avant le réseau, reprendre le dernier titre — Deezer « lent au lancement »
- [ ] (P2) Filtre « IA / humain » dans la recherche et la radio — YouTube Music
- [ ] (P3) Minuteur de sommeil avec fondu progressif et « fin du titre en cours »
- [ ] (P3) Écran « Mode voiture » : gros boutons, contraste élevé, recherche vocale — plaintes CarPlay
- [ ] (P3) Rubrique « Récap de la semaine » : temps d'écoute, artistes découverts, à partager

## Veille du 27 novembre 2026 (avis App Store NG : YouTube Music, Spotify ; Boomplay via analyses d'avis Google Play et Trustpilot)
Flux App Store vides ce jour pour us, gb et la plupart des applis en ng : à retenter demain.
Plaintes : YouTube Music NG — lecture automatique impossible à couper (« on avait l'option, pourquoi l'enlever ? »), onglets Paroles et « À découvrir » supprimés, 2 longues pubs par chanson, « pas de connexion internet » alors que le réseau est bon, hausse de prix. Spotify NG — pubs trop nombreuses, pas d'écoute hors ligne en gratuit, déconnecté du compte et « toutes mes playlists ont disparu », mise à jour qui casse la file d'attente. Boomplay — pubs plein écran impossibles à fermer qui figent l'appli, téléchargements peu fiables (source : analyses kimola.com et marlvel.ai d'avis Google Play, Trustpilot).

- [x] (P1) Interrupteur « Lecture automatique » bien visible (à la fin d'une liste : s'arrêter ou enchaîner sur la radio) — YouTube Music NG ; DOZE a déjà le réglage radio, à rendre visible dans le lecteur — fait en 6.13.0 (interrupteur en bas de « À suivre »)
- [ ] (P1) Mode hors connexion honnête : distinguer « pas de réseau » et « serveur lent », et basculer tout seul sur les titres téléchargés — YouTube Music NG
- [ ] (P2) File d'attente robuste : glisser pour réordonner, annuler une suppression — Spotify NG

## Veille de la nuit du 26 au 27 novembre (avis App Store US et NG, robot)
Plaintes : trop de pubs (YouTube Music NG « 2 longues pubs pour 1 chanson », SoundCloud, Spotify) ; aléatoire et lecture auto mal faits (Audiomack « ne mélange pas les sons », Spotify « choisit les titres à ma place », YouTube Music a retiré le bouton pour couper la lecture automatique) ; Deezer : impossible de bloquer un artiste, impossible de retrouver le titre qui vient de passer.

- [ ] (P2) Bloquer un artiste (il n'apparaît plus nulle part pour cet auditeur) — Deezer
- [ ] (P2) « Titre précédent » et historique de lecture accessibles en un appui depuis le lecteur — Deezer

## Veille du 28 novembre 2026 (avis App Store : Apple Music GB, Amazon Music FR, Tidal US, Deezer BE, SoundCloud FR, Audiomack GH ; flux Boomplay KE vide)
Plaintes : Amazon Music FR : coupures en plein morceau, « faux gratuit » (impossible de passer au titre suivant sans payer), appli trop basique. Apple Music GB : interface jugée plus compliquée à chaque mise à jour, AutoMix imposé à chaque ouverture, titres retirés des playlists sans prévenir (licences par pays), synchronisation entre appareils qui échoue. Tidal US : la lecture s'ARRÊTE sur un titre devenu indisponible au lieu de passer au suivant, musique IA non signalée (« AI slop »), téléchargements qui remplissent la mémoire, fondu enchaîné supprimé, recherche faible. Deezer BE : 80 % des titres inaccessibles sans payer, paroles payantes, pas de dossiers de playlists, CarPlay qui ne reprend pas, pas de Chromecast. Audiomack GH : pubs de paris sportifs répétées, pas de lecture en boucle ni de paroles. SoundCloud FR : appli iOS qui fige au lancement, pubs sans fin.
DOZE fait déjà : passage automatique au suivant si un titre est indisponible, mention « IA », zéro pub, paroles gratuites, boucle.

- [ ] (P2) Prévenir quand un titre d'une playlist disparaît (masqué ou supprimé) au lieu de le retirer en silence, avec « titres similaires » — Apple Music GB
- [x] (P2) Espace de stockage des téléchargements visible (Mo utilisés, tout supprimer en un appui, limite au choix) — Tidal US — place libre affichée en 6.19.10
- [ ] (P3) Dossiers de playlists — Deezer BE
- [ ] (P3) Fondu enchaîné réglable entre titres (0 à 12 s) — Tidal US

## Veille du 29 novembre 2026 (avis App Store : Spotify ZA, YouTube Music FR, Apple Music CI, Amazon Music GB, SoundCloud NG, Deezer SN)
Plaintes : Deezer Sénégal : pas d'offre gratuite en Afrique (« pourquoi on n'a pas le mode free ? »), pub toutes les 2 chansons, prélèvements sans accès. Apple Music CI : « le son est trop faible », téléchargement d'albums impossible. Spotify Afrique du Sud : 6 passages maximum en gratuit, rappels Premium toutes les 1-2 chansons, toujours les mêmes titres (DJ X rejoue le même morceau). YouTube Music FR : l'interface bascule seule en plein écran, plantages CarPlay, playlists où l'on enregistre un mix entier au lieu d'un titre. Amazon Music GB : abonnement impossible à résilier, interface refaite où l'on ne retrouve plus rien. SoundCloud NG : connexion au compte impossible, écoute hors ligne cassée après mise à jour.
DOZE fait déjà : gratuit partout en Afrique, sans compte, passages illimités, zéro pub, Aléatoire DOZE qui varie les artistes, volume mesuré (6.14.0).

- [ ] (P2) Bouton « Plus fort » sûr pour les titres trop calmes (gain jusqu'à +6 dB avec limiteur), visible dans le lecteur — Apple Music CI « son trop faible »
- [ ] (P2) Enregistrement dans une playlist : toujours confirmer « 1 titre » ou « la liste entière » — YouTube Music FR

## Veille du 30 novembre 2026 (avis App Store : Apple Music NG, Audiomack CI, SoundCloud GB, Tidal FR, YouTube Music GB ; flux Boomplay NG vide)
Plaintes : Audiomack CI : pubs toutes les 10 minutes, même hors connexion ; albums téléchargés qui disparaissent du jour au lendemain ; pubs qui consomment les données. SoundCloud GB : publicité plein écran impossible à passer à l'ouverture puis 3 pubs audio, pubs jouées PAR-DESSUS la musique. Apple Music NG : abonnement payé via MTN Play mais appli toujours bloquée sur « essai gratuit » ; pochettes qui deviennent blanches après téléchargement ; pas de paroles. Tidal FR : titres d'une playlist devenus illisibles (changement de maison de disques), trois hausses de prix en deux ans, appli qui se ferme. YouTube Music GB : l'appli mélange un album toute seule, playlists retirées, téléchargement impossible depuis 3 semaines.

- [x] (P2) Pochettes gardées avec les titres téléchargés (copie locale de l'image, affichée hors connexion) — Apple Music NG — déjà en place : la pochette est copiée avec le son au téléchargement et servie par le service worker (vérifié dans le code le 29 déc.)
- [ ] (P2) Respect strict de l'ordre d'un album ou d'une playlist quand l'aléatoire est coupé (et indicateur clair du mode) — YouTube Music GB

## Veille du 1er décembre 2026 (avis App Store : Spotify GB, Apple Music FR, Audiomack NG, Deezer CM, Amazon Music US ; flux Tidal GB vide)
Plaintes : Spotify GB : 6 passages par heure en gratuit, impossible de revenir en arrière dans un titre ou de rejouer un titre écouté plus tôt, file d'attente retirée, pubs même en Premium sur les podcasts. Audiomack NG : « 30 minutes de pubs » pour télécharger, l'aléatoire ne mélange pas. Deezer Cameroun : abonnement obligatoire dès la création du compte. Apple Music FR : l'appli lance la musique toute seule au branchement Bluetooth, sollicitations d'abonnement incessantes, synchronisation de la collection cassée. Amazon Music US : mode hors ligne supprimé, l'appli fige et s'arrête même avec un bon réseau, pas de réglage de vitesse.
DOZE fait déjà : passages illimités, retour en arrière et historique, file d'attente, zéro pub, hors ligne vérifié (6.16.0), vitesse de lecture.

- [x] (P2) « Rejouer un titre écouté plus tôt » : historique de la session accessible depuis le lecteur (onglet « Déjà écoutés ») — Spotify GB — fait en 6.19.16
- [ ] (P3) Option « Ne jamais démarrer la musique toute seule » (au branchement Bluetooth ou à l'ouverture) — Apple Music FR

## Veille du 2 décembre 2026 (avis App Store : Spotify FR, YouTube Music US, Audiomack US ; Boomplay TZ vide)
Plaintes : YouTube Music US (34 avis négatifs/50) : impossible de choisir combien de titres jouer, on force un « mix infini » ; dernière mise à jour déroutante (pochettes rognées) ; 2 pubs après 1 titre ; lecture hors appli payante. Spotify FR : un fil vidéo « façon TikTok » imposé dans l'appli musicale, pubs trop nombreuses (2 min de pub pour 2 min de musique), titres téléchargés qui sautent en voiture. Audiomack US : moitié de la bibliothèque injouable sans premium, hors ligne bloqué.
DOZE fait déjà : pas de mix imposé, zéro pub, pas de fil vidéo parasite, hors ligne vérifié.

- [ ] (P2) Garder DOZE strictement musical : jamais de fil vidéo type réseau social imposé (rester fidèle à la promesse) — Spotify FR
- [ ] (P3) Choix clair du nombre de titres / « juste cette liste, puis stop » bien visible (déjà via Lecture automatique, à renforcer) — YouTube Music US


## Veille du 6 décembre 2026 (avis App Store : Deezer SN, Deezer BE, Audiomack GH ; flux Spotify CI et Boomplay KE vides)
Plaintes : Deezer SN : « pas de mode gratuit en Afrique » (ressenti comme une exclusion), pubs toutes les 2 chansons, téléchargements perdus à la fin de l'abonnement, erreur 401 à la connexion Google. Audiomack GH : 90 % de pubs (dont paris sportifs), pubs répétées pendant les téléchargements, pas de paroles, pas de répétition. Deezer BE : 80 % des titres réservés aux payants, paroles payantes, pas de dossiers pour ranger les playlists, CarPlay qui ne reprend pas, pas de Chromecast.
DOZE fait déjà : gratuit en Afrique sans compte, zéro pub, téléchargements qui restent (vérifiés), paroles gratuites, répétition liste/titre.

- [ ] (P2) Dossiers pour ranger ses playlists (ex. « Soirée », « Sport ») — Deezer BE
- [x] (P3) Diffusion vers une enceinte/TV (bouton Cast/AirPlay quand le navigateur le permet, Remote Playback API) — Deezer BE — déjà présent (bouton « Sortie audio » : AirPlay et Remote Playback)


## Veille du 12 décembre 2026 (avis App Store : Spotify ZA, Audiomack KE, Deezer CA, SoundCloud FR ; YouTube Music CM vide)
Plaintes : Spotify ZA : pubs toutes les 2 chansons, appli qui plante depuis la mise à jour iOS, formule duo supprimée. Audiomack KE : « un puits de pubs ». Deezer CA : titres téléchargés qui ne sont plus disponibles hors ligne, chansons retirées sans explication, fonctions IA imposées (Flow), interface qui ne répond plus. SoundCloud FR : pubs toutes les 2 musiques, nouvelle version refusée sur les anciens iPhone (iOS 16), mise à jour en boucle.
DOZE fait déjà : zéro pub, appli web qui marche sur les anciens iPhone (pas d'installation imposée), téléchargements vérifiés et récupérés (6.16.0).

- [x] (P1) Protéger les téléchargements irremplaçables : confirmation avant d'effacer un titre Suno pas encore mis à l'abri — Deezer CA — fait en 6.19.2
- [ ] (P3) Page « Compatibilité » : DOZE fonctionne sur les anciens iPhone et Android (rappel dans la promo) — SoundCloud FR


## Veille du 13 décembre 2026 (avis App Store : Spotify KE, Audiomack ZA, Deezer FR, YouTube Music NG)
Plaintes : Spotify KE : paiement Premium impossible, pubs répétées. Audiomack ZA : titres verrouillés, téléchargements bloqués. Deezer FR : minuteur et aléatoire retirés dans la nouvelle version, lecture qui saute après une pause, appli peu fluide. YouTube Music NG : partage d'un titre trop compliqué (captures d'écran), la musique se met en pause en ouvrant le centre de notifications, impossible de couper la lecture automatique, paroles retirées.
DOZE fait déjà : minuteur de sommeil, aléatoire partout, partage en un appui avec page de partage (6.13.0), lecture automatique réglable, paroles, aucun paiement.

- [x] (P1) Rappel à l'admin pour mettre à l'abri les copies irremplaçables (pastille + message une fois par jour) — fait en 6.19.3
- [x] (P3) Vérifier que DOZE ne se met pas en pause à l'ouverture du centre de notifications iOS (événement « visibilitychange » / « pagehide ») — YouTube Music NG


## Veille du 14 décembre 2026 (avis App Store : Amazon Music GB, Spotify GH, Deezer CI, Tidal NG)
Plaintes : Deezer CI : prix multiplié par trois sans prévenir, mode gratuit désactivé en Côte d'Ivoire, mode Flow qui repart de zéro à chaque retour dans l'appli. Amazon Music GB : hors ligne mal rangé (titres séparés des albums), payer en plus pour ne plus avoir de pubs malgré l'abonnement. Spotify GH : pubs répétées, impossible d'écouter exactement ce qu'on veut. Tidal NG : erreurs réseau, presque inutilisable sur iPhone, réinitialisation du mot de passe impossible.
DOZE fait déjà : gratuit en Côte d'Ivoire sans compte, zéro pub, on écoute exactement le titre choisi, hors ligne vérifié.

- [x] (P2) Voix DOZE au bon niveau : annonces ramenées à −17 LUFS (3 dB sous la musique nivelée), jingle désaturé (crête vraie −1,3 dBTP au lieu de +0,9) — fait en 6.19.4
- [x] (P3) Reprendre la Radio / le mix là où on l'a laissé après être sorti de l'appli (plainte « Flow repart de zéro ») — Deezer CI — fait en 6.19.5


## Veille du 15 décembre 2026 (avis App Store : Spotify CM, Audiomack SN ; Deezer MA vide)
Plaintes : Spotify CM : file d'attente pénible sur mobile, pubs trop nombreuses, limites d'écoute même en gratuit. Audiomack SN : 8 à 10 pubs pour télécharger un fichier, pubs forcées même hors connexion, « l'appli n'est plus comme avant ».
DOZE fait déjà : zéro pub (même hors connexion), téléchargement en un appui, écoutes illimitées.

- [x] (P2) Reprendre l'écoute à l'ouverture : file d'attente retrouvée, prête à jouer, sans démarrer toute seule — Deezer CI (« le mix repart de zéro ») — fait en 6.19.5
- [x] (P3) Choix du niveau de « Volume nivelé » comme Spotify : Calme (−19), Normal (−14), Fort (−11 LUFS) — SON.md 15 déc. — fait en 6.19.14

### Veille du 16 décembre 2026 (avis App Store récents)
Applis et pays : Boomplay (Ghana), Spotify (Côte d'Ivoire).
Plaintes : Boomplay GH : pubs plein écran à chaque téléchargement (« le serpent », pubs qui ne se ferment pas, écran blanc), titres introuvables. Spotify CI : « trop de pubs », impossible de payer Premium depuis l'appli, demande d'écoute sans connexion en gratuit.
DOZE fait déjà : zéro pub, gratuit, hors ligne pour les titres hébergés par DOZE. Limite honnête : les titres encore chez Suno ne se téléchargent pas tant qu'ils ne sont pas mis à l'abri.

- [x] (P2) Message clair quand un téléchargement échoue parce que le titre est encore chez Suno (au lieu de « vérifie ta connexion ») — avis Boomplay GH (écran blanc sans explication) — fait en 6.19.6
- [ ] (P3) « Mode album » de Volume nivelé : quand on écoute un artiste dans l'ordre, garder les écarts de volume voulus entre ses titres (gain d'album ReplayGain 2.0) — SON.md 16 déc.

### Veille du 17 décembre 2026 (avis App Store récents)
Applis et pays : Boomplay (Kenya), Apple Music (Nigeria).
Plaintes et compliments : Boomplay KE : « à chaque action une pub », longues pubs avant chaque téléchargement, points de fidélité disparus, musique gratuite réduite pour pousser l'abonnement. Apple Music NG : très bien noté, apprécié pour « la qualité audio et les transitions entre titres ».
DOZE fait déjà : zéro pub, enchaînements en fondu et signature sonore sur les titres lus par DOZE. À renforcer : donner aux artistes un moyen simple de faire venir leur public.

- [x] (P2) Bouton « Partager » sur la page d'un artiste, avec lien direct vers cette page (?a=nom) : l'artiste envoie lui-même sa page DOZE sur WhatsApp, Facebook, QR code — croissance légitime, sans spam — fait en 6.19.7

### Veille du 20 décembre 2026 (avis App Store récents)
Applis et pays : Apple Music (Kenya). YouTube Music (Sénégal) : aucun avis récent dans le flux.
Plaintes : Apple Music KE : recommandations qui n'écoutent pas les retours des auditeurs ; « laissez-nous garder nos playlists quand l'abonnement expire ».
DOZE fait déjà : pas d'abonnement, les playlists restent (corbeille 30 jours en plus). À renforcer : se faire trouver sur Google.

- [x] (P2) Pages d'artistes dans le plan du site (sitemap.xml, lien ?a=nom) pour que Google les trouve — fait le 20 déc. (outil partage.py)

### Veille du 21 décembre 2026 (avis App Store récents)
Applis et pays : Spotify (Nigeria), Boomplay (Cameroun).
Plaintes : Spotify NG : demande d'un affichage clair (thème blanc). Boomplay CM : pubs de 120 s qui coupent la playlist, recherche qui ne trouve plus les versions originales, « avant c'était mon appli favorite ».
DOZE fait déjà : zéro pub, recherche dans tout le catalogue. Idée retenue : thème clair.

- [x] (P2) Page de partage par artiste (a/<nom>.html) : le lien envoyé sur WhatsApp ou Facebook montre la photo de l'artiste et son nombre de titres — fait en 6.19.8
- [ ] (P3) Thème clair (fond blanc) au choix dans les réglages — Spotify NG

## Veille du 22 décembre 2026 (avis App Store : Audiomack NG, Spotify SN, SoundCloud CI ; Boomplay GH vide)
Plaintes : Audiomack NG : pubs trop longues, téléchargements qui échouent, « l'appli met une éternité à s'ouvrir ». Spotify SN : « trop de publicité », les comptes gratuits veulent pouvoir télécharger leurs sons. SoundCloud CI (très bien noté) : « tout est là gratuitement », sons introuvables ailleurs.
DOZE fait déjà : zéro pub, téléchargement gratuit pour écouter hors ligne, ouverture instantanée depuis la copie du téléphone (6.16.3). Idée retenue : rendre la remise à l'abri des sons Suno la plus simple possible (un seul fichier .zip).

- [x] (P1) Import du .zip « Download All » de Suno dans « Remplacer les sons » : plus besoin de décompresser — fait en 6.19.9
- [ ] (P3) Sans-coupure MP3 : lire le délai et le remplissage de l'encodeur (en-tête LAME « Info ») pour enchaîner les titres d'un album sans blanc — SON.md 22 déc.

## Veille du 23 décembre 2026 (avis App Store : Audiomack CI, YouTube Music SN, Deezer NG ; Boomplay NG vide)
Plaintes : Audiomack CI : « trop de pub, qui consomme mes données », impossible de payer l'abonnement avec une carte prépayée. YouTube Music SN : « pourquoi nous obliger au premium » pour continuer la lecture, envie d'enchaînements entre les titres, et de chercher un titre à l'intérieur de la playlist en cours. Deezer NG : « beaucoup trop cher », prix non adaptés au pays, appli qui se ferme souvent.
DOZE fait déjà : gratuit sans abonnement ni carte, zéro pub (donc zéro donnée gaspillée), lecture continue écran verrouillé. Idée retenue : chercher dans une playlist ; espace de stockage visible (fait ce jour).

- [x] (P2) Espace de stockage des téléchargements visible : place encore libre pour DOZE et alerte sous 200 Mo — fait en 6.19.10
- [x] (P2) Recherche à l'intérieur d'une playlist ou d'une page d'artiste — YouTube Music SN — fait en 6.19.11

## Veille du 24 décembre 2026 (avis App Store : Tidal ZA, Apple Music CI, SoundCloud NG ; Boomplay UG vide)
Plaintes et compliments : Tidal ZA : « on ne peut pas chercher dans les playlists », trop de demandes de note qui reviennent, appli payée mais seulement des extraits. Apple Music CI (très bien noté) : « faites une réduction sur les abonnements », mixage apprécié. SoundCloud NG : messages entre utilisateurs trop limités, sinon « le meilleur pour trouver des artistes underground ».
DOZE fait déjà : gratuit, aucune demande de note qui s'impose, titres complets. Idée retenue : chercher dans une playlist (fait ce jour).

- [x] (P2) Recherche à l'intérieur d'une playlist ou d'une page d'artiste (titre, artiste ou genre, sans accents ; Échap pour effacer) — YouTube Music SN, Tidal ZA — fait en 6.19.11
- [x] (P3) Chercher une playlist par son nom dans « Ajouter à une playlist » quand on en a beaucoup — Tidal ZA — fait en 6.19.12

## Veille du 25 décembre 2026 (avis App Store : YouTube Music KE, Deezer CM, Spotify MA, SoundCloud GH)
Plaintes : YouTube Music KE : impossible de changer l'image d'une playlist (carré gris), pas de lecture en arrière-plan en gratuit, demande d'un égaliseur et du son sans perte. Deezer CM : « censée être gratuite » mais abonnement exigé dès la création du compte, beaucoup de titres connus introuvables. Spotify MA : « trop limité sans premium », trop de pubs. SoundCloud GH : réseau signalé absent alors que la connexion marche ; « pas gratuit pour les jeunes artistes ».
DOZE fait déjà : écoute libre sans compte ni abonnement, égaliseur, lecture écran verrouillé, publication gratuite pour les artistes. Idée retenue : chercher une playlist dans « Ajouter à une playlist » (fait ce jour).

- [x] (P3) Chercher une playlist par son nom dans « Ajouter à une playlist » (dès 6 playlists, liste qui défile, Entrée ajoute quand il n'en reste qu'une) — Tidal ZA — fait en 6.19.12
- [x] (P3) Image de playlist au choix (photo du téléphone) — YouTube Music KE — fait en 6.19.13

## Veille du 26 décembre 2026 (avis App Store : Apple Music SN, Spotify BJ, Audiomack TZ, SoundCloud ZA ; Deezer MA et Tidal KE vides)
Plaintes et compliments : Apple Music SN : « le prix est un peu trop élevé », demande de pouvoir écouter sans connexion. Spotify BJ (très bien noté) : artistes locaux appréciés. Audiomack TZ : « trop de pubs inutiles », « réduisez les pubs, vous avez l'air bon marché ». SoundCloud ZA : apprécié parce qu'il y a « peu de pubs » et qu'on y trouve des pépites oubliées.
DOZE fait déjà : gratuit, zéro pub, écoute hors connexion des titres téléchargés. Idée retenue : personnaliser ses playlists (image au choix, demandée chez YouTube Music KE) — fait ce jour.

- [x] (P3) Image de playlist au choix (photo du téléphone, recadrée en carré 256 px, gardée sur ce téléphone ; « Retirer l'image » pour revenir au dégradé) — YouTube Music KE — fait en 6.19.13
- [ ] (P3) Garder l'image de playlist aussi sur les autres appareils (stockage Supabase, seulement pour le propriétaire)

## Veille du 27 décembre 2026 (avis App Store : Spotify CI, Deezer SN, Audiomack GH ; YouTube Music CM vide) — passage fait à 17 h, la session était arrêtée à 1 h 37

- Spotify CI : avis courts et positifs ; un abonné « famille » ajouté ne peut pas écouter normalement (formules compliquées). DOZE n'a pas d'abonnement : rien à gérer.
- Deezer SN : « pas de mode gratuit en Afrique », « les téléchargements disparaissent quand l'abonnement s'arrête ». DOZE est gratuit partout, et les sons téléchargés restent sur le téléphone.
- Audiomack GH : « trop de pubs, surtout quand on télécharge un son ». DOZE n'a aucune publicité, même pour télécharger (bon argument de promotion).
- [ ] (P3) Rappeler sur la page d'accueil et dans les cartes de partage « gratuit, sans pub, même hors ligne » — Audiomack GH, Deezer SN
- [x] (P3) Niveau du « Volume nivelé » au choix : Calme (−19), Normal (−14), Fort (−11 LUFS), comme Spotify — SON.md 15 déc. et 27 déc. — fait en 6.19.14

## Veille du 28 décembre 2026 (avis App Store : Apple Music NG, SoundCloud CM ; Amazon Music KE et Boomplay NG vides, Tidal CI invalide)

- Apple Music NG : « mes favoris et mes téléchargements ne jouent plus, pas disponible dans ma région » ; « les sons ne se téléchargent pas alors que j'ai de la place » ; abonnement payé via l'opérateur mais toujours « essai gratuit ». DOZE n'a ni abonnement ni restriction de pays ; les téléchargements restent sur le téléphone.
- [x] (P3) Retrouver vite un son dans ses coups de cœur ou ses téléchargements quand la liste devient longue — Apple Music NG (favoris + téléchargements) — fait en 6.19.15
- [x] (P3) Vérifier que DOZE ne se met pas en pause à l'ouverture du centre de notifications iOS — vérifié le 28 déc. : aucun code ne met en pause sur « visibilitychange » ou « pagehide » (on y reprend seulement le moteur audio et la liste)

## Veille du 29 décembre 2026 (avis App Store : Spotify SN, Audiomack CM, SoundCloud KE, Deezer CI)

- Spotify SN : « trop de pub », « laissez les comptes gratuits télécharger les sons qu'on aime ». DOZE : téléchargement gratuit, sans pub.
- Audiomack CM : « trop de sons bloqués et indisponibles, trop de pubs » ; prix d'abonnement différent de celui annoncé.
- SoundCloud KE : « la répétition ne marche pas hors ligne ».
- Deezer CI : prix multiplié sans prévenir, mode gratuit coupé dans la région ; « pour télécharger un morceau il faut télécharger l'album ». DOZE télécharge titre par titre ou une liste entière, au choix.
- [ ] (P3) Vérifier « Répéter » (un titre / la liste) en mode hors connexion, avec les titres téléchargés — SoundCloud KE
- [x] (P2) « Rejouer un titre écouté plus tôt » : section « Déjà écoutés » dans la file d'attente (5 derniers titres, touchables) — Spotify GB — fait en 6.19.16

## Son (voir SON.md)
- [x] (P3) « Écoute saine » : rappel doux du temps d'écoute fort au casque (inspiré de la norme OMS-UIT H.870 ; DOZE ne connaît pas le volume réel du téléphone, donc simple rappel, pas de dosimètre) — SON.md 6 déc. — fait en 6.18.3 (« Rappel pour les oreilles », Réglages audio)
- [ ] (P3) Compensation physiologique à faible volume (courbes d'égale sonie ISO 226:2023) : renfort doux des graves et des aigus quand le volume est bas, réglable — SON.md 1er déc.
- [x] (P2) Normalisation de sonie à −14 LUFS intégrés (référence des plateformes) mesurée par titre, au lieu d'un nivellement dynamique — fait en 6.14.0 (« Volume nivelé » mesuré par titre)
- [ ] (P2) Mode « écouteurs » : légère cible de courbe type Harman pour casques et écouteurs, réglable (préférences très variables : +2 à +9 dB de graves selon les auditeurs, donc proposer 2 ou 3 niveaux — SON.md 12 déc.)
- [x] (P3) Crossfeed optionnel au casque (réduit la fatigue des mixages très stéréo) — fait en 6.4.0 (« Confort casque », préréglages bs2b)
