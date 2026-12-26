(function () {
  "use strict";

  const languages = ["ru", "en", "fr", "de", "es"];
  const translations = {};
  const originalText = new WeakMap();
  const originalAttributes = new WeakMap();
  const rows = [
    ["Творчество начинается с тебя", "Creativity starts with you", "La créativité commence avec vous", "Kreativität beginnt mit dir", "La creatividad empieza contigo"],
    ["Войди, чтобы сохранить прогресс в облаке, или продолжай офлайн — книги и маркеры останутся на устройстве.", "Sign in to save your progress to the cloud, or continue offline — your books and markers stay on this device.", "Connectez-vous pour sauvegarder votre progression dans le cloud, ou continuez hors ligne — vos livres et marqueurs restent sur cet appareil.", "Melde dich an, um deinen Fortschritt in der Cloud zu sichern, oder fahre offline fort — Bücher und Marker bleiben auf diesem Gerät.", "Inicia sesión para guardar tu progreso en la nube o continúa sin conexión: tus libros y marcadores permanecen en este dispositivo."],
    ["Войти через Google", "Continue with Google", "Continuer avec Google", "Mit Google anmelden", "Continuar con Google"],
    ["Вход через Google пока недоступен — воспользуйтесь Яндекс ID, входом по Почте с кодом или Гостевым режимом", "Google Sign-In is temporarily unavailable — please use Yandex ID, Email Code, or Guest mode", "La connexion Google est temporairement indisponible — veuillez utiliser Yandex ID, le code par e-mail ou le mode invité.", "Die Google-Anmeldung ist vorübergehend nicht verfügbar – bitte verwende Yandex ID, den E-Mail-Code oder den Gastmodus.", "El inicio de sesión con Google no está disponible temporalmente; utiliza Yandex ID, el código por correo electrónico o el modo invitado."],
    ["Войти через Яндекс", "Continue with Yandex", "Continuer avec Yandex", "Mit Yandex anmelden", "Continuar con Yandex"],
    ["Электронная почта", "Email address", "Adresse e-mail", "E-Mail-Adresse", "Correo electrónico"],
    ["Получить ссылку для входа", "Send sign-in link", "Recevoir un lien de connexion", "Anmeldelink senden", "Enviar enlace de acceso"],
    ["Мы отправили ссылку для входа на вашу почту — откройте письмо и нажмите «Sign in»", "We sent a sign-in link to your email — open the message and tap «Sign in»", "Nous avons envoyé un lien de connexion à votre adresse e-mail — ouvrez le message et appuyez sur « Sign in »", "Wir haben einen Anmeldelink an deine E-Mail-Adresse gesendet — öffne die Nachricht und tippe auf „Sign in“", "Te enviamos un enlace de acceso a tu correo — abre el mensaje y pulsa «Sign in»"],
    ["Вход через этот способ пока недоступен. Используйте электронную почту или продолжите как гость.", "Sign-in with this provider is unavailable. Use email or continue as a guest.", "Cette méthode de connexion est indisponible. Utilisez l’e-mail ou continuez comme invité.", "Diese Anmeldemethode ist nicht verfügbar. Verwende E-Mail oder fahre als Gast fort.", "Este método de acceso no está disponible. Usa el correo electrónico o continúa como invitado."],
    ["Вы вышли из облачного профиля.", "You signed out of your cloud profile.", "Vous êtes déconnecté de votre profil cloud.", "Du hast dich von deinem Cloud-Profil abgemeldet.", "Has cerrado sesión en tu perfil en la nube."],
    ["6-значный код из письма", "6-digit email code", "Code à 6 chiffres reçu par e-mail", "6-stelliger E-Mail-Code", "Código de 6 dígitos del correo"],
    ["Подтвердить код", "Verify code", "Vérifier le code", "Code bestätigen", "Verificar código"],
    ["Продолжить без входа (Гость)", "Continue as guest", "Continuer sans compte (invité)", "Ohne Anmeldung fortfahren (Gast)", "Continuar sin iniciar sesión (invitado)"],
    ["Гостевой режим работает без регистрации и интернета.", "Guest mode works without registration or internet.", "Le mode invité fonctionne sans inscription ni connexion Internet.", "Der Gastmodus funktioniert ohne Registrierung und Internet.", "El modo invitado funciona sin registro ni Internet."],
    ["Яндекс ID пока не настроен. Можно продолжить как гость.", "Yandex ID is not configured yet. You can continue as a guest.", "Yandex ID n’est pas encore configuré. Vous pouvez continuer en invité.", "Yandex ID ist noch nicht eingerichtet. Du kannst als Gast fortfahren.", "Yandex ID aún no está configurado. Puedes continuar como invitado."],
    ["Код отправлен на почту. Проверь входящие и спам.", "Code sent. Check your inbox and spam folder.", "Code envoyé. Vérifiez votre boîte de réception et les spams.", "Code gesendet. Prüfe Posteingang und Spam.", "Código enviado. Revisa tu bandeja de entrada y spam."],
    ["Вход выполнен.", "Signed in.", "Connexion réussie.", "Angemeldet.", "Sesión iniciada."],
    ["Не удалось выполнить вход.", "Could not sign in.", "Impossible de se connecter.", "Anmeldung fehlgeschlagen.", "No se pudo iniciar sesión."],
    ["Профиль подключения", "Cloud backup", "Sauvegarde cloud", "Cloud-Sicherung", "Copia en la nube"],
    ["Войти, чтобы синхронизировать прогресс между устройствами.", "Sign in to sync progress across devices.", "Connectez-vous pour synchroniser votre progression entre appareils.", "Melde dich an, um den Fortschritt zwischen Geräten zu synchronisieren.", "Inicia sesión para sincronizar tu progreso entre dispositivos."],
    ["Синхронизировать", "Sync now", "Synchroniser", "Jetzt synchronisieren", "Sincronizar"],
    ["Подключить аккаунт", "Connect account", "Connecter un compte", "Konto verbinden", "Conectar cuenta"],
    ["Выйти", "Sign out", "Se déconnecter", "Abmelden", "Cerrar sesión"],
    ["Синхронизация завершена.", "Sync complete.", "Synchronisation terminée.", "Synchronisierung abgeschlossen.", "Sincronización completada."],
    ["Не удалось синхронизировать данные.", "Could not sync your data.", "Impossible de synchroniser vos données.", "Daten konnten nicht synchronisiert werden.", "No se pudieron sincronizar tus datos."],
    ["Творческий ритм", "Creative Rhythm", "Rythme créatif", "Kreativer Rhythmus", "Ritmo creativo"],
    ["Цель: {days} творческих дня на этой неделе • Без сгорания серий", "Goal: {days} creative days this week • No streaks to lose", "Objectif : {days} jours créatifs cette semaine • Pas de série à perdre", "Ziel: {days} kreative Tage diese Woche • Keine Serien, die verfallen", "Objetivo: {days} días creativos esta semana • Sin rachas que perder"],
    ["Творческих дней", "Creative Days", "Jours créatifs", "Kreative Tage", "Días creativos"],
    ["Творческий день", "Creative day", "Jour créatif", "Kreativer Tag", "Día creativo"],
    ["Цель в неделю", "Weekly goal", "Objectif hebdomadaire", "Wochenziel", "Objetivo semanal"],
    ["Без спешки", "At your own pace", "À votre rythme", "In deinem Tempo", "A tu ritmo"],
    ["ПН", "Mon", "Lun", "Mo", "Lun"],
    ["ВТ", "Tue", "Mar", "Di", "Mar"],
    ["СР", "Wed", "Mer", "Mi", "Mié"],
    ["ЧТ", "Thu", "Jeu", "Do", "Jue"],
    ["ПТ", "Fri", "Ven", "Fr", "Vie"],
    ["СБ", "Sat", "Sam", "Sa", "Sáb"],
    ["ВС", "Sun", "Dim", "So", "Dom"],
    ["Тематические недели", "Theme Weeks", "Semaines thématiques", "Themenwochen", "Semanas temáticas"],
    ["Дайджест месяца", "Monthly Digest", "Bilan du mois", "Monatsrückblick", "Resumen mensual"],
    ["Зимняя магия: 3 уютных сюжета", "Winter Magic: 3 cozy scenes", "Magie d’hiver : 3 scènes douillettes", "Winterzauber: 3 gemütliche Motive", "Magia invernal: 3 escenas acogedoras"],
    ["Портреты любимых героев", "Portraits of beloved characters", "Portraits de vos personnages préférés", "Porträts deiner Lieblingsfiguren", "Retratos de tus personajes favoritos"],
    ["Игра света и витражей", "Light and stained glass", "Jeu de lumière et vitraux", "Licht und Buntglas", "Juego de luces y vidrieras"],
    ["Сезонная тема", "Seasonal theme", "Thème saisonnier", "Saisonales Thema", "Tema de temporada"],
    ["Твори в своём темпе и делись страницей, когда захочется.", "Create at your own pace and share a page whenever you like.", "Créez à votre rythme et partagez une page quand vous le souhaitez.", "Gestalte in deinem Tempo und teile eine Seite, wann immer du möchtest.", "Crea a tu ritmo y comparte una página cuando quieras."],
    ["Принять участие", "Join Theme Week", "Participer", "Mitmachen", "Participar"],
    ["Вы участвуете", "You’re participating", "Vous participez", "Du machst mit", "Estás participando"],
    ["участников", "participants", "participants", "Teilnehmende", "participantes"],
    ["Итоги месяца в Колориуме", "Kolorium: This Month", "Kolorium : ce mois-ci", "Kolorium: Dieser Monat", "Kolorium: Este mes"],
    ["страниц раскрашено сообществом", "pages colored by the community", "pages coloriées par la communauté", "von der Community ausgemalte Seiten", "páginas coloreadas por la comunidad"],
    ["Оттенок месяца", "Shade of the month", "Teinte du mois", "Farbton des Monats", "Tono del mes"],
    ["Пока нет данных за этот месяц.", "No community activity recorded this month yet.", "Aucune activité communautaire enregistrée ce mois-ci.", "Diesen Monat gibt es noch keine Community-Aktivität.", "Aún no hay actividad comunitaria este mes."],
    ["Сезонные знаки", "Seasonal Badges", "Badges saisonniers", "Saisonale Abzeichen", "Insignias de temporada"],
    ["Знак тематической недели", "Theme Week badge", "Badge de la semaine thématique", "Themenwochen-Abzeichen", "Insignia de semana temática"],
    ["Выбери настроение", "Choose Your Mood", "Choisissez votre humeur", "Wähle deine Stimmung", "Elige tu estado de ánimo"],
    ["Классика Disney", "Disney Classics", "Classiques Disney", "Disney-Klassiker", "Clásicos de Disney"],
    ["Волшебство Pixar", "Pixar Magic", "Magie Pixar", "Pixar-Zauber", "Magia de Pixar"],
    ["Витражи и мозаика", "Stained Glass & Mosaic", "Vitraux et mosaïques", "Buntglas und Mosaik", "Vidrieras y mosaicos"],
    ["Сериалы и фэнтези", "TV & Fantasy", "Séries et fantasy", "Serien und Fantasy", "Series y fantasía"],
    ["Аниме", "Anime", "Anime", "Anime", "Anime"],
    ["Хочу раскрасить ♥", "Wishlist ♥", "À colorier ♥", "Wunschliste ♥", "Lista de deseos ♥"],
    ["Добавить в список желаний", "Add to wishlist", "Ajouter à la liste de souhaits", "Zur Wunschliste hinzufügen", "Añadir a la lista de deseos"],
    ["Убрать из списка желаний", "Remove from wishlist", "Retirer de la liste de souhaits", "Von der Wunschliste entfernen", "Quitar de la lista de deseos"],
    ["Облачная копия", "Cloud backup", "Sauvegarde cloud", "Cloud-Sicherung", "Copia en la nube"],
    ["Подключено: ", "Connected: ", "Connecté : ", "Verbunden: ", "Conectado: "],
    ["Книги", "Books", "Livres", "Bücher", "Libros"],
    ["Маркеры", "Markers", "Marqueurs", "Marker", "Marcadores"],
    ["Галерея", "Gallery", "Galerie", "Galerie", "Galería"],
    ["Профиль", "Profile", "Profil", "Profil", "Perfil"],
    ["ТВОЯ БИБЛИОТЕКА", "YOUR LIBRARY", "VOTRE BIBLIOTHÈQUE", "DEINE BIBLIOTHEK", "TU BIBLIOTECA"],
    ["Добавить том", "Add a book", "Ajouter un livre", "Buch hinzufügen", "Añadir libro"],
    ["ТВОЯ ПАЛИТРА", "YOUR PALETTE", "VOTRE PALETTE", "DEINE PALETTE", "TU PALETA"],
    ["МОИ ШЕДЕВРЫ", "YOUR ARTWORK", "VOS ŒUVRES", "DEINE KUNSTWERKE", "TUS OBRAS"],
    ["МОЯ КОЛЛЕКЦИЯ", "MY COLLECTION", "MA COLLECTION", "MEINE SAMMLUNG", "MI COLECCIÓN"],
    ["Моя палитра", "My palette", "Ma palette", "Meine Palette", "Mi paleta"],
    ["Маркеры и их состояние", "Markers and their status", "Marqueurs et leur état", "Marker und ihr Zustand", "Marcadores y su estado"],
    ["Всего маркеров", "Total markers", "Total des marqueurs", "Marker insgesamt", "Total de marcadores"],
    ["В наличии", "Owned", "Possédés", "Vorhanden", "En posesión"],
    ["Засохло", "Dried out", "Secs", "Eingetrocknet", "Secos"],
    ["Бонус за вклад", "Contribution reward", "Récompense de contribution", "Beitragsbonus", "Recompensa por contribuir"],
    ["Демо-данные", "Demo data", "Données de démonstration", "Demodaten", "Datos de demostración"],
    ["Вернуть начальную коллекцию", "Restore the starter collection", "Restaurer la collection initiale", "Startsammlung wiederherstellen", "Restaurar la colección inicial"],
    ["Сбросить", "Reset", "Réinitialiser", "Zurücksetzen", "Restablecer"],
    ["Резервная копия", "Backup", "Sauvegarde", "Sicherung", "Copia de seguridad"],
    ["Сохрани или восстанови книги, маркеры и работы в офлайн-режиме.", "Save or restore books, markers, and artwork offline.", "Enregistrez ou restaurez livres, marqueurs et œuvres hors ligne.", "Bücher, Marker und Kunstwerke offline sichern oder wiederherstellen.", "Guarda o restaura libros, marcadores y obras sin conexión."],
    ["Скачать резервную копию (.json)", "Download backup (.json)", "Télécharger la sauvegarde (.json)", "Sicherung herunterladen (.json)", "Descargar copia (.json)"],
    ["Восстановить из файла", "Restore from file", "Restaurer depuis un fichier", "Aus Datei wiederherstellen", "Restaurar desde archivo"],
    ["НОВАЯ РАСКРАСКА", "NEW COLORING BOOK", "NOUVEAU LIVRE DE COLORIAGE", "NEUES MALBUCH", "NUEVO LIBRO PARA COLOREAR"],
    ["Каталог (50 томов)", "Catalog", "Catalogue", "Katalog", "Catálogo"],
    ["Свой том", "Custom book", "Livre personnalisé", "Eigenes Buch", "Libro personalizado"],
    ["Поиск по названию", "Search titles", "Rechercher un titre", "Titel suchen", "Buscar títulos"],
    ["Книги не найдены", "No books found", "Aucun livre trouvé", "Keine Bücher gefunden", "No se encontraron libros"],
    ["Добавлена", "Added", "Ajouté", "Hinzugefügt", "Añadido"],
    ["Выбрать", "Select", "Choisir", "Auswählen", "Seleccionar"],
    ["Название книги", "Book title", "Titre du livre", "Buchtitel", "Título del libro"],
    ["Количество страниц", "Number of pages", "Nombre de pages", "Seitenzahl", "Número de páginas"],
    ["Обложка", "Cover", "Couverture", "Cover", "Portada"],
    ["Обложка сохранена.", "Cover saved.", "Couverture enregistrée.", "Cover gespeichert.", "Portada guardada."],
    ["Не удалось сохранить обложку.", "Could not save the cover.", "Impossible d’enregistrer la couverture.", "Cover konnte nicht gespeichert werden.", "No se pudo guardar la portada."],
    ["Не удалось обработать фотографию обложки.", "Could not process the cover photo.", "Impossible de traiter la photo de couverture.", "Coverfoto konnte nicht verarbeitet werden.", "No se pudo procesar la foto de portada."],
    ["Сохранить", "Save", "Enregistrer", "Speichern", "Guardar"],
    ["Отмена", "Cancel", "Annuler", "Abbrechen", "Cancelar"],
    ["МОЯ ПАЛИТРА", "MY PALETTE", "MA PALETTE", "MEINE PALETTE", "MI PALETA"],
    ["Добавить маркер", "Add marker", "Ajouter un marqueur", "Marker hinzufügen", "Añadir marcador"],
    ["Бренд", "Brand", "Marque", "Marke", "Marca"],
    ["Код", "Code", "Code", "Code", "Código"],
    ["Название цвета", "Color name", "Nom de la couleur", "Farbname", "Nombre del color"],
    ["Добавить", "Add", "Ajouter", "Hinzufügen", "Añadir"],
    ["ПАЛИТРА СТРАНИЦЫ", "PAGE PALETTE", "PALETTE DE LA PAGE", "SEITENPALETTE", "PALETA DE LA PÁGINA"],
    ["Добавить символ", "Add symbol", "Ajouter un symbole", "Symbol hinzufügen", "Añadir símbolo"],
    ["Символ", "Symbol", "Symbole", "Symbol", "Símbolo"],
    ["Цвет из книги", "Color", "Couleur", "Farbe", "Color"],
    ["НОВАЯ РАБОТА", "NEW ARTWORK", "NOUVELLE ŒUVRE", "NEUES KUNSTWERK", "NUEVA OBRA"],
    ["Добавить в галерею", "Add to gallery", "Ajouter à la galerie", "Zur Galerie hinzufügen", "Añadir a la galería"],
    ["Книга", "Book", "Livre", "Buch", "Libro"],
    ["Номер страницы", "Page number", "Numéro de page", "Seitennummer", "Número de página"],
    ["Время", "Time", "Durée", "Zeit", "Tiempo"],
    ["Заметка", "Note", "Note", "Notiz", "Nota"],
    ["Фотография", "Photo", "Photo", "Foto", "Foto"],
    ["БОЛЬШЕ ВОЗМОЖНОСТЕЙ", "MORE FEATURES", "PLUS DE FONCTIONNALITÉS", "MEHR FUNKTIONEN", "MÁS FUNCIONES"],
    ["Колориум Про", "Kolorium Pro", "Kolorium Pro", "Kolorium Pro", "Kolorium Pro"],
    ["Библиотека без ограничений по количеству книг", "Unlimited book library", "Bibliothèque sans limite de livres", "Unbegrenzte Buchbibliothek", "Biblioteca de libros ilimitada"],
    ["Доступ к своим томам и сериям каталога", "Access to your books and catalog series", "Accès à vos livres et séries du catalogue", "Zugriff auf eigene Bücher und Katalogreihen", "Acceso a tus libros y series del catálogo"],
    ["Месяц Про за вклад в общую базу раскрасок", "A month of Pro for contributing to the shared catalog", "Un mois Pro en contribuant au catalogue partagé", "Ein Monat Pro für Beiträge zum gemeinsamen Katalog", "Un mes Pro por contribuir al catálogo compartido"],
    ["Ежемесячный доступ", "Monthly access", "Accès mensuel", "Monatlicher Zugang", "Acceso mensual"],
    ["Пожизненный доступ", "Lifetime access", "Accès à vie", "Lebenslanger Zugang", "Acceso de por vida"],
    ["Оформить Про-доступ", "Get Pro", "Activer Pro", "Pro freischalten", "Activar Pro"],
    ["Промокод", "Promo code", "Code promo", "Aktionscode", "Código promocional"],
    ["Введите промокод", "Enter promo code", "Saisissez le code promo", "Aktionscode eingeben", "Introduce el código promocional"],
    ["Применить", "Apply", "Appliquer", "Anwenden", "Aplicar"],
    ["ПОДГОТОВКА К РАСКРАШИВАНИЮ", "GET READY TO COLOR", "PRÉPARER LE COLORIAGE", "VORBEREITUNG ZUM AUSMALEN", "PREPARAR PARA COLOREAR"],
    ["Список для страницы", "Page checklist", "Liste de la page", "Seiten-Checkliste", "Lista de la página"],
    ["Достать из коробки", "Get from your kit", "À sortir du kit", "Aus dem Set nehmen", "Sacar del estuche"],
    ["Нужно докупить / заменить", "To buy / replace", "À acheter / remplacer", "Nachkaufen / ersetzen", "Comprar / reemplazar"],
    ["ПАЛИТРА СО СТРАНИЦЫ", "PAGE COLOR PALETTE", "PALETTE DE LA PAGE", "SEITENFARBPALETTE", "PALETA DE LA PÁGINA"],
    ["Сканер кодов", "Color code scanner", "Scanner de codes couleur", "Farbcode-Scanner", "Escáner de códigos"],
    ["Фото таблицы кодов", "Photo of the color chart", "Photo du nuancier", "Foto der Farbkarte", "Foto de la carta de colores"],
    ["Сэмплировать ряд", "Sample row", "Échantillonner la ligne", "Zeile abtasten", "Muestrear fila"],
    ["Добавить цвета на страницу", "Add colors to page", "Ajouter les couleurs à la page", "Farben zur Seite hinzufügen", "Añadir colores a la página"],
    ["ПОХОЖИЕ ОТТЕНКИ", "SIMILAR SHADES", "TEINTES SIMILAIRES", "ÄHNLICHE FARBTÖNE", "TONOS SIMILARES"],
    ["Выбрать маркер", "Choose marker", "Choisir un marqueur", "Marker auswählen", "Elegir marcador"],
    ["Купить маркер ↗", "Buy marker ↗", "Acheter un marqueur ↗", "Marker kaufen ↗", "Comprar marcador ↗"],
    ["Основная навигация", "Main navigation", "Navigation principale", "Hauptnavigation", "Navegación principal"],
    ["Все", "All", "Tout", "Alle", "Todos"],
    ["Поиск маркеров", "Search markers", "Rechercher des marqueurs", "Marker suchen", "Buscar marcadores"],
    ["Только в наличии", "Owned only", "Possédés uniquement", "Nur vorhandene", "Solo disponibles"],
    ["Выбрать весь бренд", "Select entire brand", "Tout sélectionner", "Alle der Marke auswählen", "Seleccionar toda la marca"],
    ["+ Свой маркер", "+ Custom marker", "+ Marqueur personnalisé", "+ Eigener Marker", "+ Marcador personalizado"],
    ["Маркеры не найдены", "No markers found", "Aucun marqueur trouvé", "Keine Marker gefunden", "No se encontraron marcadores"],
    ["Колориум — Подбор маркеров и каталог раскрасок", "Kolorium — Marker matching and coloring book catalog", "Kolorium — Correspondance de marqueurs et catalogue de coloriage", "Kolorium — Markerabgleich und Malbuchkatalog", "Kolorium — Comparador de marcadores y catálogo de libros para colorear"],
    ["Колориум", "Kolorium", "Kolorium", "Kolorium", "Kolorium"],
    ["Колориум — главная", "Kolorium — Home", "Kolorium — Accueil", "Kolorium — Startseite", "Kolorium — Inicio"],
    ["Про активен до", "Pro active until", "Pro actif jusqu’au", "Pro aktiv bis", "Pro activo hasta"],
    ["Колориум Про активен", "Kolorium Pro is active", "Kolorium Pro est actif", "Kolorium Pro ist aktiv", "Kolorium Pro está activo"],
    ["Убрать образец", "Remove sample", "Retirer l’échantillon", "Muster entfernen", "Quitar muestra"],
    ["Цвет", "Color", "Couleur", "Farbe", "Color"],
    ["Результат", "Result", "Résultat", "Ergebnis", "Resultado"],
    ["Вставить код, которым поделились", "Paste the shared code", "Collez le code partagé", "Geteilten Code einfügen", "Pega el código compartido"],
    ["Экран активен", "Screen awake", "Écran actif", "Bildschirm aktiv", "Pantalla activa"],
    ["Выбрать маркер", "Choose marker", "Choisir un marqueur", "Marker auswählen", "Elegir marcador"],
    ["Найти общие коды", "Find shared codes", "Trouver des codes partagés", "Geteilte Codes finden", "Buscar códigos compartidos"],
    ["Каталог раскрасок и подбор маркеров для творчества.", "Coloring book catalog and marker matching for creative projects.", "Catalogue de coloriage et association de marqueurs pour vos créations.", "Malbuchkatalog und Markerabgleich für kreative Projekte.", "Catálogo de libros para colorear y combinación de marcadores para tus proyectos."],
    ["К", "K", "K", "K", "K"],
    ["+ Добавить символ", "+ Add symbol", "+ Ajouter un symbole", "+ Symbol hinzufügen", "+ Añadir símbolo"],
    ["+ Свой маркер", "+ Custom marker", "+ Marqueur personnalisé", "+ Eigener Marker", "+ Marcador personalizado"],
    ["+ Новый набор", "+ Add set", "+ Ajouter un kit", "+ Set hinzufügen", "+ Añadir set"],
    ["Добавь символы или загрузи готовый код для этой страницы.", "Add symbols or load a sample code for this page.", "Ajoutez des symboles ou chargez un exemple de code pour cette page.", "Füge Symbole hinzu oder lade einen Beispielcode für diese Seite.", "Añade símbolos o carga un código de ejemplo para esta página."],
    ["Книги", "Books", "Livres", "Bücher", "Libros"],
    ["готовых страниц", "completed pages", "pages terminées", "fertige Seiten", "páginas terminadas"],
    ["Творчество без границ", "Creativity without limits", "La créativité sans limites", "Kreativität ohne Grenzen", "Creatividad sin límites"],
    ["Здесь появятся твои работы", "Your artwork will appear here", "Vos œuvres apparaîtront ici", "Hier erscheinen deine Kunstwerke", "Tus obras aparecerán aquí"],
    ["Завершённые раскраски будут собираться в одном красивом месте.", "Completed coloring pages will be collected here.", "Vos coloriages terminés seront réunis ici.", "Fertige Ausmalbilder werden hier gesammelt.", "Aquí se reunirán tus páginas terminadas."],
    ["Добавить работу", "Add artwork", "Ajouter une œuvre", "Kunstwerk hinzufügen", "Añadir obra"],
    ["Завершённые раскраски", "Completed pages", "Pages terminées", "Fertige Seiten", "Páginas terminadas"],
    ["Книги и маркеры", "Books and markers", "Livres et marqueurs", "Bücher und Marker", "Libros y marcadores"],
    ["Готово", "Done", "Terminé", "Fertig", "Listo"],
    ["Закрыть", "Close", "Fermer", "Schließen", "Cerrar"],
    ["Не начата", "Not started", "Non commencé", "Nicht begonnen", "Sin empezar"],
    ["В процессе", "In progress", "En cours", "In Arbeit", "En curso"],
    ["Статус", "Status", "Statut", "Status", "Estado"],
    ["Назад", "Back", "Retour", "Zurück", "Atrás"],
    ["Нет маркеров в этой группе.", "No markers in this group.", "Aucun marqueur dans ce groupe.", "Keine Marker in dieser Gruppe.", "No hay marcadores en este grupo."],
    ["KOLORIUMFAMILY", "KOLORIUMFAMILY", "KOLORIUMFAMILY", "KOLORIUMFAMILY", "KOLORIUMFAMILY"],
    ["Начнём с твоего набора", "Let's set up your kit", "Configurons votre kit", "Richte dein Set ein", "Configuremos tu kit"],
    ["Выбери язык приложения", "Choose your app language", "Choisissez la langue de l’application", "Wähle die App-Sprache", "Elige el idioma de la aplicación"],
    ["Продолжить", "Continue", "Continuer", "Weiter", "Continuar"],
    ["Какие маркеры или карандаши у тебя уже есть?", "Which markers or pencils do you already own?", "Quels marqueurs ou crayons possédez-vous déjà ?", "Welche Marker oder Buntstifte hast du bereits?", "¿Qué marcadores o lápices tienes?"],
    ["Мои наборы", "My sets", "Mes kits", "Meine Sets", "Mis sets"],
    ["Бренды маркеров и карандашей, которые у тебя есть", "Marker and pencil brands you own", "Marques de marqueurs et crayons que vous possédez", "Marker- und Buntstiftmarken, die du besitzt", "Marcas de marcadores y lápices que tienes"],
    ["+ Новый набор", "+ Add set", "+ Ajouter un kit", "+ Set hinzufügen", "+ Añadir set"],
    ["Изменить стартовую коллекцию", "Edit starter kit", "Modifier le kit de départ", "Startset bearbeiten", "Editar kit inicial"],
    ["Добавить набор", "Add set", "Ajouter un kit", "Set hinzufügen", "Añadir set"],
    ["Бренд набора", "Set brand", "Marque du kit", "Set-Marke", "Marca del set"],
    ["Или свой бренд", "Or add a custom brand", "Ou ajouter une marque", "Oder eigene Marke", "O añade una marca"],
    ["Название бренда", "Brand name", "Nom de la marque", "Markenname", "Nombre de marca"],
    ["Добавить набор", "Add set", "Ajouter un kit", "Set hinzufügen", "Añadir set"],
    ["Добавить набор", "Add set", "Ajouter un kit", "Set hinzufügen", "Añadir set"],
    ["Добавить набор", "Add set", "Ajouter un kit", "Set hinzufügen", "Añadir set"],
    ["Выбери бренд", "Choose a brand", "Choisissez une marque", "Marke auswählen", "Elige una marca"],
    ["Выбери или введи бренд набора.", "Choose or enter a set brand.", "Choisissez ou saisissez une marque.", "Wähle eine Marke oder gib sie ein.", "Elige o escribe una marca."],
    ["Не удалось добавить набор.", "Could not add the set.", "Impossible d’ajouter le kit.", "Set konnte nicht hinzugefügt werden.", "No se pudo añadir el set."],
    ["Пока нет наборов. Добавь свой первый!", "No sets yet. Add your first one!", "Aucun kit pour le moment. Ajoutez-en un !", "Noch keine Sets. Füge dein erstes hinzu!", "Aún no hay sets. ¡Añade el primero!"],
    ["цветов", "colors", "couleurs", "Farben", "colores"],
    ["стр.", "pages", "pages", "Seiten", "pág."],
    ["шт.", "items", "articles", "Stück", "uds."],
    ["Страницы раскраски", "Coloring pages", "Pages de coloriage", "Ausmalseiten", "Páginas para colorear"],
    ["Страница", "Page", "Page", "Seite", "Página"],
    ["Сначала добавь книгу", "Add a book first", "Ajoutez d’abord un livre", "Füge zuerst ein Buch hinzu", "Añade un libro primero"],
    ["Продолжи оформление в Telegram.", "Continue checkout in Telegram.", "Continuez le paiement dans Telegram.", "Fahre in Telegram mit dem Kauf fort.", "Continúa el pago en Telegram."],
    ["Страница Boosty открыта для поддержки автора.", "Boosty is open so you can support the author.", "Boosty est ouvert pour soutenir l’auteur.", "Boosty ist geöffnet, um den Autor zu unterstützen.", "Boosty está abierto para apoyar al autor."],
    ["Оплатить в Telegram Stars", "Pay with Telegram Stars", "Payer avec Telegram Stars", "Mit Telegram Stars bezahlen", "Pagar con Telegram Stars"],
    ["Поддержать картой РФ на Boosty", "Support with a Russian bank card on Boosty", "Soutenir par carte bancaire russe sur Boosty", "Mit einer russischen Bankkarte auf Boosty unterstützen", "Apoya con una tarjeta bancaria rusa en Boosty"],
    ["Найти общие коды", "Find shared codes", "Trouver des codes partagés", "Geteilte Codes finden", "Buscar códigos compartidos"],
    ["Пока нет общих кодов для этой страницы.", "No shared codes for this page yet.", "Aucun code partagé pour cette page.", "Noch keine geteilten Codes für diese Seite.", "Aún no hay códigos compartidos para esta página."],
    ["Использовать коды", "Use codes", "Utiliser les codes", "Codes verwenden", "Usar códigos"],
    ["Пожаловаться", "Report", "Signaler", "Melden", "Denunciar"],
    ["Общие коды добавлены на страницу.", "Shared codes added to the page.", "Les codes partagés ont été ajoutés.", "Geteilte Codes wurden hinzugefügt.", "Códigos compartidos añadidos a la página."],
    ["Не удалось использовать эти коды.", "Could not use these codes.", "Impossible d’utiliser ces codes.", "Diese Codes konnten nicht verwendet werden.", "No se pudieron usar estos códigos."],
    ["Жалоба отправлена.", "Report sent.", "Signalement envoyé.", "Meldung gesendet.", "Denuncia enviada."],
    ["Не удалось отправить жалобу.", "Could not send the report.", "Impossible d’envoyer le signalement.", "Meldung konnte nicht gesendet werden.", "No se pudo enviar la denuncia."],
    ["Не удалось загрузить общие коды.", "Could not load shared codes.", "Impossible de charger les codes partagés.", "Geteilte Codes konnten nicht geladen werden.", "No se pudieron cargar los códigos compartidos."],
    ["Коды отправлены в облако.", "Codes uploaded to the cloud.", "Codes envoyés dans le cloud.", "Codes in die Cloud hochgeladen.", "Códigos enviados a la nube."],
    ["Оплата Про-доступа пока недоступна. Используй промокод или опубликуй 5 страниц.", "Pro payment is unavailable. Use a promo code or publish 5 pages.", "Le paiement Pro est indisponible. Utilisez un code promo ou publiez 5 pages.", "Pro-Zahlung nicht verfügbar. Nutze einen Aktionscode oder veröffentliche 5 Seiten.", "El pago Pro no está disponible. Usa un código o publica 5 páginas."],
    ["Промокод не распознан.", "Promo code not recognized.", "Code promo non reconnu.", "Aktionscode nicht erkannt.", "Código promocional no reconocido."],
    ["Промокод принят! Колориум Про активирован.", "Promo code accepted! Kolorium Pro is active.", "Code accepté ! Kolorium Pro est activé.", "Aktionscode angenommen! Kolorium Pro ist aktiv.", "¡Código aceptado! Kolorium Pro está activo."],
    ["Не удалось активировать Про-доступ. Попробуйте ещё раз.", "Could not activate Pro. Please try again.", "Impossible d’activer Pro. Réessayez.", "Pro konnte nicht aktiviert werden. Bitte erneut versuchen.", "No se pudo activar Pro. Inténtalo de nuevo."],
    ["Страница опубликована! Прогресс: ", "Page published! Progress: ", "Page publiée ! Progression : ", "Seite veröffentlicht! Fortschritt: ", "¡Página publicada! Progreso: "],
    [" до бесплатного Про", " until free Pro", " avant Pro gratuit", " bis Pro gratis", " para obtener Pro gratis"],
    [" маркеров добавлено в наличие.", " markers added to owned.", " marqueurs ajoutés à votre collection.", " Marker als vorhanden hinzugefügt.", " marcadores añadidos a tu colección."],
    ["Все подходящие маркеры уже отмечены как имеющиеся.", "All matching markers are already marked as owned.", "Tous les marqueurs correspondants sont déjà indiqués comme possédés.", "Alle passenden Marker sind bereits als vorhanden markiert.", "Todos los marcadores coincidentes ya están marcados como disponibles."],
    ["Демо-данные восстановлены.", "Demo data restored.", "Données de démonstration restaurées.", "Demodaten wiederhergestellt.", "Datos de demostración restaurados."],
    ["Код страницы скопирован в буфер обмена", "Page code copied to clipboard", "Code de page copié dans le presse-papiers", "Seitencode in die Zwischenablage kopiert", "Código de página copiado"],
    ["Коды страницы импортированы.", "Page codes imported.", "Codes de page importés.", "Seitencodes importiert.", "Códigos de página importados."],
    ["Маркеры не найдены", "No markers found", "Aucun marqueur trouvé", "Keine Marker gefunden", "No se encontraron marcadores"],
    ["Пока нет книг. Добавь свой первый том!", "No books yet. Add your first book!", "Aucun livre. Ajoutez votre premier !", "Noch keine Bücher. Füge dein erstes hinzu!", "Aún no hay libros. ¡Añade el primero!"],
    ["Открыть книгу", "Open book", "Ouvrir le livre", "Buch öffnen", "Abrir libro"],
    ["Твоя творческая коллекция", "Your creative collection", "Votre collection créative", "Deine kreative Sammlung", "Tu colección creativa"],
    ["Не удалось сохранить работу: ", "Could not save artwork: ", "Impossible d’enregistrer l’œuvre : ", "Kunstwerk konnte nicht gespeichert werden: ", "No se pudo guardar la obra: "],
    ["Удалить эту работу из галереи?", "Delete this artwork from the gallery?", "Supprimer cette œuvre de la galerie ?", "Dieses Kunstwerk aus der Galerie löschen?", "¿Eliminar esta obra de la galería?"],
    ["Не удалось удалить работу. Попробуйте ещё раз.", "Could not delete artwork. Please try again.", "Impossible de supprimer l’œuvre. Réessayez.", "Kunstwerk konnte nicht gelöscht werden. Bitte erneut versuchen.", "No se pudo eliminar la obra. Inténtalo de nuevo."],
    ["МОЯ РАСКРАСКА", "MY COLORING BOOK", "MON LIVRE DE COLORIAGE", "MEIN MALBUCH", "MI LIBRO PARA COLOREAR"],
    ["Нажми на страницу, чтобы отметить прогресс", "Tap a page to update your progress", "Touchez une page pour suivre votre progression", "Tippe auf eine Seite, um deinen Fortschritt zu markieren", "Toca una página para actualizar tu progreso"],
    ["РАСКРАСКА", "COLORING BOOK", "LIVRE DE COLORIAGE", "MALBUCH", "LIBRO PARA COLOREAR"],
    ["Поделиться кодом", "Share code", "Partager le code", "Code teilen", "Compartir código"],
    ["Вставить код", "Import code", "Importer le code", "Code einfügen", "Pegar código"],
    ["Сканер кодов по фото", "Scan codes from a photo", "Scanner depuis une photo", "Codes per Foto scannen", "Escanear códigos desde una foto"],
    ["Опубликовать в общую базу (+1 к Про)", "Publish to shared library (+1 Pro)", "Publier dans la bibliothèque (+1 Pro)", "In der gemeinsamen Bibliothek veröffentlichen (+1 Pro)", "Publicar en la biblioteca compartida (+1 Pro)"],
    ["Экран не гаснет", "Keep screen on", "Garder l’écran allumé", "Bildschirm eingeschaltet lassen", "Mantener pantalla activa"],
    ["Список для страницы", "Page checklist", "Liste de la page", "Seiten-Checkliste", "Lista de la página"],
    ["Загрузить готовый код", "Load sample codes", "Charger un exemple de codes", "Beispielcodes laden", "Cargar códigos de ejemplo"],
    ["Прогресс и награды сохраняются на устройстве; общая библиотека синхронизируется при наличии сети.", "Progress and rewards are saved on this device; the shared library syncs when a connection is available.", "La progression et les récompenses sont enregistrées sur l’appareil ; la bibliothèque partagée se synchronise en ligne.", "Fortschritt und Belohnungen werden auf dem Gerät gespeichert; die gemeinsame Bibliothek synchronisiert sich bei Verbindung.", "El progreso y las recompensas se guardan en el dispositivo; la biblioteca compartida se sincroniza cuando hay conexión."],
    ["Фильтр по бренду", "Filter by brand", "Filtrer par marque", "Nach Marke filtern", "Filtrar por marca"],
    ["Код или название цвета", "Code or color name", "Code ou nom de couleur", "Code oder Farbname", "Código o nombre del color"],
    ["ТВОИ ШЕДЕВРЫ", "YOUR MASTERPIECES", "VOS CHEFS-D’ŒUVRE", "DEINE MEISTERWERKE", "TUS OBRAS MAESTRAS"],
    ["Язык", "Language", "Langue", "Sprache", "Idioma"],
    ["МОЯ КОЛЛЕКЦИЯ", "MY COLLECTION", "MA COLLECTION", "MEINE SAMMLUNG", "MI COLECCIÓN"],
    ["Каталог", "Catalog", "Catalogue", "Katalog", "Catálogo"],
    ["Свой том", "Custom book", "Livre personnalisé", "Eigenes Buch", "Libro personalizado"],
    ["Например, Волшебный лес", "For example, Enchanted Forest", "Par exemple, Forêt enchantée", "Zum Beispiel: Zauberwald", "Por ejemplo, Bosque mágico"],
    ["Выбрать цвет маркера", "Choose marker color", "Choisir la couleur du marqueur", "Markerfarbe auswählen", "Elegir color del marcador"],
    ["Выбрать цвет", "Choose color", "Choisir une couleur", "Farbe auswählen", "Elegir color"],
    ["HEX-код цвета", "Color HEX code", "Code HEX de la couleur", "Farb-HEX-Code", "Código HEX del color"],
    ["Быстрый выбор символа", "Quick symbol picker", "Sélection rapide du symbole", "Schnellauswahl für Symbole", "Selector rápido de símbolos"],
    ["Например, Ω", "For example, Ω", "Par exemple, Ω", "Zum Beispiel: Ω", "Por ejemplo, Ω"],
    ["Например: 3 ч 20 мин", "For example: 3 h 20 min", "Par exemple : 3 h 20 min", "Zum Beispiel: 3 Std. 20 Min.", "Por ejemplo: 3 h 20 min"],
    ["Вставь код, которым поделились", "Paste the shared code", "Collez le code partagé", "Geteilten Code einfügen", "Pega el código compartido"],
    ["Импортировать", "Import", "Importer", "Importieren", "Importar"],
    ["ПАЛИТРА СО СТРАНИЦЫ", "PAGE PALETTE", "PALETTE DE LA PAGE", "SEITENPALETTE", "PALETA DE LA PÁGINA"],
    ["Фото таблицы кодов", "Photo of the color chart", "Photo du nuancier", "Foto der Farbkarte", "Foto de la carta de colores"],
    ["Проведи по горизонтали через центры квадратов для авто-сэмплирования. Нажми на цвет для добавления одного образца.", "Drag horizontally across the centers of the swatches to sample a row. Tap a color to add one sample.", "Tracez une ligne horizontale au centre des cases. Touchez une couleur pour ajouter un échantillon.", "Ziehe horizontal durch die Farbfelder. Tippe auf eine Farbe, um ein Muster hinzuzufügen.", "Arrastra horizontalmente por los centros. Toca un color para añadir una muestra."],
    ["Нажми или протяни по фото таблицы цветов", "Tap or drag across the color chart photo", "Touchez ou faites glisser sur le nuancier", "Tippe oder ziehe über das Foto der Farbkarte", "Toca o arrastra sobre la foto de la carta"],
    ["Количество цветов (N)", "Number of colors (N)", "Nombre de couleurs (N)", "Anzahl der Farben (N)", "Número de colores (N)"],
    ["Добавить цвета на страницу", "Add colors to page", "Ajouter les couleurs à la page", "Farben zur Seite hinzufügen", "Añadir colores a la página"],
    ["ПОДГОТОВКА К РАСКРАШИВАНИЮ", "GET READY TO COLOR", "PRÉPARER LE COLORIAGE", "VORBEREITUNG ZUM AUSMALEN", "PREPARAR PARA COLOREAR"],
    ["Купить маркер ↗", "Buy marker ↗", "Acheter un marqueur ↗", "Marker kaufen ↗", "Comprar marcador ↗"],
    ["Список для страницы", "Page checklist", "Liste de la page", "Seiten-Checkliste", "Lista de la página"],
    ["Достать из коробки", "Get from your kit", "À sortir du kit", "Aus dem Set nehmen", "Sacar del estuche"],
    ["Нужно докупить / заменить", "To buy / replace", "À acheter / remplacer", "Nachkaufen / ersetzen", "Comprar / reemplazar"],
    ["Открыть книгу", "Open book", "Ouvrir le livre", "Buch öffnen", "Abrir libro"],
    ["Удалить", "Delete", "Supprimer", "Löschen", "Eliminar"],
    ["Раскраска", "Coloring book", "Livre de coloriage", "Malbuch", "Libro para colorear"],
    ["Пустая страница", "Blank page", "Page vierge", "Leere Seite", "Página en blanco"],
    ["Страница опубликована", "Page published", "Page publiée", "Seite veröffentlicht", "Página publicada"],
    ["Подобрать другой маркер", "Find a substitute marker", "Trouver un marqueur similaire", "Ersatzmarker finden", "Buscar un marcador similar"],
    ["Снять отметку", "Remove mark", "Retirer la marque", "Markierung entfernen", "Quitar marca"],
    ["Отметить раскрашенным", "Mark as colored", "Marquer comme coloriée", "Als ausgemalt markieren", "Marcar como coloreado"],
    ["Аналог", "Alternative", "Équivalent", "Alternative", "Alternativa"],
    ["Нет подходящего маркера", "No matching marker", "Aucun marqueur correspondant", "Kein passender Marker", "No hay marcador coincidente"],
    ["Подходящий маркер не найден", "No matching marker found", "Aucun marqueur correspondant", "Kein passender Marker gefunden", "No se encontró un marcador coincidente"],
    ["Нет маркеров для подбора. Добавь маркеры в свою коллекцию.", "No markers to match. Add markers to your collection.", "Aucun marqueur à comparer. Ajoutez-en à votre collection.", "Keine Marker zum Vergleichen. Füge Marker hinzu.", "No hay marcadores para comparar. Añade algunos."],
    ["На этой странице пока нет кодов цветов.", "There are no color codes on this page yet.", "Aucun code couleur sur cette page.", "Auf dieser Seite gibt es noch keine Farbcodes.", "Esta página aún no tiene códigos de color."],
    ["Цвет добавлен в предпросмотр.", "Color added to preview.", "Couleur ajoutée à l’aperçu.", "Farbe zur Vorschau hinzugefügt.", "Color añadido a la vista previa."],
    ["Линия установлена. Нажми «Сэмплировать ряд».", "Line selected. Tap “Sample row”.", "Ligne définie. Touchez « Échantillonner la ligne ».", "Linie gesetzt. Tippe auf „Zeile abtasten“.", "Línea definida. Pulsa «Muestrear fila»."],
    ["Опубликовать в общую базу", "Publish to shared library", "Publier dans la bibliothèque partagée", "In der gemeinsamen Bibliothek veröffentlichen", "Publicar en la biblioteca compartida"],
    ["Перейти назад", "Go back", "Retour", "Zurück", "Volver"],
    ["Закрыть", "Close", "Fermer", "Schließen", "Cerrar"],
    ["Перейти на главную", "Go to home", "Accueil", "Zur Startseite", "Ir al inicio"],
    ["Засох", "Dried out", "Sec", "Eingetrocknet", "Seco"],
    ["Выбрать цвет маркера", "Choose marker color", "Choisir la couleur du marqueur", "Markerfarbe auswählen", "Elegir color del marcador"],
    ["Код страницы", "Page code", "Code de page", "Seitencode", "Código de página"],
    ["Найти общие коды", "Find shared codes", "Trouver des codes partagés", "Geteilte Codes finden", "Buscar códigos compartidos"],
    ["Код скопирован", "Code copied", "Code copié", "Code kopiert", "Código copiado"],
    ["Не удалось считать цвет из фотографии.", "Could not sample a color from the photo.", "Impossible d’échantillonner une couleur sur la photo.", "Farbe konnte nicht aus dem Foto gelesen werden.", "No se pudo muestrear el color de la foto."],
    ["Выберите файл изображения.", "Choose an image file.", "Choisissez un fichier image.", "Wähle eine Bilddatei aus.", "Elige un archivo de imagen."],
    ["В выбранном файле не найдено изображение.", "No image was found in the selected file.", "Aucune image trouvée dans le fichier sélectionné.", "Die ausgewählte Datei enthält kein Bild.", "No se encontró una imagen en el archivo."],
    ["Не удалось подготовить фотографию.", "Could not prepare the photo.", "Impossible de préparer la photo.", "Foto konnte nicht vorbereitet werden.", "No se pudo preparar la foto."],
    ["Не удалось прочитать фотографию.", "Could not read the photo.", "Impossible de lire la photo.", "Foto konnte nicht gelesen werden.", "No se pudo leer la foto."],
    ["Не удалось подготовить фото для считывания цветов.", "Could not prepare the photo for color sampling.", "Impossible de préparer la photo pour l’échantillonnage.", "Foto konnte nicht zum Abtasten vorbereitet werden.", "No se pudo preparar la foto para muestrear colores."],
    ["Фото таблицы кодов прикреплено к странице.", "Color chart photo attached to the page.", "Photo du nuancier jointe à la page.", "Foto der Farbkarte an die Seite angehängt.", "Foto de la carta adjuntada a la página."],
    ["Не удалось открыть выбранное фото.", "Could not open the selected photo.", "Impossible d’ouvrir la photo sélectionnée.", "Ausgewähltes Foto konnte nicht geöffnet werden.", "No se pudo abrir la foto seleccionada."],
    ["Укажите от 5 до 40 цветовых квадратов.", "Enter 5 to 40 color swatches.", "Indiquez de 5 à 40 cases de couleur.", "Gib 5 bis 40 Farbfelder an.", "Indica entre 5 y 40 muestras de color."],
    ["Протяните линию через центры цветовых квадратов.", "Drag a line through the centers of the color swatches.", "Tracez une ligne au centre des cases de couleur.", "Ziehe eine Linie durch die Mittelpunkte der Farbfelder.", "Traza una línea por los centros de las muestras."],
    ["Ряд считан. Проверь образцы и добавь их на страницу.", "Row sampled. Review the swatches and add them to the page.", "Ligne échantillonnée. Vérifiez les couleurs avant de les ajouter.", "Zeile abgetastet. Prüfe die Farben und füge sie hinzu.", "Fila muestreada. Revisa las muestras y añádelas."],
    ["Цвета добавлены на страницу.", "Colors added to the page.", "Couleurs ajoutées à la page.", "Farben zur Seite hinzugefügt.", "Colores añadidos a la página."],
    ["Не удалось прочитать файл резервной копии.", "Could not read the backup file.", "Impossible de lire le fichier de sauvegarde.", "Sicherungsdatei konnte nicht gelesen werden.", "No se pudo leer el archivo de copia."],
    ["Резервная копия скачана.", "Backup downloaded.", "Sauvegarde téléchargée.", "Sicherung heruntergeladen.", "Copia de seguridad descargada."],
    ["Резервная копия восстановлена.", "Backup restored.", "Sauvegarde restaurée.", "Sicherung wiederhergestellt.", "Copia de seguridad restaurada."],
    ["Сбросить коллекцию и вернуть демо-данные?", "Reset your collection and restore demo data?", "Réinitialiser la collection et restaurer la démo ?", "Sammlung zurücksetzen und Demodaten wiederherstellen?", "¿Restablecer tu colección y restaurar los datos de demostración?"],
    ["Свой маркер добавлен.", "Custom marker added.", "Marqueur personnalisé ajouté.", "Eigener Marker hinzugefügt.", "Marcador personalizado añadido."],
    ["Редактировать маркер", "Edit marker", "Modifier le marqueur", "Marker bearbeiten", "Editar marcador"],
    ["Сохранить изменения", "Save changes", "Enregistrer les modifications", "Änderungen speichern", "Guardar cambios"],
    ["Маркер сохранён.", "Marker saved.", "Marqueur enregistré.", "Marker gespeichert.", "Marcador guardado."],
    ["Не удалось сохранить работу в галерее.", "Could not save artwork to the gallery.", "Impossible d’enregistrer l’œuvre dans la galerie.", "Kunstwerk konnte nicht in der Galerie gespeichert werden.", "No se pudo guardar la obra en la galería."],
    ["Код не распознан. Проверьте, что скопирован код Колориума.", "Code not recognized. Make sure it is a Kolorium code.", "Code non reconnu. Vérifiez qu’il s’agit d’un code Kolorium.", "Code nicht erkannt. Prüfe, ob es ein Kolorium-Code ist.", "Código no reconocido. Comprueba que sea un código de Kolorium."],
    ["Код страницы скопирован в буфер обмена", "Page code copied to clipboard", "Code de page copié dans le presse-papiers", "Seitencode in die Zwischenablage kopiert", "Código de página copiado al portapapeles"],
    ["Не удалось скопировать код. Проверьте доступ к буферу обмена.", "Could not copy the code. Check clipboard access.", "Impossible de copier le code. Vérifiez l’accès au presse-papiers.", "Code konnte nicht kopiert werden. Prüfe den Zwischenablagezugriff.", "No se pudo copiar el código. Comprueba el acceso al portapapeles."],
    ["Опубликовать страницу?", "Publish this page?", "Publier cette page ?", "Diese Seite veröffentlichen?", "¿Publicar esta página?"],
    ["Режим рабочего стола выключен.", "Desk mode is off.", "Mode bureau désactivé.", "Desktopmodus ausgeschaltet.", "Modo escritorio desactivado."],
    ["Увеличенный режим включён; браузер не поддерживает блокировку экрана.", "Larger view enabled; this browser cannot keep the screen awake.", "Mode agrandi activé ; le navigateur ne peut pas garder l’écran allumé.", "Vergrößerte Ansicht aktiv; dieser Browser kann den Bildschirm nicht wach halten.", "Vista ampliada activada; el navegador no puede mantener la pantalla activa."],
    ["Экран будет активен, пока открыт режим рабочего стола.", "The screen will stay awake while desk mode is open.", "L’écran restera actif en mode bureau.", "Der Bildschirm bleibt im Desktopmodus aktiv.", "La pantalla permanecerá activa en modo escritorio."],
    ["Увеличенный режим включён, но браузер не разрешил удерживать экран.", "Larger view enabled, but the browser denied the wake lock.", "Mode agrandi activé, mais le navigateur a refusé le verrouillage.", "Vergrößerte Ansicht aktiv, aber der Browser hat die Aktivierung abgelehnt.", "Vista ampliada activada, pero el navegador no permitió mantener la pantalla."],
    ["Файл резервной копии некорректен.", "The backup file is invalid.", "Le fichier de sauvegarde est invalide.", "Die Sicherungsdatei ist ungültig.", "El archivo de copia no es válido."],
    ["Маркеры не найдены", "No markers found", "Aucun marqueur trouvé", "Keine Marker gefunden", "No se encontraron marcadores"],
    ["Нет маркеров в этой группе.", "No markers in this group.", "Aucun marqueur dans ce groupe.", "Keine Marker in dieser Gruppe.", "No hay marcadores en este grupo."],
    ["Мои работы", "My Artworks", "Mes œuvres", "Meine Werke", "Mis obras"],
    ["Лента сообщества", "Community Feed", "Fil de la communauté", "Community-Feed", "Feed de la comunidad"],
    ["Опубликовать в ленту", "Share to Feed", "Partager dans le fil", "Im Feed teilen", "Compartir en el feed"],
    ["+ Выложить работу в ленту", "+ Post artwork to feed", "+ Publier une œuvre", "+ Werk im Feed posten", "+ Publicar obra en el feed"],
    ["Обновить", "Refresh", "Actualiser", "Aktualisieren", "Actualizar"],
    ["Выложить работу", "Post artwork", "Publier une œuvre", "Werk posten", "Publicar obra"],
    ["Имя автора", "Your name", "Nom d’auteur", "Dein Name", "Nombre del autor"],
    ["Имя в ленте", "Name shown in the feed", "Nom affiché dans le fil", "Name im Feed", "Nombre en el feed"],
    ["Имя сохранено.", "Name saved.", "Nom enregistré.", "Name gespeichert.", "Nombre guardado."],
    ["Введите имя от 1 до 80 символов.", "Enter a name between 1 and 80 characters.", "Saisissez un nom de 1 à 80 caractères.", "Gib einen Namen mit 1 bis 80 Zeichen ein.", "Introduce un nombre de 1 a 80 caracteres."],
    ["Маркеры", "Markers", "Marqueurs", "Marker", "Marcadores"],
    ["Подпись", "Caption", "Légende", "Bildunterschrift", "Pie de foto"],
    ["Фотография работы", "Artwork photo", "Photo de l’œuvre", "Foto des Kunstwerks", "Foto de la obra"],
    ["Фото-образец", "Reference photo", "Photo de référence", "Referenzfoto", "Foto de referencia"],
    ["Добавить на страницу", "Add to page", "Ajouter à la page", "Zur Seite hinzufügen", "Añadir a la página"],
    ["Нажми на фото, чтобы считать цвет", "Tap the photo to sample a color", "Touchez la photo pour prélever une couleur", "Tippe auf das Foto, um eine Farbe aufzunehmen", "Toca la foto para muestrear un color"],
    ["Загрузи фото, затем нажми на цвет для подбора маркеров.", "Upload a photo, then tap a color to find matching markers.", "Importez une photo, puis touchez une couleur pour trouver des marqueurs.", "Lade ein Foto hoch und tippe auf eine Farbe, um passende Marker zu finden.", "Sube una foto y toca un color para buscar marcadores similares."],
    ["Загрузка ленты…", "Loading feed…", "Chargement du fil…", "Feed wird geladen…", "Cargando feed…"],
    ["Пока нет публикаций. Стань первым!", "No posts yet. Be the first!", "Aucune publication. Soyez le premier !", "Noch keine Beiträge. Sei der Erste!", "Aún no hay publicaciones. ¡Sé el primero!"],
    ["Не удалось загрузить ленту. Попробуйте обновить.", "Could not load the feed. Try refreshing.", "Impossible de charger le fil. Réessayez.", "Feed konnte nicht geladen werden. Bitte aktualisieren.", "No se pudo cargar el feed. Prueba a actualizar."],
    ["Публикация отправлена в ленту.", "Post shared to the feed.", "Publication partagée dans le fil.", "Beitrag im Feed geteilt.", "Publicación compartida en el feed."],
    ["Не удалось опубликовать работу.", "Could not share the artwork.", "Impossible de publier l’œuvre.", "Werk konnte nicht geteilt werden.", "No se pudo publicar la obra."],
    ["Пожаловаться", "Report", "Signaler", "Melden", "Denunciar"],
    ["Жалоба отправлена. Спасибо за помощь.", "Report sent. Thank you for helping.", "Signalement envoyé. Merci de votre aide.", "Meldung gesendet. Danke für deine Hilfe.", "Denuncia enviada. Gracias por ayudar."],
    ["Не удалось отправить жалобу.", "Could not report this post.", "Impossible de signaler cette publication.", "Beitrag konnte nicht gemeldet werden.", "No se pudo denunciar esta publicación."],
    ["Комментарии", "Comments", "Commentaires", "Kommentare", "Comentarios"],
    ["Комментариев пока нет.", "No comments yet.", "Aucun commentaire pour le moment.", "Noch keine Kommentare.", "Aún no hay comentarios."],
    ["Комментарий отправлен.", "Comment added.", "Commentaire ajouté.", "Kommentar hinzugefügt.", "Comentario añadido."],
    ["Не удалось загрузить комментарии.", "Could not load comments.", "Impossible de charger les commentaires.", "Kommentare konnten nicht geladen werden.", "No se pudieron cargar los comentarios."],
    ["Не удалось отправить комментарий.", "Could not post the comment.", "Impossible d’envoyer le commentaire.", "Kommentar konnte nicht gesendet werden.", "No se pudo enviar el comentario."],
    ["Отправить", "Send", "Envoyer", "Senden", "Enviar"],
    ["Достижения", "Achievements", "Succès", "Erfolge", "Logros"],
    ["Топ-5 ходовых маркеров", "Top 5 Most Used Markers", "Top 5 des marqueurs les plus utilisés", "Top 5 meistgenutzte Marker", "Los 5 marcadores más usados"],
    ["Общее время раскрашивания", "Total coloring time", "Temps total de coloriage", "Gesamte Malzeit", "Tiempo total coloreando"],
    ["Ещё нет статистики по маркерам страниц.", "No page-marker stats yet.", "Pas encore de statistiques de marqueurs.", "Noch keine Markerstatistik.", "Aún no hay estadísticas de marcadores."],
    ["использований", "uses", "utilisations", "Verwendungen", "usos"],
    ["Старт", "Start", "Démarrer", "Start", "Iniciar"],
    ["Пауза", "Pause", "Pause", "Pause", "Pausa"],
    ["Итоговое время", "Total time", "Temps total", "Gesamtzeit", "Tiempo total"],
    ["Первый штрих", "First Stroke", "Premier trait", "Erster Strich", "Primer trazo"],
    ["1 завершённая страница", "Complete 1 page", "Terminer 1 page", "1 Seite abschließen", "Completa 1 página"],
    ["Коллекционер палитр", "Palette Collector", "Collectionneur de palettes", "Palettensammler", "Coleccionista de paletas"],
    ["100 маркеров или 2 набора", "Own 100 markers or 2 sets", "Posséder 100 marqueurs ou 2 kits", "100 Marker oder 2 Sets besitzen", "Ten 100 marcadores o 2 sets"],
    ["Мастер цвета", "Color Master", "Maître des couleurs", "Farbmeister", "Maestro del color"],
    ["5 раз используй сканер или пипетку", "Use the scanner or eyedropper 5 times", "Utiliser le scanner ou la pipette 5 fois", "Scanner oder Pipette 5-mal verwenden", "Usa el escáner o cuentagotas 5 veces"],
    ["Хранитель базы", "Database Keeper", "Gardien de la base", "Datenbankhüter", "Guardián de la base"],
    ["Опубликовать 5 страниц", "Publish 5 pages", "Publier 5 pages", "5 Seiten veröffentlichen", "Publica 5 páginas"],
    ["Марафонец", "Marathon Artist", "Marathonien", "Marathonläufer", "Artista maratonista"],
    ["Провести за раскрашиванием 10 часов", "Log 10 hours coloring", "Cumuler 10 heures de coloriage", "10 Stunden malen", "Acumula 10 horas coloreando"],
    ["Покоритель тома", "Book Conqueror", "Conquérant du tome", "Bandbezwinger", "Conquistador del tomo"],
    ["Завершить 25 страниц одной книги", "Complete 25 pages in one book", "Terminer 25 pages d’un même livre", "25 Seiten eines Buchs abschließen", "Completa 25 páginas de un libro"],
    ["Вторая жизнь", "Second Life", "Seconde vie", "Zweites Leben", "Segunda vida"],
    ["Отметить маркер как засохший", "Mark a marker as dried out", "Marquer un marqueur comme sec", "Einen Marker als eingetrocknet markieren", "Marca un marcador como seco"],
    ["Перфекционист", "Perfectionist", "Perfectionniste", "Perfektionist", "Perfeccionista"],
    ["Сохранить 5 работ в галерее", "Save 5 artworks to your gallery", "Enregistrer 5 œuvres dans la galerie", "5 Werke in der Galerie speichern", "Guarda 5 obras en la galería"],
    ["Звезда сообщества", "Community Star", "Star de la communauté", "Community-Star", "Estrella de la comunidad"],
    ["Опубликовать работу в ленте", "Share an artwork to the feed", "Publier une œuvre dans le fil", "Ein Werk im Feed teilen", "Publica una obra en el feed"],
    ["Заблокировано", "Locked", "Verrouillé", "Gesperrt", "Bloqueado"],
    ["Достижение открыто", "Achievement unlocked", "Succès débloqué", "Erfolg freigeschaltet", "Logro desbloqueado"],
    ["Работу можно опубликовать только с фотографией.", "Add a photo before sharing your artwork.", "Ajoutez une photo avant de publier votre œuvre.", "Füge vor dem Teilen ein Foto hinzu.", "Añade una foto antes de publicar tu obra."],
    ["Выбери книгу и номер страницы.", "Choose a book and page number.", "Choisissez un livre et un numéro de page.", "Wähle ein Buch und eine Seitennummer.", "Elige un libro y un número de página."],
    ["Выберите файл изображения.", "Choose an image file.", "Choisissez un fichier image.", "Wähle eine Bilddatei aus.", "Elige un archivo de imagen."],
    ["Не удалось считать цвет из фотографии.", "Could not sample a color from the photo.", "Impossible de prélever une couleur sur la photo.", "Farbe konnte nicht aus dem Foto gelesen werden.", "No se pudo muestrear un color de la foto."],
    ["Сначала загрузи фото-образец.", "Upload a reference photo first.", "Importez d’abord une photo de référence.", "Lade zuerst ein Referenzfoto hoch.", "Sube primero una foto de referencia."],
    ["Выбери книгу и допустимый номер страницы.", "Choose a book and a valid page number.", "Choisissez un livre et un numéro de page valide.", "Wähle ein Buch und eine gültige Seitennummer.", "Elige un libro y un número de página válido."],
    ["Цвет добавлен на страницу.", "Color added to the page.", "Couleur ajoutée à la page.", "Farbe zur Seite hinzugefügt.", "Color añadido a la página."],
    ["Раздел галереи", "Gallery section", "Section galerie", "Galeriebereich", "Sección de galería"],
    ["ПОДБОР ЦВЕТА", "COLOR MATCHING", "ASSOCIATION DE COULEURS", "FARBABGLEICH", "COMBINACIÓN DE COLORES"],
    ["СООБЩЕСТВО", "COMMUNITY", "COMMUNAUTÉ", "COMMUNITY", "COMUNIDAD"],
    ["Пипетка с фото", "Reference Eyedropper", "Pipette photo", "Foto-Pipette", "Cuentagotas de referencia"],
    ["Опубликовать", "Publish", "Publier", "Veröffentlichen", "Publicar"],
    ["Автор", "Artist", "Artiste", "Künstler", "Artista"],
    ["Загрузка комментариев…", "Loading comments…", "Chargement des commentaires…", "Kommentare werden geladen…", "Cargando comentarios…"],
    ["Нравится", "Like", "J’aime", "Gefällt mir", "Me gusta"],
    ["Фотография работы", "Artwork photo", "Photo de l’œuvre", "Foto des Kunstwerks", "Foto de la obra"],
    ["Не удалось поставить отметку.", "Could not update the like.", "Impossible de mettre à jour le J’aime.", "Like konnte nicht aktualisiert werden.", "No se pudo actualizar el Me gusta."],
    ["Нет маркеров в наличии для подбора.", "No owned markers are available to match.", "Aucun marqueur possédé n’est disponible.", "Keine vorhandenen Marker zum Abgleich verfügbar.", "No hay marcadores disponibles para comparar."],
    ["Не удалось добавить цвет.", "Could not add the color.", "Impossible d’ajouter la couleur.", "Farbe konnte nicht hinzugefügt werden.", "No se pudo añadir el color."],
    ["Не удалось сохранить время.", "Could not save timer progress.", "Impossible d’enregistrer le temps.", "Timer konnte nicht gespeichert werden.", "No se pudo guardar el tiempo."],
    ["Публикация отправлена, но достижение не сохранено.", "The post was shared, but its achievement could not be saved.", "Publication envoyée, mais le succès n’a pas pu être enregistré.", "Beitrag geteilt, aber der Erfolg konnte nicht gespeichert werden.", "Publicación enviada, pero no se pudo guardar el logro."],
    ["ч", "h", "h", "Std.", "h"],
    ["мин", "min", "min", "Min.", "min"],
    ["Книжный червь", "Bookworm", "Rat de bibliothèque", "Bücherwurm", "Ratón de biblioteca"],
    ["Добавить 3 книги в библиотеку.", "Add 3 books to your library.", "Ajouter 3 livres à votre bibliothèque.", "Füge 3 Bücher zur Bibliothek hinzu.", "Añade 3 libros a tu biblioteca."],
    ["Ювелир оттенков", "Shade Jeweler", "Joaillier des nuances", "Farbenjuwelier", "Joyero de tonos"],
    ["Отметить 300 маркеров как имеющиеся.", "Mark 300 markers as owned.", "Marquer 300 marqueurs comme possédés.", "Markiere 300 Marker als vorhanden.", "Marca 300 marcadores como disponibles."],
    ["Мультибренд", "Multibrand", "Multimarque", "Markenvielfalt", "Multimarca"],
    ["Иметь маркеры трёх разных брендов.", "Own markers from 3 different brands.", "Posséder des marqueurs de 3 marques différentes.", "Besitze Marker von 3 verschiedenen Marken.", "Ten marcadores de 3 marcas distintas."],
    ["Спринтер", "Sprinter", "Sprinteur", "Sprinter", "Velocista"],
    ["Завершить страницу с таймером быстрее 30 минут.", "Complete a page in under 30 minutes using the timer.", "Terminer une page en moins de 30 minutes avec le chronomètre.", "Schließe mit dem Timer eine Seite in unter 30 Minuten ab.", "Completa una página en menos de 30 minutos con el temporizador."],
    ["Ночной художник", "Night Owl", "Artiste nocturne", "Nachtkünstler", "Artista nocturno"],
    ["Завершить страницу или запустить таймер после 22:00.", "Complete a page or start the timer after 10 p.m.", "Terminer une page ou démarrer le chronomètre après 22 h.", "Schließe eine Seite ab oder starte den Timer nach 22 Uhr.", "Completa una página o inicia el temporizador después de las 22:00."],
    ["Полный том", "Full Volume", "Tome complet", "Vollständiger Band", "Tomo completo"],
    ["Завершить все страницы любой книги.", "Complete every page in any book.", "Terminer toutes les pages d’un livre.", "Schließe alle Seiten eines Buches ab.", "Completa todas las páginas de un libro."],
    ["Отметить засохший маркер и заменить его подходящим.", "Mark a marker as dry and replace it with a suitable match.", "Signaler un marqueur sec et le remplacer par une teinte adaptée.", "Markiere einen Marker als trocken und ersetze ihn durch eine passende Farbe.", "Marca un marcador como seco y sustitúyelo por un tono adecuado."],
    ["Сохранить 5 готовых работ с фото в Галерее.", "Save 5 completed artworks with photos to your gallery.", "Enregistrer 5 œuvres terminées avec photo dans la galerie.", "Speichere 5 fertige Werke mit Foto in der Galerie.", "Guarda 5 obras terminadas con foto en la galería."],
    ["Опубликовать 1 работу в ленте.", "Share 1 artwork to the community feed.", "Publier 1 œuvre dans le fil communautaire.", "Teile 1 Werk im Community-Feed.", "Publica 1 obra en el feed de la comunidad."],
    ["Душа компании", "Life of the Party", "Âme de la communauté", "Seele der Gemeinschaft", "Alma de la comunidad"],
    ["Опубликовать 3 работы в ленте сообщества.", "Share 3 artworks to the community feed.", "Publier 3 œuvres dans le fil communautaire.", "Teile 3 Werke im Community-Feed.", "Publica 3 obras en el feed de la comunidad."],
    ["Критик и друг", "Friendly Critic", "Critique bienveillant", "Freundlicher Kritiker", "Crítico amistoso"],
    ["Поставить 5 сердечек или написать комментарии в ленте.", "Like posts or comment 5 times in the feed.", "Aimer des publications ou commenter 5 fois dans le fil.", "Gib Likes oder kommentiere 5-mal im Feed.", "Da me gusta o comenta 5 veces en el feed."],
    ["Скачать резервную копию базы .json.", "Download a .json database backup.", "Télécharger une sauvegarde .json de la base.", "Lade ein .json-Datenbankbackup herunter.", "Descarga una copia de seguridad .json."],
    ["Отметить 100 маркеров как имеющиеся.", "Mark 100 markers as owned.", "Marquer 100 marqueurs comme possédés.", "Markiere 100 Marker als vorhanden.", "Marca 100 marcadores como disponibles."],
    ["Хранитель архива", "Backup Keeper", "Gardien des archives", "Archivar", "Guardián del archivo"],
    ["Уровень художника", "Artist Level", "Niveau d’artiste", "Künstlerlevel", "Nivel de artista"],
    ["Новичок палитры", "Palette Rookie", "Débutant en palettes", "Paletten-Neuling", "Novato de paleta"],
    ["Любитель оттенков", "Shade Enthusiast", "Passionné des nuances", "Farbenliebhaber", "Entusiasta de tonos"],
    ["Знаток цвета", "Color Connoisseur", "Connaisseur des couleurs", "Farbkenner", "Conocedor del color"],
    ["Мастер штриха", "Stroke Master", "Maître du trait", "Strichmeister", "Maestro del trazo"],
    ["Легенда Колориума", "Kolorium Legend", "Légende Kolorium", "Kolorium-Legende", "Leyenda de Kolorium"],
    ["Ур.", "Lv.", "Niv.", "St.", "Niv."],
    ["Следующий уровень", "Next level", "Niveau suivant", "Nächstes Level", "Siguiente nivel"],
    ["Максимальный уровень", "Maximum level", "Niveau maximum", "Höchstlevel", "Nivel máximo"],
    ["Получено ✓", "Unlocked ✓", "Obtenu ✓", "Freigeschaltet ✓", "Desbloqueado ✓"],
    ["Награда", "Reward", "Récompense", "Belohnung", "Recompensa"],
    ["Прогресс", "Progress", "Progression", "Fortschritt", "Progreso"],
    ["Опыт до следующего уровня", "Progress to next level", "Progression vers le niveau suivant", "Fortschritt zum nächsten Level", "Progreso al siguiente nivel"],
    ["Закрыть уведомление", "Dismiss notification", "Fermer la notification", "Hinweis schließen", "Cerrar aviso"],
    ["Детали достижения", "Achievement details", "Détails du succès", "Erfolgsdetails", "Detalles del logro"],
    ["Что даёт Колориум Про", "What Kolorium Pro gives you", "Les avantages de Kolorium Pro", "Das bietet Kolorium Pro", "Qué ofrece Kolorium Pro"],
    ["Неограниченное количество раскрасок вместо 2 в бесплатной версии", "Unlimited coloring books instead of 2 on Free", "Livres de coloriage illimités au lieu de 2 en version gratuite", "Unbegrenzte Malbücher statt 2 in der Gratisversion", "Libros para colorear ilimitados en vez de 2 en la versión gratuita"],
    ["Умный подбор похожих оттенков между брендами", "Smart cross-brand shade substitutes", "Correspondances intelligentes de teintes entre marques", "Intelligente Farbton-Alternativen markenübergreifend", "Sustitutos inteligentes de tonos entre marcas"],
    ["Пипетка по фотографии-образцу", "Live reference photo eyedropper", "Pipette sur photo de référence", "Pipette für Referenzfotos", "Cuentagotas en foto de referencia"],
    ["Режим рабочего стола, таймер сессии и аналитика топ-маркеров", "Desk Mode, session timer, and top-marker analytics", "Mode bureau, minuteur de session et statistiques des marqueurs favoris", "Desk-Modus, Sitzungstimer und Top-Marker-Statistik", "Modo escritorio, temporizador de sesión y analíticas de marcadores"],
    ["Значок PRO в сообществе", "PRO community badge", "Badge PRO dans la communauté", "PRO-Abzeichen in der Community", "Insignia PRO en la comunidad"],
    ["Способы получения", "Ways to get Pro", "Obtenir Pro", "Pro erhalten", "Cómo obtener Pro"],
    ["Вклад в общую базу: +30 дней", "Community contribution: +30 days", "Contribution à la base commune : +30 jours", "Beitrag zur gemeinsamen Datenbank: +30 Tage", "Contribución a la base común: +30 días"],
    ["Эпические достижения: +60 дней за 50 страниц и +180 дней за 100 страниц", "Epic milestones: +60 days at 50 pages and +180 days at 100 pages", "Étapes épiques : +60 jours à 50 pages et +180 jours à 100 pages", "Epische Meilensteine: +60 Tage bei 50 und +180 Tage bei 100 Seiten", "Hitos épicos: +60 días con 50 páginas y +180 días con 100 páginas"],
    ["Boosty, Telegram Stars или одноразовый ключ", "Boosty, Telegram Stars, or a one-time key", "Boosty, Telegram Stars ou clé à usage unique", "Boosty, Telegram Stars oder Einmalschlüssel", "Boosty, Telegram Stars o clave de un solo uso"],
    ["1 месяц", "1 month", "1 mois", "1 Monat", "1 mes"],
    ["3 месяца", "3 months", "3 mois", "3 Monate", "3 meses"],
    ["6 месяцев", "6 months", "6 mois", "6 Monate", "6 meses"],
    ["1 год", "1 year", "1 an", "1 Jahr", "1 año"],
    ["Выгода 16%", "Save 16%", "Économisez 16 %", "16 % sparen", "Ahorra 16 %"],
    ["Выгода 25%", "Save 25%", "Économisez 25 %", "25 % sparen", "Ahorra 25 %"],
    ["Выгода 38% • Хит", "Save 38% • Best Value", "Économisez 38 % • Meilleure offre", "38 % sparen • Bestes Angebot", "Ahorra 38 % • Mejor oferta"],
    ["Колориум Про • Активен", "Kolorium Pro • Active", "Kolorium Pro • Actif", "Kolorium Pro • Aktiv", "Kolorium Pro • Activo"],
    ["Колориум Про • Навсегда ♾️", "Kolorium Pro • Lifetime ♾️", "Kolorium Pro • À vie ♾️", "Kolorium Pro • Für immer ♾️", "Kolorium Pro • Para siempre ♾️"],
    ["Базовый тариф (до 2 томов)", "Free plan (up to 2 books)", "Offre gratuite (jusqu’à 2 livres)", "Gratis (bis zu 2 Bücher)", "Plan gratuito (hasta 2 libros)"],
    ["Осталось:", "Remaining:", "Restant :", "Verbleibend:", "Quedan:"],
    ["дн.", "days", "jours", "Tage", "días"],
    ["стр. до +30 дн. Про", "pages to +30 days of Pro", "pages avant +30 jours de Pro", "Seiten bis +30 Tage Pro", "páginas para +30 días de Pro"],
    ["Что даёт Про / Продлить", "Pro benefits / Extend", "Avantages Pro / Prolonger", "Pro-Vorteile / Verlängern", "Ventajas Pro / Ampliar"],
    ["Что даёт Про? ⓘ", "What does Pro offer? ⓘ", "Que propose Pro ? ⓘ", "Was bietet Pro? ⓘ", "¿Qué ofrece Pro? ⓘ"],
    ["Неверный или уже использованный ключ", "Invalid or already-used key", "Clé invalide ou déjà utilisée", "Ungültiger oder bereits verwendeter Schlüssel", "Clave no válida o ya utilizada"],
    ["Ключ принят! Колориум Про активирован.", "Key accepted! Kolorium Pro is active.", "Clé acceptée ! Kolorium Pro est activé.", "Schlüssel akzeptiert! Kolorium Pro ist aktiv.", "¡Clave aceptada! Kolorium Pro está activo."],
    ["Семейный доступ активирован навсегда.", "Family access activated for life.", "Accès familial activé à vie.", "Familienzugang dauerhaft aktiviert.", "Acceso familiar activado para siempre."],
    ["Не удалось связаться с сервером промокодов. Проверьте подключение и попробуйте ещё раз.", "Could not reach the promo server. Check your connection and try again.", "Impossible de joindre le serveur des codes promo. Vérifiez votre connexion et réessayez.", "Der Promo-Server ist nicht erreichbar. Prüfe deine Verbindung und versuche es erneut.", "No se pudo conectar con el servidor de códigos. Comprueba tu conexión e inténtalo de nuevo."],
    ["Политика конфиденциальности и правила", "Privacy Policy & Terms", "Confidentialité et conditions", "Datenschutz & Nutzungsbedingungen", "Privacidad y condiciones"],
    ["Летописец палитр", "Palette Chronicler", "Chroniqueur des palettes", "Palettenchronist", "Cronista de paletas"],
    ["Опубликовать 50 проверенных страниц в общей библиотеке. Награда: +60 дней Про сразу поверх текущей подписки.", "Publish 50 verified pages to the shared library. Reward: +60 Pro days stacked on your current subscription.", "Publier 50 pages vérifiées dans la bibliothèque commune. Récompense : +60 jours Pro ajoutés à l’abonnement actuel.", "50 geprüfte Seiten in der gemeinsamen Bibliothek veröffentlichen. Belohnung: +60 Pro-Tage zusätzlich zum aktuellen Abo.", "Publica 50 páginas verificadas en la biblioteca común. Recompensa: +60 días Pro añadidos a la suscripción actual."],
    ["Архитектор Колориума", "Kolorium Architect", "Architecte de Kolorium", "Kolorium-Architekt", "Arquitecto de Kolorium"],
    ["Опубликовать 100 проверенных страниц в общей библиотеке. Награда: +180 дней Про (6 месяцев) сразу поверх текущей подписки.", "Publish 100 verified pages to the shared library. Reward: +180 Pro days (6 months) stacked on your current subscription.", "Publier 100 pages vérifiées dans la bibliothèque commune. Récompense : +180 jours Pro (6 mois) ajoutés à l’abonnement actuel.", "100 geprüfte Seiten in der gemeinsamen Bibliothek veröffentlichen. Belohnung: +180 Pro-Tage (6 Monate) zusätzlich zum aktuellen Abo.", "Publica 100 páginas verificadas en la biblioteca común. Recompensa: +180 días Pro (6 meses) añadidos a la suscripción actual."],
    ["Политика конфиденциальности", "Privacy policy", "Politique de confidentialité", "Datenschutzerklärung", "Política de privacidad"],
    ["Правила пользовательского контента", "User content moderation rules", "Règles de modération du contenu", "Regeln zur Moderation von Inhalten", "Normas de moderación de contenido"],
    ["Получить награду за вклад", "Claim contribution reward", "Réclamer la récompense de contribution", "Beitragsbelohnung einlösen", "Reclamar recompensa por contribución"],
    ["Опубликуй ещё 5 страниц, затем дождись окончания активного Про, чтобы забрать следующую награду.", "Publish 5 more pages, then wait for active Pro to expire before claiming the next reward.", "Publiez 5 pages de plus, puis attendez la fin de Pro pour réclamer la prochaine récompense.", "Veröffentliche 5 weitere Seiten und warte nach aktivem Pro-Ablauf auf die nächste Belohnung.", "Publica 5 páginas más y espera a que termine Pro para reclamar la siguiente recompensa."],
    ["Следующая награда за вклад станет доступна после окончания активного Про.", "Your next contribution reward will be available after your current Pro expires.", "Votre prochaine récompense sera disponible après l’expiration de Pro.", "Deine nächste Beitragsbelohnung ist nach Ablauf des aktuellen Pro verfügbar.", "Tu próxima recompensa estará disponible cuando expire tu Pro actual."],
    ["Награда за эпическое достижение:", "Epic achievement reward:", "Récompense du succès épique :", "Belohnung für epischen Erfolg:", "Recompensa por logro épico:"],
    ["Награда за вклад получена: +30 дней Про.", "Contribution reward claimed: +30 Pro days.", "Récompense obtenue : +30 jours Pro.", "Beitragsbelohnung erhalten: +30 Pro-Tage.", "Recompensa obtenida: +30 días Pro."],
    ["Не удалось проверить ключ. Попробуйте позже.", "Could not verify the key. Please try again later.", "Impossible de vérifier la clé. Réessayez plus tard.", "Der Schlüssel konnte nicht geprüft werden. Bitte versuche es später erneut.", "No se pudo verificar la clave. Inténtalo más tarde."],
    ["Ключ активирован на", "Key activated for", "Clé activée pour", "Schlüssel aktiviert für", "Clave activada durante"],
    ["дней Про.", "days of Pro.", "jours de Pro.", "Tage Pro.", "días de Pro."]
  ];

  rows.forEach(function (row) {
    languages.forEach(function (language, index) {
      if (!translations[language]) translations[language] = Object.create(null);
      translations[language][row[0]] = row[index];
    });
  });

  const pricing = {
    ru: { "30": "199 ₽", "90": "499 ₽", "180": "890 ₽", "365": "1 490 ₽" },
    en: { "30": "$2.99", "90": "$7.49", "180": "$12.99", "365": "$19.99" },
    fr: { "30": "€2.99", "90": "€7.49", "180": "€12.99", "365": "€19.99" },
    de: { "30": "€2.99", "90": "€7.49", "180": "€12.99", "365": "€19.99" },
    es: { "30": "€2.99", "90": "€7.49", "180": "€12.99", "365": "€19.99" }
  };

  function supportedLanguage(language) {
    const short = String(language || "").toLowerCase().split(/[-_]/)[0];
    return languages.indexOf(short) !== -1 ? short : "en";
  }

  function readSavedLanguage() {
    try {
      return localStorage.getItem("KOLORIUM_LANG");
    } catch (error) {
      console.warn("Could not read the saved Kolorium language.", error);
      return null;
    }
  }

  function readExplicitLanguageSelection() {
    try {
      return localStorage.getItem("KOLORIUM_LANG_SELECTED") === "true";
    } catch (error) {
      console.warn("Could not read the saved Kolorium language preference.", error);
      return false;
    }
  }

  const savedLanguage = readSavedLanguage();
  let languageChosen = readExplicitLanguageSelection();
  let currentLang = languageChosen ? supportedLanguage(savedLanguage || "ru") : "ru";
  try {
    localStorage.setItem("KOLORIUM_LANG", currentLang);
  } catch (error) {
    console.warn("Could not save the initial Kolorium language.", error);
  }

  function t(value) {
    const text = String(value == null ? "" : value);
    if (Object.prototype.hasOwnProperty.call(translations[currentLang], text)) return translations[currentLang][text];
    let match = text.match(/^(\d+) \/ (\d+) стр\.$/);
    if (match) return match[1] + " / " + match[2] + " " + t("стр.");
    match = text.match(/^(\d+) шт\.$/);
    if (match) return match[1] + " " + t("шт.");
    match = text.match(/^(\d+) маркеров добавлено в наличие\.$/);
    if (match) {
      const translationsByLanguage = {
        ru: match[1] + " маркеров добавлено в наличие.",
        en: match[1] + " markers added to owned.",
        fr: match[1] + " marqueurs ajoutés à votre collection.",
        de: match[1] + " Marker als vorhanden hinzugefügt.",
        es: match[1] + " marcadores añadidos a tu colección."
      };
      return translationsByLanguage[currentLang];
    }
    match = text.match(/^Страница опубликована! Прогресс: (\d+) \/ 5 до бесплатного Про(?: · Про активен 30 дней)?$/);
    if (match) {
      const granted = text.indexOf("Про активен 30 дней") !== -1;
      const labels = {
        ru: "Страница опубликована! Прогресс: " + match[1] + " / 5 до бесплатного Про" + (granted ? " · Про активен 30 дней" : ""),
        en: "Page published! Progress: " + match[1] + " / 5 toward free Pro" + (granted ? " · Pro active for 30 days" : ""),
        fr: "Page publiée ! Progression : " + match[1] + " / 5 avant Pro gratuit" + (granted ? " · Pro actif pendant 30 jours" : ""),
        de: "Seite veröffentlicht! Fortschritt: " + match[1] + " / 5 bis Pro gratis" + (granted ? " · Pro 30 Tage aktiv" : ""),
        es: "¡Página publicada! Progreso: " + match[1] + " / 5 para obtener Pro gratis" + (granted ? " · Pro activo durante 30 días" : "")
      };
      return labels[currentLang];
    }
    match = text.match(/^Страница (\d+)$/);
    if (match) return t("Страница") + " " + match[1];
    match = text.match(/^Не удалось (.+?): (.+)$/);
    if (match) {
      const prefixes = {
        "обновить наличие": { en: "Could not update owned markers", fr: "Impossible de mettre à jour les marqueurs possédés", de: "Vorhandene Marker konnten nicht aktualisiert werden", es: "No se pudieron actualizar los marcadores disponibles" },
        "сохранить фото": { en: "Could not save photo", fr: "Impossible d’enregistrer la photo", de: "Foto konnte nicht gespeichert werden", es: "No se pudo guardar la foto" },
        "обработать фото": { en: "Could not process photo", fr: "Impossible de traiter la photo", de: "Foto konnte nicht verarbeitet werden", es: "No se pudo procesar la foto" },
        "добавить цвета": { en: "Could not add colors", fr: "Impossible d’ajouter les couleurs", de: "Farben konnten nicht hinzugefügt werden", es: "No se pudieron añadir los colores" },
        "сохранить работу": { en: "Could not save artwork", fr: "Impossible d’enregistrer l’œuvre", de: "Kunstwerk konnte nicht gespeichert werden", es: "No se pudo guardar la obra" }
      };
      const prefix = prefixes[match[1]];
      if (prefix && currentLang !== "ru") return prefix[currentLang] + ": " + match[2];
    }
    return text;
  }

  function getLocalizedBookTitle(book) {
    if (!book) return "";
    if (currentLang === "ru") return book.titleRu || book.title || book.titleIntl || "";
    return book.titleIntl || book.title || book.titleRu || "";
  }

  function getLocalizedMarkerName(marker) {
    if (!marker) return "";
    if (currentLang === "ru") return marker.name || marker.nameEn || "";
    return marker.nameEn || marker.name || "";
  }

  function formatReward(count) {
    const completed = Math.min(Number(count) || 0, 5);
    const labels = {
      ru: "Бонус за вклад: " + completed + " / 5 страниц до бесплатного месяца Колориум Про",
      en: "Contribution reward: " + completed + " / 5 pages to a free month of Kolorium Pro",
      fr: "Récompense : " + completed + " / 5 pages avant un mois gratuit de Kolorium Pro",
      de: "Beitragsbonus: " + completed + " / 5 Seiten bis zu einem kostenlosen Monat Kolorium Pro",
      es: "Recompensa: " + completed + " / 5 páginas para un mes gratis de Kolorium Pro"
    };
    return labels[currentLang];
  }

  function formatSwatchCount(count) {
    const total = Number(count) || 0;
    if (currentLang === "ru") {
      const lastTwo = total % 100;
      const last = total % 10;
      const noun = last === 1 && lastTwo !== 11 ? "цвет" :
        last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14) ? "цвета" : "цветов";
      return total + " " + noun;
    }
    const labels = { en: "colors", fr: "couleurs", de: "Farben", es: "colores" };
    return total + " " + labels[currentLang];
  }

  function formatTotalTime(seconds) {
    const total = Math.max(0, Math.floor(Number(seconds) || 0));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const labels = {
      ru: hours + " ч " + minutes + " мин",
      en: hours + " h " + minutes + " min",
      fr: hours + " h " + minutes + " min",
      de: hours + " Std. " + minutes + " Min.",
      es: hours + " h " + minutes + " min"
    };
    return labels[currentLang];
  }

  function formatUseCount(count) {
    const total = Math.max(0, Math.floor(Number(count) || 0));
    if (currentLang === "ru") {
      const lastTwo = total % 100;
      const last = total % 10;
      const noun = last === 1 && lastTwo !== 11 ? "использование" :
        last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14) ? "использования" : "использований";
      return total + " " + noun;
    }
    const labels = {
      en: total + " uses",
      fr: total + " utilisations",
      de: total + " Verwendungen",
      es: total + " usos"
    };
    return labels[currentLang];
  }

  function translateTextNode(node) {
    if (!originalText.has(node)) originalText.set(node, node.nodeValue);
    const source = originalText.get(node);
    const trimmed = source.trim();
    if (!trimmed) return;
    const translated = t(trimmed);
    const next = translated === trimmed ? source : source.replace(trimmed, translated);
    if (node.nodeValue !== next) node.nodeValue = next;
  }

  function translateAttributes(element) {
    let sources = originalAttributes.get(element);
    if (!sources) {
      sources = {};
      originalAttributes.set(element, sources);
    }
    ["placeholder", "aria-label", "title", "content", "alt"].forEach(function (attribute) {
      if (!element.hasAttribute(attribute)) return;
      if (!Object.prototype.hasOwnProperty.call(sources, attribute)) {
        sources[attribute] = element.getAttribute(attribute);
      }
      const source = sources[attribute];
      const translated = t(source);
      if (element.getAttribute(attribute) !== translated) element.setAttribute(attribute, translated);
    });
  }

  function applyTranslations(root) {
    const target = root || document;
    const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        const parent = node.parentElement;
        if (!parent || /^(SCRIPT|STYLE|TEXTAREA|INPUT)$/i.test(parent.tagName) ||
            parent.closest("[data-no-i18n]")) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    let node = walker.nextNode();
    while (node) {
      translateTextNode(node);
      node = walker.nextNode();
    }
    if (target.nodeType === Node.ELEMENT_NODE) translateAttributes(target);
    target.querySelectorAll("[placeholder], [aria-label], [title], [content], [alt]").forEach(translateAttributes);
  }

  function setLanguage(language, detected) {
    const nextLanguage = supportedLanguage(language);
    if (!detected) languageChosen = true;
    currentLang = nextLanguage;
    try {
      localStorage.setItem("KOLORIUM_LANG", nextLanguage);
      if (!detected) localStorage.setItem("KOLORIUM_LANG_SELECTED", "true");
    } catch (error) {
      console.warn("Could not save the Kolorium language.", error);
    }
    document.documentElement.lang = nextLanguage;
    applyTranslations();
    document.dispatchEvent(new CustomEvent("kolorium:language-change", { detail: { language: nextLanguage } }));
    return nextLanguage;
  }

  const observer = new MutationObserver(function (mutations) {
    mutations.forEach(function (mutation) {
      mutation.addedNodes.forEach(function (node) {
        if (node.nodeType === Node.TEXT_NODE) translateTextNode(node);
        else if (node.nodeType === Node.ELEMENT_NODE) applyTranslations(node);
      });
      if (mutation.type === "characterData") translateTextNode(mutation.target);
    });
  });
  observer.observe(document.documentElement, { childList: true, subtree: true, characterData: true });

  document.documentElement.lang = currentLang;
  window.KoloriumI18n = {
    languages: languages.slice(),
    pricing: pricing,
    t: t,
    setLanguage: setLanguage,
    applyTranslations: applyTranslations,
    getLocalizedBookTitle: getLocalizedBookTitle,
    getLocalizedMarkerName: getLocalizedMarkerName,
    formatReward: formatReward,
    formatSwatchCount: formatSwatchCount,
    formatTotalTime: formatTotalTime,
    formatUseCount: formatUseCount,
    refreshFromTelegram: function () {
      if (!languageChosen) setLanguage("ru", true);
    }
  };
  Object.defineProperty(window.KoloriumI18n, "currentLang", { get: function () { return currentLang; } });
  applyTranslations();
})();
