# Recherche sur le son DOZE

Ce que le robot a lu (source, date) et ce qui en a été tiré. Ne retenir que des sources sérieuses : ingénieurs reconnus (mastering, acoustique), documentations officielles (Web Audio API, AES, ITU-R BS.1770, EBU R128), cours en ligne d'universités ou d'écoles reconnues, publications de recherche (Harman, Sean Olive…).

## Déjà dans l'égaliseur DOZE (5.9.0)
Égaliseur 10 bandes paramétrique, basses profondes, clarté, espace 3D, volume nivelé, limiteur anti-saturation, comparaison A/B, réglage automatique par genre (tempo, poids des basses, attaques, dynamique) et correction tonale par morceau (±3 dB max).

## Journal de recherche

### 27 novembre 2026 — Crossfeed au casque (Bauer 1961, Linkwitz 1971, projet bs2b de Boris Mikhaylov)
Source : https://bs2b.sourceforge.net/ (références : B. Bauer, « Stereophonic Earphones and Binaural Loudspeakers », JAES 1961 ; S. Linkwitz, « Improved Headphone Listening », Audio, déc. 1971 ; circuits de Chu Moy et Jan Meier).
Idée : au casque, il manque le son de chaque enceinte qui arrive aussi à l'oreille opposée, un peu plus tard et assourdi par la tête. Le mixage paraît « dans le crâne » et fatigue (« superstéréo »). Le crossfeed ajoute à chaque oreille le canal opposé passé dans un passe-bas du 1er ordre, et atténue un peu le direct dans les graves (étagère qui le rend dans les aigus). Le retard vient du filtre lui-même (pas de FFT : risque d'effet de peigne).
Préréglages bs2b : défaut 700 Hz / 4,5 dB (≈ enceintes à 30°, 3 m) ; Chu Moy 700 Hz / 6 dB ; Jan Meier 650 Hz / 9,5 dB (le plus discret). Gains : croisé −6,75 / direct −2,25 dB ; −8 / −2 ; −10,917 / −1,417.
Appliqué dans DOZE 6.4.0 : « Confort casque » (Aucun, Léger, Naturel, Fort) avec IIRFilterNode du 1er ordre à 700 Hz et étagère aiguë sur le direct ; coupé automatiquement pendant Orbite (qui veut au contraire séparer les oreilles).

### 27 novembre 2026 (nuit) — Normalisation du volume : Spotify pour les artistes et EBU R 128 s2
Sources : https://artists.spotify.com/help/article/loudness-normalization ; EBU R 128 s2 (diffusion en flux).
Idée : un titre trop fort est baissé, un titre trop calme n'est remonté que tant qu'il ne sature pas (pas de limiteur ajouté). « Mode album » : un seul gain pour toute une playlist, pour garder les nuances voulues par l'artiste entre ses titres. À appliquer à l'idée « normalisation à −14 LUFS » de IDEES.md.

### 28 novembre 2026 — Harman : modèle de préférence pour écouteurs intra-auriculaires (Olive, Welti, Khonsaripour)
Sources : Audio Engineering Society, « A Statistical Model that Predicts Listeners' Preference Ratings of In-Ear Headphones », parties 1 (JAES 2017 : 71 auditeurs, 30 modèles d'écouteurs) et 2 (143e convention AES, https://www.aes.org/events/143/papers/?ID=5547). Comparaison de 2024 citée par SoundGuys (https://soundguys.com/harman-target-soundguys-preference-curve-validated-125420).
Ce qu'on y lit : la note de préférence est prédite (r = 0,91) par l'écart entre la réponse de l'écouteur et la cible Harman intra-auriculaire : taille de l'écart, écart-type et pente. Plus un écouteur s'écarte de la cible, moins il plaît ; la cible Harman IE 2019 reste parmi les meilleures références en 2024.
Idée DOZE (P2 « Mode écouteurs » déjà notée) : proposer quelques profils de correction vers la cible, par famille d'écouteurs courants (AirPods, AirPods Pro, écouteurs filaires bon marché), sous forme de préréglages de l'égaliseur 10 bandes. Il faut des mesures publiées pour chaque modèle (ne rien inventer) : à chercher dans un prochain passage (mesures publiques sur des bancs reconnus).

### 29 novembre 2026 — ITU-R BS.1770 (mesure de la sonie) et EBU R 128
Sources : Recommandation ITU-R BS.1770, « Algorithms to measure audio programme loudness and true-peak audio level » (https://www.itu.int/rec/R-REC-BS.1770) ; EBU R 128 et EBU Tech 3341 (https://tech.ebu.ch/publications/r128). Coefficients du filtre K recalculés pour toute fréquence d'échantillonnage selon la méthode de la bibliothèque libre libebur128.
Ce qu'on y lit : pondération K (étagère haute d'environ +4 dB au-dessus de ~1,7 kHz, qui imite la tête, puis passe-haut ~38 Hz), puissance moyenne par blocs de 400 ms qui se chevauchent à 75 %, porte absolue à −70 LUFS, puis porte relative à −10 LU sous la moyenne : le silence et les passages très calmes ne faussent pas la mesure. Signal de contrôle : un 1 kHz à −23 dBFS sur les deux canaux doit donner −23 LUFS.
Appliqué en 6.14.0 : « Volume nivelé » mesure chaque titre (décodage mono 16 kHz déjà fait pour l'IA, +3,01 dB pour retrouver la sonie stéréo d'un mixage centré) et applique un seul gain fixe vers −14 LUFS. On baisse au plus de 12 dB, on remonte au plus de 6 dB et seulement tant que la crête reste sous −1 dBFS (règle Spotify), plus le limiteur existant. Vérifié : 1 kHz à −23 dBFS → −23,0 LUFS ; 1 kHz à −10 dBFS → −10,0 LUFS. Limite : la crête est mesurée sur le décodage 16 kHz (pas la crête vraie suréchantillonnée), d'où le limiteur gardé en sécurité.

### 30 novembre 2026 — Fondu enchaîné à puissance constante (Web Audio)
Sources : Boris Smus, « Web Audio API » (O'Reilly), chapitre 3 « Volume and Loudness » (https://www.oreilly.com/library/view/web-audio-api/9781449332679/ch03.html) ; cours de Joshua Reiss (Queen Mary University of London), « Working with the Web Audio API », chapitre « Parameter automation » (https://joshreiss.github.io/Working-with-the-Web-Audio-API/05%20Parameter%20automation/) ; MDN AudioParam.setValueCurveAtTime.
Ce qu'on y lit : un fondu linéaire (gain 1→0 face à 0→1) creuse le volume au milieu de la transition (−3 dB sur des musiques différentes). La courbe à puissance constante, cos(x·π/2) pour le titre qui part et sin(x·π/2) pour celui qui arrive, garde une puissance totale stable.
Vérifié dans DOZE : le fondu enchaîné de la Radio (pré-mixage, 6 s) utilise déjà exactement ces courbes sin/cos, de même que le dosage Orbite. Nuance à retenir : sur deux passages très semblables (même boucle, même tonalité), la puissance constante gonfle le milieu de +3 dB, et un fondu à gain constant serait plus juste. Piste : choisir la courbe selon la ressemblance des deux fins (corrélation des 6 s), et proposer une durée de fondu réglable (idée P3 « Tidal »).

### 1er décembre 2026 — Courbes d'égale sonie ISO 226:2023
Sources : ISO 226:2023 « Acoustique — Lignes isosoniques normales » (https://www.iso.org/standard/83117.html) ; Suzuki et al., revue de la révision, Acoustical Science and Technology 45(1), 2024 (https://doi.org/10.1250/ast.e23.66).
Ce qu'on y lit : 3e édition (mars 2023), quasi identique à celle de 2003 (écarts de 0,6 dB au plus). Elle décrit, pour des sons purs, le niveau qu'il faut à chaque fréquence pour paraître aussi fort qu'un 1 kHz : l'oreille perd beaucoup plus vite les graves (et un peu les aigus extrêmes) quand le niveau baisse. Limite rappelée par la norme : elle vaut pour des sons purs ; pour la musique, il faut des modèles de sonie validés.
Idée DOZE (P3) : « compensation physiologique » optionnelle. Quand l'auditeur baisse le volume de DOZE, ajouter un renfort doux et progressif des graves (étagère basse ~100 Hz) et un peu d'aigus, calculé à partir de l'écart entre les courbes au niveau d'écoute supposé et au niveau de référence, plafonné à +6 dB, avec le limiteur existant. À tester sur titres réels avant de le proposer.

### 2 décembre 2026 — Reconnaissance du style musical pour guider la génération (MIR)
Source : documentation du moteur Mureka V9.5 (reference_audio_url) et littérature MIR (Music Information Retrieval) : un morceau de référence de 30 s suffit à transférer tempo, instrumentation et ambiance à une nouvelle composition, bien mieux qu'une description en mots pour un genre très typé (coupé-décalé, ndombolo…). Leçon appliquée au Studio DOZE : pour un genre pointu, toujours partir d'un extrait de référence (champ « Inspiration », 6.18.1) plutôt que d'une description seule. La description seule a produit un afro-dance là où Charles attendait du vrai coupé-décalé (test du 1er déc.).

### 6 décembre 2026 — Écoute sans danger : norme OMS-UIT (ITU-T H.870, 2022)
Sources : UIT, Recommandation ITU-T H.870 (03/2022) « Guidelines for safe listening devices/systems » (https://www.itu.int/dms_pubrec/itu-t/rec/h/T-REC-H.870-202203-I!!TOC-HTM-E.htm) ; OMS, « Safe listening devices and systems: a WHO-ITU standard » (https://www.who.int/publications/i/item/9789241515276).
Ce qu'on y lit : la dose hebdomadaire sûre est de 1,6 Pa²h, soit 80 dBA pendant 40 h par semaine pour un adulte (mode enfant plus strict : 75 dBA). Chaque +3 dB divise le temps sûr par deux (83 dBA → 20 h, 86 dBA → 10 h). Les appareils conformes suivent une « réserve sonore » et préviennent l'auditeur, puis baissent le son quand elle est épuisée.
Limite pour DOZE : une appli web ne connaît ni le volume du téléphone ni la sensibilité du casque, donc impossible de mesurer de vrais dBA. Idée réaliste (P3) : rappel doux et optionnel après une longue écoute avec « Plus fort »/volume DOZE au maximum, et rappeler que le nivellement à −14 LUFS évite déjà les titres qui surprennent par leur volume.

### 12 décembre 2026 — Courbes cibles des écouteurs : les préférences varient beaucoup
Sources : Sean Olive, AES, convention 2024 (article 10193, 5 courbes cibles intra-auriculaires comparées sur le simulateur B&K 5128, 32 auditeurs) et 2025 (méthode d'ajustement, 36 auditeurs) — https://aes2.org/publications/elibrary-page/?id=22928 , https://aes2.org/publications/elibrary-page/?id=22696 ; synthèse SoundGuys (https://soundguys.com/harman-target-soundguys-preference-curve-validated-125420).
Ce qu'on y lit : en moyenne, deux courbes sont à égalité en tête (Harman IE 2019 et la courbe de préférence SoundGuys). Mais les auditeurs se répartissent en groupes : entre +2 et +9 dB de graves au-dessus de la réponse « champ diffus » selon les personnes, et l'âge prédit le mieux le groupe.
Idée DOZE : le futur mode « écouteurs » ne doit pas imposer une seule courbe ; proposer 2 ou 3 niveaux de graves (léger, moyen, fort) en plus de l'égaliseur IA, et retenir le choix de chaque auditeur.

### 13 décembre 2026 — Recommandation AES TD1008 (sonie en streaming)
Sources : AES TD1008 (remplace TD1004), commentaires de Production Advice (https://productionadvice.co.uk/td1008/), Telos Alliance (https://docs.telosalliance.com/docs/understanding-loudness-for-streaming-audio), Grimm Audio (https://www.grimmaudio.com/news/aes-td1008-ends-the-loudness-war/), EBU R128 s2 (https://knowledgehub.ebu.ch/files/live/sites/tech/files/shared/r/r128s2v2_0.pdf).
Ce qu'on y lit : la parole et les contenus mélangés visent environ −18 LUFS (−17 en compromis musique + parole) ; pour la musique, la partie s'appuie sur l'analyse de 4,2 millions d'albums (Tidal) et sur la normalisation par album plutôt que par titre ; l'EBU tolère −20 à −16 LUFS en distribution.
Vérifié dans DOZE : « Volume nivelé » vise −14 LUFS par titre (référence Spotify). Idée (P3) : pour la Voix DOZE (annonces de la radio, dédicaces), viser environ −17/−18 LUFS pour qu'elle ne paraisse pas plus forte que la musique ; et, pour une playlist d'un même album, garder l'écart naturel entre titres (normalisation « album »).

### 14 décembre 2026 — Crêtes vraies (true peak) et niveau des annonces
Sources : UIT-R BS.1770-5 (mesure de la sonie et de la crête vraie par suréchantillonnage ×4, https://www.itu.int/rec/R-REC-BS.1770) ; AES TD1008 (annonces et contenus parlés vers −17/−18 LUFS, voir 13 déc.).
Ce qu'on y lit : un fichier peut sembler ne pas dépasser 0 dB échantillon par échantillon et pourtant saturer après conversion (crêtes « entre les échantillons »), surtout une fois encodé en MP3/AAC ; la norme demande de mesurer la crête vraie et de garder au moins 1 dB de marge (−1 dBTP).
Mesuré dans DOZE (ffmpeg loudnorm) : les annonces de la Voix DOZE allaient de −22,2 à −18,9 LUFS (3,3 dB d'écart d'une annonce à l'autre) et le jingle « signature » atteignait +0,94 dBTP (saturation). Fait en 6.19.4 : annonces ramenées vers −17 LUFS (écart réduit à 1,2 dB), jingle à −15 LUFS et −1,3 dBTP ; durées identiques, décodage vérifié dans le navigateur (crête max 0,86).

### 15 décembre 2026 — Niveaux de normalisation de Spotify (Calme / Normal / Fort)
Sources : Spotify for Artists, « Loudness normalization » (https://artists.spotify.com/help/article/loudness-normalization) ; iZotope, « Mastering for streaming platforms » (https://www.izotope.com/en/learn/mastering-for-streaming-platforms) ; Apple Community (comportement par album de Sound Check, témoignage d'utilisateur).
Ce qu'on y lit : Spotify ramène chaque titre à −14 LUFS (UIT-R BS.1770) ; l'auditeur Premium peut choisir « Fort » (−11 LUFS, avec limiteur) ou « Calme » (−19 LUFS) ; un album entier est normalisé d'un bloc pour garder les écarts voulus entre titres ; le lecteur web et les enceintes connectées ne normalisent pas. Le chiffre de −16 LUFS pour Apple Music (Sound Check) n'est pas confirmé par Apple.
Idée DOZE (P3) : proposer 3 niveaux à « Volume nivelé » (Calme −19 / Normal −14 / Fort −11 avec l'anti-saturation déjà présente) ; « Calme » rejoint aussi le rappel pour les oreilles (6.18.3).

### 16 décembre 2026 — ReplayGain 2.0 : gain par titre et gain par album
Sources : spécification ReplayGain 2.0 (Hydrogenaudio, https://wiki.hydrogenaud.io/index.php?title=ReplayGain_2.0_specification) ; UIT-R BS.1770 (mesure de sonie utilisée par ReplayGain 2.0).
Ce qu'on y lit : ReplayGain 2.0 mesure la sonie selon BS.1770 et vise une référence de −18 LUFS ; il stocke deux corrections : par titre (chaque morceau au même niveau) et par album (tout l'album bougé d'un seul bloc, pour garder les écarts voulus par l'artiste, par exemple une intro calme) ; il note aussi la crête de chaque titre pour ne jamais faire saturer en remontant le gain. Le lecteur choisit le gain d'album quand on écoute un album dans l'ordre, et celui du titre en lecture aléatoire.
Idée DOZE (P3) : « Volume nivelé » de DOZE (6.14.0) fait déjà le gain par titre avec garde-fou de crête ; ajouter un gain d'artiste ou d'album quand la file suit un artiste dans l'ordre. Ne s'applique qu'aux titres lus par DOZE (pas au lecteur Suno).

### 17 décembre 2026 — EBU Tech 3343 : plage de sonie (LRA) et contenu varié
Sources : EBU Tech 3343, « Guidelines for production of programme material in accordance with EBU R 128 » (https://tech.ebu.ch/publications/tech3343) ; EBU Tech 3342, « Loudness Range » (https://tech.ebu.ch/publications/tech3342).
Ce qu'on y lit : en plus de la sonie intégrée (LUFS) et de la crête vraie, l'UER mesure la « plage de sonie » (LRA, en LU) : l'écart entre les passages calmes et forts d'un titre, calculé sur des blocs de 3 s en ignorant les silences et les 10 % les plus calmes et 5 % les plus forts. Un titre très dynamique (LRA élevée) supporte mal d'être écouté dans le bruit (transport, rue) : les passages doux deviennent inaudibles. Tech 3343 recommande d'adapter la dynamique à l'écoute visée plutôt que de tout compresser.
Idée DOZE (P3) : mesurer la LRA de chaque titre lu par DOZE (même outil que le Volume nivelé) et proposer un mode « Dans le bruit » qui resserre doucement la dynamique seulement pour les titres à LRA élevée. Ne s'applique pas au lecteur Suno.

### 20 décembre 2026 — Codecs à bas débit : Opus et AAC (tests d'écoute publics)
Sources : tests d'écoute multi-formats de Hydrogenaudio (https://wiki.hydrogenaud.io/index.php?title=Hydrogenaudio_Listening_Tests) ; RFC 6716 (Opus, IETF).
Ce qu'on y lit : dans les tests d'écoute à l'aveugle publiés, Opus et AAC approchent la transparence pour la plupart des auditeurs autour de 96 à 128 kbit/s, nettement mieux que le MP3 au même débit ; Opus est un standard ouvert (IETF) lu par tous les navigateurs modernes, Safari compris (dans un conteneur adapté).
Idée DOZE (P3) : pour les titres hébergés par DOZE, proposer une version allégée (AAC ou Opus ~96 kbit/s) en mode « Économie de données » et pour les téléchargements, préparée à l'envoi du fichier ; à mesurer avant (taille gagnée, qualité perçue).

### 21 décembre 2026 — Open Graph et cartes de partage (aperçu des liens)
Sources : protocole Open Graph (https://ogp.me/) ; documentation WhatsApp/Meta sur l'aperçu des liens (balises og:title, og:description, og:image) ; schema.org MusicGroup (https://schema.org/MusicGroup).
Ce qu'on y lit : les applis de messagerie lisent les balises Open Graph de la page pour afficher l'aperçu ; elles n'exécutent pas le JavaScript, donc une page d'appli seule (?a=nom) s'affiche sans image ; une petite page statique par artiste, avec og:image, donne une carte propre. Pas une source « son » au sens strict : c'est la source technique de l'amélioration du jour.

### 22 décembre 2026 — Lecture sans coupure des MP3 (délai d'encodeur, en-tête LAME)
Sources : documentation technique LAME, « Mp3 Info Tag rev 1 specifications » (http://gabriel.mp3-tech.org/mp3infotag.html) ; Hydrogenaudio Knowledgebase, « Gapless playback » ; spécification ISO/IEC 11172-3 (MPEG-1 Layer III).
Ce qu'on y lit : un MP3 commence et finit par quelques centaines d'échantillons de silence ajoutés par l'encodeur (délai d'environ 576 + 529 échantillons, plus le remplissage de la dernière trame). L'en-tête « Info/Xing » écrit par LAME donne ces deux valeurs exactes ; un lecteur qui les lit peut couper ces silences et enchaîner deux titres d'un même album sans blanc audible. Les navigateurs ne le font pas tous seuls avec l'élément audio.
Idée DOZE (P3) : quand les MP3 d'origine de Suno seront remis dans DOZE (import du .zip, 6.19.9), lire cet en-tête et utiliser le moteur Web Audio pour un enchaînement sans coupure dans le « Mode album » ; à mesurer sur iPhone avant de l'activer.

### 23 décembre 2026 — Fondu enchaîné à puissance constante (« mix entre les titres »)
Sources : W3C, Web Audio API (Recommandation), automatisation des AudioParam (linearRampToValueAtTime, setValueCurveAtTime) ; Sound On Sound, « Crossfades » (lois de fondu linéaire et à puissance constante) ; documentation MDN « Web Audio API best practices ».
Ce qu'on y lit : un fondu enchaîné linéaire crée un creux d'environ 3 dB au milieu ; la loi à puissance constante (gains en cosinus et sinus, somme des puissances = 1) garde un volume perçu stable pendant le passage d'un titre à l'autre. Avec deux lecteurs, la courbe se programme d'avance sur les gains (setValueCurveAtTime), sans à-coups.
Idée DOZE (P3) : le fondu enchaîné réglable (0 à 12 s, demandé chez Tidal US et YouTube Music SN) en loi à puissance constante, coupé automatiquement dans le « Mode album » ; seulement pour les titres hébergés par DOZE (les lecteurs officiels Suno ou SoundCloud ne le permettent pas).

### 24 décembre 2026 — Retrouver un titre dans une liste (recherche sans accents)
Sources : Unicode, UAX #15 « Unicode Normalization Forms » (décomposition NFD) ; MDN, String.prototype.normalize() et Intl.Collator (option sensitivity: "base") ; WAI-ARIA Authoring Practices, rôle « status » pour annoncer un résultat vide.
Ce qu'on y lit : en décomposant « é » en « e » + accent (NFD) puis en retirant les accents, « ete » retrouve « Été doré » ; c'est la façon recommandée de comparer des textes en français sans tenir compte des accents ni des majuscules. Un message « aucun résultat » doit être annoncé aux lecteurs d'écran par une zone role="status".
Appliqué ce jour dans DOZE (6.19.11) : recherche dans une playlist ou une page d'artiste. Pas une source « son » au sens strict : c'est la source technique de l'amélioration du jour.

### 25 décembre 2026 — Menus avec recherche (« combobox ») accessibles au clavier et au toucher
Sources : WAI-ARIA Authoring Practices Guide, motif « Combobox » et motif « Menu Button » (W3C) ; MDN, attribut enterkeyhint et média CSS « pointer » ; MDN, propriété overscroll-behavior.
Ce qu'on y lit : quand une liste de choix devient longue, un champ de filtre en tête permet de la réduire en tapant ; la touche Entrée valide quand un seul choix reste, Échap ferme ; sur téléphone, on évite de faire surgir le clavier tout seul (focus automatique seulement avec une souris, « pointer: fine ») ; la liste doit défiler sans faire défiler la page derrière (overscroll-behavior: contain).
Appliqué ce jour dans DOZE (6.19.12) : recherche dans « Ajouter à une playlist ». Pas une source « son » au sens strict : c'est la source technique de l'amélioration du jour.

### 26 décembre 2026 — Réduire une photo dans le navigateur (createImageBitmap, canvas, JPEG)
Sources : MDN, createImageBitmap() et CanvasRenderingContext2D.drawImage() (recadrage par rectangle source) ; MDN, HTMLCanvasElement.toDataURL() (paramètre de qualité JPEG) ; MDN, « Storage quotas and eviction criteria » (localStorage limité à environ 5 Mo par site).
Ce qu'on y lit : createImageBitmap décode la photo hors du fil principal ; drawImage avec un rectangle source permet de recadrer au centre en carré ; un JPEG de 256 × 256 à qualité 0,8 pèse quelques dizaines de Ko au plus, ce qui tient largement dans le localStorage ; l'écriture peut échouer quand la place manque (QuotaExceededError), il faut donc l'attraper et prévenir.
Appliqué ce jour dans DOZE (6.19.13) : image de playlist choisie par son propriétaire. Pas une source « son » au sens strict : c'est la source technique de l'amélioration du jour.

### 27 décembre 2026 — Trois niveaux de normalisation de sonie (Calme, Normal, Fort)
Sources : Spotify for Artists, « Loudness normalization » (niveaux Quiet −19, Normal −14, Loud −11 LUFS ; le niveau Loud ajoute un limiteur) ; ITU-R BS.1770-5 (mesure de sonie intégrée) ; AES TD1008 (recommandations de sonie pour le streaming : −16 à −20 LUFS pour l'écoute calme sur mobile).
Ce qu'on y lit : un seul niveau ne convient pas à toutes les situations. −19 LUFS laisse plus de marge aux titres très dynamiques et convient à la nuit ; −11 LUFS aide dans le bruit (rue, transport) mais oblige à remonter les titres doux, donc il faut une limite de crête pour ne jamais saturer.
Appliqué ce jour dans DOZE (6.19.14) : choix du niveau sous « Volume nivelé ». DOZE ne met pas de limiteur : au niveau Fort, il remonte un titre seulement tant que sa crête reste sous −1 dB (max +6 dB). Un titre très doux peut donc rester un peu en dessous de −11, mais il ne sature jamais.

### 28 décembre 2026 — Retrouver un son dans une longue liste (filtre instantané)
Sources : Nielsen Norman Group, « Filters vs. Facets » et « Search: Visible and Simple » (un champ de filtre directement au-dessus de la liste, résultats au fil de la frappe) ; W3C WAI, « ARIA22: Using role=status to present status messages » ; Unicode UAX #15 (normalisation NFD pour ignorer les accents).
Ce qu'on y lit : sur une longue liste personnelle, un filtre local et immédiat est plus rapide qu'une recherche globale ; il doit garder sa valeur quand la page se redessine et dire clairement « aucun résultat ».
Appliqué ce jour dans DOZE (6.19.15) : un filtre dans « Coups de cœur » et un autre dans « Téléchargés » (à partir de 7 titres), chacun avec sa propre mémoire. Pas une source « son » au sens strict : c'est la source technique de l'amélioration du jour.

### 29 décembre 2026 — Historique de lecture et retour en arrière dans une file
Sources : W3C Media Session API (actions « previoustrack » / « nexttrack ») ; Spotify Support, « Recently played » et file « Up next » ; Nielsen Norman Group, « Recognition rather than recall » (montrer ce qui vient d'être écouté plutôt que demander à l'auditeur de s'en souvenir).
Ce qu'on y lit : le bouton « précédent » ne revient que d'un titre ; une courte liste visible des derniers titres de la session permet de retrouver un son entendu il y a quelques minutes sans fouiller l'historique complet.
Appliqué ce jour dans DOZE (6.19.16) : section « Déjà écoutés » (5 titres) au-dessus de « À suivre » dans la file, la liste s'ouvrant sur « À suivre ». Pas une source « son » au sens strict : c'est la source technique de l'amélioration du jour.
