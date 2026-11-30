# Journal du robot DOZE

| Date | Veille | Changement publié | Version |
|---|---|---|---|
| 2026-11-26 | Avis App Store FR/CI de 6 concurrents (voir IDEES.md) | Création de la veille | 5.9.0 |
| 2026-11-26 | — | Nouvelle section Orbite (son 3D sculptable) | 6.0.0 |
| 2026-11-26 | Retour de Charles : effet 3D pas assez net | Orbite 2 : voyage automatique autour de la tête, moteur binaural renforcé, salle virtuelle, scène 3D | 6.1.0 |
| 2026-11-26 | Retour de Charles : toujours pas de 3D sur AirPods | Mesure sur un vrai titre Suno : écart G/D de seulement ±4 dB (basses centrées, ambiances opposées). Tout le mixage voyage désormais en bloc : ±18 dB. Test gauche/droite, vu-mètres des oreilles, réglages AirPods | 6.2.0 |
| 2026-11-26 | Retour de Charles : plus de bouton pour relancer la rotation après avoir touché une sphère | La rotation continue pendant et après le déplacement d une sphère ; bouton « Faire tourner / Figer » toujours visible | 6.3.0 |
| 2026-11-27 | Retour de Charles : nouveaux sons Suno invisibles | Catalogue rafraîchi automatiquement au retour sur l appli et toutes les 5 min, avec annonce des nouveaux sons | 6.3.1 |
| 2026-11-27 | Avis App Store NG (YouTube Music, Spotify), Boomplay (analyses d'avis, Trustpilot) ; son : crossfeed bs2b / Bauer / Linkwitz | Confort casque (crossfeed) dans l'égaliseur | 6.4.0 |
| 2026-11-27 | Travail du robot de la nuit (perdu faute d'accès GitHub) refait par la session principale | Aléatoire DOZE (artistes alternés, sons récents en fin), bouton « Hasard pur » | 6.5.0 |
| 2026-11-27 | Contrôle de la 6.5.0 publiée par la session principale | Correction : erreur JavaScript à l'ouverture d'un lien admin ou d'un lien de connexion par e-mail (window.history) ; texte du bandeau Aléatoire DOZE qui se coupait en morceaux | 6.5.1 |
| 2026-11-27 | Problème : contrôles de l'écran verrouillé iPhone (ghost-radio, Miziki, daily.dev, bogue WebKit 261858) | Commandes suivant/précédent réenregistrées à chaque lecture, fin de titre sans fermeture de la session audio sur iPhone, logo PNG sur l'écran verrouillé | 6.5.2 |
| 2026-11-27 | Demande de Charles : arrêter Orbite, et effet 3D automatique seulement sur certains passages | Bouton « Arrêter Orbite » ; Moments 3D automatiques (intro, pont ou envolée, outro) mesurés à ±16-19 dB contre ±2 dB hors moments | 6.6.0 |
| 2026-11-27 | Retour de Charles : lecture lente au démarrage, pas de reprise après pause écran verrouillé | Démarrage rapide (fin des MP4 Suno préparée d avance, connexion anticipée au CDN) : 1,2 s → 0,8 s mesuré à 400 ms de latence ; reprise fiable (réveil du moteur audio, rechargement automatique si le son ne repart pas) | 6.7.0 |
| 2026-11-27 | Retour de Charles : son muet sur iPhone (mode silencieux) ; un autre utilisateur sans la version 3D | Session audio « playback » pour garder le son en mode silencieux ; mise à jour automatique de l appli | 6.7.1 |
| 2026-11-27 | Demande de Charles : 3D écran verrouillé « par tous les moyens » | 3D pré-calculée sur iPhone (rendu hors ligne lu par le lecteur normal) | 6.8.0 |
| 2026-11-27 | Retour de Charles : écran verrouillé, ça ne passe pas | Plus aucune bascule pendant le verrouillage (risquait de couper la musique) ; bascule dès que la 3D est prête écran allumé + message « 3D prête : tu peux verrouiller » ; plus de 3D en direct automatique sur iPhone ; priorité à la 3D pré-calculée sur l égaliseur ; état affiché dans Orbite | 6.8.1 |
| 2026-11-27 | Retour de Charles : l audio met du temps à jouer | La 3D pré-calculée téléchargeait le titre en entier dès le démarrage, en concurrence avec la lecture. Désormais : un seul téléchargement partagé, lancé après 4 s de lecture ; titre suivant préparé seulement quand le titre en cours est entièrement chargé | 6.8.2 |
| 2026-11-27 | Retour de Charles : la musique s arrête quand la 3D s affiche | Plus aucune bascule en cours de titre : la 3D pré-calculée sert au titre suivant, qui démarre directement en 3D | 6.8.3 |
| 2026-11-27 | Demande de Charles : signature vocale « DOZE BY CLB » en mode Radio | Proposition 1 (voix cinéma + scratch + écho ping-pong) choisie et intégrée : une fois par titre sur le moment chaud, musique baissée ; gravée dans la 3D pré-calculée sur iPhone | 6.9.0 |
| 2026-11-27 | Retour de Charles : DOZE a du mal à s ouvrir | Non reproduit en simulation (ouverture < 0,5 s, base OK). Cause probable sur iPhone : mémoire de la 3D pré-calculée. Calcul allégé (32 kHz, seuls les passages modifiés recalculés : mémoire ~÷3), un seul calcul à la fois, sécurité anti-plantage (pause de 3 jours si la page a été fermée pendant un calcul) | 6.9.1 |
| 2026-11-27 | Retour de Charles : la radio n enchaîne pas ; signature voulue aux transitions | Cause : sur iPhone, la signature jouée par-dessus la musique (6.9.0) mettait le lecteur principal en pause (un seul lecteur à la fois). Signature déplacée aux transitions : entre les titres sur iPhone, sur le début du titre suivant ailleurs, gravée au début des titres pré-calculés | 6.10.0 |
| 2026-11-27 | Demande de Charles : signature aussi pendant les envolées / moments chauds, et en fondu enchaîné | Radio : titre suivant pré-calculé avec fondu enchaîné de 6 s depuis le titre en cours, signature sur le fondu et sur le moment chaud ; pré-calcul activé en Radio sur tous les appareils | 6.11.0 |
| 2026-11-27 | Demande de Charles : paroles qui correspondent à la musique | 54 titres transcrits mot à mot (ElevenLabs Scribe via Creative Claw, ~180 crédits) et alignés sur les paroles (médiane 96 % des mots retrouvés) ; karaoké mot par mot | 6.12.0 |
| 2026-11-27 | Retour de Charles : plus de son après une pause (radio, iPhone) | Plus de moteur audio créé en arrière-plan ni de session imposée sur iPhone ; bouton « Réparer le son » | 6.12.1 |

## 2026-11-27 — v6.12.2 : signature radio audible sur iPhone
- Problème : « en mode radio, la signature ne passe pas ». Cause : sur iPhone, un 2ᵉ lecteur audio est refusé ou coupe la musique, et la signature n'était jouée qu'aux enchaînements automatiques.
- Correctif : la signature « DOZE BY CLB » est jouée sur le lecteur principal entre deux titres (auto, « suivant » manuel, écran verrouillé), puis le titre suivant démarre. Si le titre suivant est déjà pré-mixé avec la signature (fondu enchaîné), on ne la double pas.
- Test : enchaînements iPhone simulés OK, 0 erreur.

## 2026-11-27 — v6.12.3 : signature scratch DJ « do-do-DO-DOZE »
- Demande : le bruit de scratch posé au début n'était pas chic ; voulu : la voix elle-même hachée et scratchée comme un DJ.
- Fait : simulation de vinyle sur la voix (mouvements de main aller/retour, crossfader coupé net) : « do » · « do » · « DO » (baby-scratch) en doubles-croches ≈120 BPM, puis « DOZE BY CLB » en entier, écho gauche/droite calé sur le rythme, petit rewind final discret. Plus aucun bruit de scratch séparé.
- Fichier : voice/signature-doze-scratch.mp3 (6,1 s), renommé pour forcer le rechargement. Outils : tools/ non modifié ; script de fabrication dans le journal de session.

## 2026-11-27 — v6.12.4 : signature en fondu au début des titres (iPhone)
- Demande : la signature doit passer en fondu sur le début des sons, pas seule avant le titre.
- Cause : sur iPhone, le fondu n'existe que si le titre suivant est pré-mixé à temps ; sinon DOZE jouait la signature seule. Cas ratés : un calcul déjà en cours bloquait celui du titre suivant (sans nouvel essai), « suivant » touché trop tôt, dernier titre de la file radio jamais préparé, version préparée avec un autre titre précédent.
- Correctifs : nouvel essai automatique (calcul occupé ou en échec) ; file radio prolongée à l'avance ; re-préparation si le titre précédent a changé ; filet 25 s avant la fin ; « suivant » manuel : le titre en cours continue jusqu'à 4 s le temps de préparer le titre suivant avec la signature sur son intro ; remontée de la musique adoucie (2 s) sous l'écho de la signature.
- Tests iPhone simulé (pré-mixage actif) : 3 enchaînements, « suivant » manuel, double « suivant » → signature toujours en fondu, jamais seule, 0 erreur. Non-régression ordinateur OK.
| 2026-11-28 | Avis App Store GB/FR/US/BE/GH (Apple Music, Amazon Music, Tidal, Deezer, SoundCloud, Audiomack) ; son : modèle de préférence Harman pour écouteurs ; promotion : pages de partage + sitemap | Lecture automatique visible dans « À suivre » ; pages de partage par titre (carte avec pochette), sitemap de 55 adresses, 404 qui ouvre les titres récents | 6.13.0 |
| 2026-11-29 | Avis App Store ZA/FR/CI/GB/NG/SN (Spotify, YouTube Music, Apple Music, Amazon Music, SoundCloud, Deezer) ; son : ITU-R BS.1770 / EBU R 128 ; problème : suivi WebKit 261858 ; promotion : pages de partage et sitemap régénérés, 3 textes | Volume nivelé mesuré par titre (−14 LUFS, gain fixe, crête sous −1 dBFS) | 6.14.0 |
| 2026-11-30 | Avis App Store NG/CI/GB/FR (Apple Music, Audiomack, SoundCloud, Tidal, YouTube Music) ; son : fondu à puissance constante (Smus, Reiss) ; problème : anciennes versions (service worker) ; promotion : pages de partage régénérées, 3 textes | Corbeille : playlists et coups de cœur récupérables 30 jours | 6.15.0 |
