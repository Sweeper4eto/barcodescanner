/**
 * Code-owned What’s New checklist.
 * When shipping user-facing changes, append a new entry here (unique `key`).
 * Admin GET syncs these into the DB as Draft rows. Admin only Push / Unpublish.
 */
export type WhatsNewCatalogEntry = {
  /** Stable id. Never reuse after shipping. */
  key: string;
  titleEn: string;
  titleBg: string;
  href?: string | null;
};

export const WHATS_NEW_CATALOG: readonly WhatsNewCatalogEntry[] = [
  {
    key: "2026-09-owner-billing-page",
    titleEn:
      "Owners can open Billing on Home to see payment status and a scrollable month history.",
    titleBg:
      "Собствениците отварят „Плащания“ от Начало за статус и история по месеци (с превъртане).",
    href: "/app/billing",
  },
  {
    key: "2026-09-document-ai-admin-push",
    titleEn:
      "Admins get a push alert when document scan AI (Gemini) fails. Rate-limited so it won’t spam.",
    titleBg:
      "Админите получават push при срив на AI за сканиране на документи (Gemini). С лимит, за да няма спам.",
    href: "/admin",
  },
  {
    key: "2026-09-expiry-added-by",
    titleEn:
      "Expiry item details show who added or imported the entry (Added by).",
    titleBg:
      "В детайлите на артикул от Годност се вижда кой го е добавил или импортирал (Добавил).",
    href: "/app/expiry",
  },
  {
    key: "2026-09-expiry-search-dates",
    titleEn:
      "Expiry search also finds items by expiry or added date. Full or partial (25/09/2026, 25.09, 25…).",
    titleBg:
      "Търсенето в Годност намира и по дата на годност или добавяне. Пълна или частична (25.09.2026, 25.09, 25…).",
    href: "/app/expiry",
  },
  {
    key: "2026-09-whats-new-per-user",
    titleEn:
      "“Got it” on What’s new is saved for your account, so it won’t show again on other devices.",
    titleBg:
      "„Разбрах“ при Новости се записва за акаунта ви и няма да се показва отново на други устройства.",
  },
  {
    key: "2026-09-team-sheet-keyboard",
    titleEn:
      "Team add/edit sheet stays fully visible when the keyboard opens on mobile.",
    titleBg:
      "Листът за добавяне/редакция в Екип остава видим при отворена клавиатура на мобилен.",
    href: "/app/team",
  },
  {
    key: "2026-09-team-sheet-wizard",
    titleEn:
      "Team: list people first, then add or edit in one compact sheet (account, role, stores).",
    titleBg:
      "Екип: първо списък с хора, после добавяне/редакция в един компактен лист (акаунт, роля, обекти).",
    href: "/app/team",
  },
  {
    key: "2026-09-push-follows-language",
    titleEn:
      "Expiry alert language follows your app language when you switch EN/BG.",
    titleBg:
      "Езикът на известията за годност следва езика на приложението при смяна EN/БГ.",
  },
  {
    key: "2026-09-camera-double-tap",
    titleEn:
      "Double-tap the live camera preview to take a photo on document scan and product pictures.",
    titleBg:
      "Докоснете два пъти камерата, за да снимате при документ и при снимка на продукт.",
    href: "/app/add-document",
  },
  {
    key: "2026-09-expiry-period-days",
    titleEn: "Expiry filter is now 7 days, 14 days, 30 days, or All.",
    titleBg: "Филтърът за годност вече е 7 дни, 14 дни, 30 дни или Всички.",
    href: "/app/expiry",
  },
  {
    key: "2026-09-document-preview-two-buttons",
    titleEn:
      "Document photo preview: Back retakes, Next continues. No extra Cancel or circle button.",
    titleBg:
      "Преглед на документ: Назад за нова снимка, Напред за продължаване. Без Отказ и кръгъл бутон.",
    href: "/app/add-document",
  },
  {
    key: "2026-08-legal-pages-redesign",
    titleEn:
      "Privacy and Terms pages match the app look, with a clear Back control.",
    titleBg:
      "Страниците Поверителност и Условия са в стила на приложението, с ясен бутон Назад.",
    href: "/privacy",
  },
  {
    key: "2026-08-cart-manual-add-modal",
    titleEn: "Adding an item from cart search opens the same confirmation modal (name, photo, quantity).",
    titleBg: "Добавянето от търсене в количката отваря същия модал за потвърждение (име, снимка, количество).",
    href: "/app/buy-list",
  },
  {
    key: "2026-08-expiry-add-to-cart-modal",
    titleEn: "Add to cart from expiry uses a confirmation modal with photo, name, and quantity.",
    titleBg: "Добавянето в количка от годност е с модал: снимка, име и количество.",
    href: "/app/expiry",
  },
  {
    key: "2026-08-expiry-favourite-on-image",
    titleEn: "Favourite star on expiry cards sits on the product photo (household accounts).",
    titleBg: "Звездата за любими на картите за годност е върху снимката на продукта (домакински акаунти).",
    href: "/app/expiry",
  },
  {
    key: "2026-08-document-import-done-redesign",
    titleEn:
      "Import complete screen matches the new design (logo, stat icons, outline buttons).",
    titleBg:
      "Екранът „Импортът приключи“ следва новия дизайн (лого, икони, контурни бутони).",
    href: "/app/add-document",
  },
  {
    key: "2026-08-document-detail-match-expiry",
    titleEn:
      "Document review item details use the same layout as expiry item details.",
    titleBg:
      "Детайлите при преглед на документ вече са със същия изглед като при годност.",
    href: "/app/add-document",
  },
  {
    key: "2026-08-document-cards-match-expiry",
    titleEn:
      "Document review item cards now match the expiry list layout (without price reduction).",
    titleBg:
      "Картите при преглед на документ вече са като списъка с годност (без намаляване на цена).",
    href: "/app/add-document",
  },
  {
    key: "2026-08-document-review-redesign",
    titleEn:
      "Document review: clearer item cards, count badge, and side-by-side Retake / Add buttons.",
    titleBg:
      "Преглед на документ: по-ясни карти на артикули, брояч и бутони Повтори / Добави един до друг.",
    href: "/app/add-document",
  },
  {
    key: "2026-08-expiry-date-focus",
    titleEn:
      "Editing expiry scrolls the calendar into view so dates stay visible on small phones.",
    titleBg:
      "При редакция на годност календарът се показва на екрана. Датите остават видими и на малки телефони.",
    href: "/app/expiry",
  },
  {
    key: "2026-08-document-capture-outline",
    titleEn: "Document scan: capture button uses a viewfinder icon in a green outline circle.",
    titleBg:
      "Сканиране на документ: бутонът „Снимай“ е с икона за рамка и зелен контур.",
    href: "/app/add-document",
  },
  {
    key: "2026-08-instant-new-picture",
    titleEn:
      "New picture applies right away. Keep old picture if you change your mind.",
    titleBg:
      "Нова снимка се прилага веднага. „Запази старата снимка“, ако размислите.",
  },
  {
    key: "2026-08-document-preview-toolbar",
    titleEn:
      "Document scan: review the photo, then use Back, Next, or Cancel in one toolbar.",
    titleBg:
      "Сканиране на документ: преглед на снимката, после Назад, Напред или Отказ в една лента.",
    href: "/app/add-document",
  },
  {
    key: "2026-08-outline-action-buttons",
    titleEn:
      "Clearer buttons. Green outline to confirm, red outline to remove.",
    titleBg:
      "По-ясни бутони. Зелен контур за потвърждение, червен за премахване.",
  },
  {
    key: "2026-08-whats-new-sheet",
    titleEn:
      "You’ll see a What’s new sheet on home when we publish updates.",
    titleBg:
      "На началния екран ще виждате „Какво е новото“, когато пуснем обновления.",
  },
  {
    key: "2026-08-header-store-under-flag",
    titleEn:
      "Store name sits under the language flag (shortened with …); full name in the menu.",
    titleBg:
      "Името на магазина е под знамето за език (със … при дълго име); пълното име е в менюто.",
  },
  {
    key: "2026-09-no-picture-mint-placeholder",
    titleEn:
      "Products without a photo show a mint store illustration instead of grey “No picture” text.",
    titleBg:
      "Продуктите без снимка показват mint илюстрация на щанд вместо сив текст „Няма снимка“.",
  },
  {
    key: "2026-09-expiry-notification-settings",
    titleEn:
      "Customize expiry push alerts: reminder tiers (early + urgent), daily schedule, quiet hours, and store filter.",
    titleBg:
      "Персонализирайте push известия за годност: ранно и спешно напомняне, график, тихи часове и филтър по обект.",
    href: "/app/settings/notifications",
  },
  {
    key: "2026-09-expiry-dual-tier-times",
    titleEn:
      "Early and Urgent expiry alerts each have their own daily time. You get both when both are due.",
    titleBg:
      "Ранно и Спешно известие за годност имат отделен час всеки ден. Получавате и двете, когато са насрочени.",
    href: "/app/settings/notifications",
  },
  {
    key: "2026-09-document-scan-no-reprompt",
    titleEn:
      "Document scan on iPhone keeps the in-app camera open. No permission prompt on every new scan.",
    titleBg:
      "Сканиране на документ на iPhone остава в приложението. Без повторно питане за камера при нов скан.",
    href: "/app/add-document",
  },
  {
    key: "2026-09-notification-timezone-auto",
    titleEn:
      "Expiry alert timezone is auto-detected; pick another from the list and Save to keep it.",
    titleBg:
      "Часовата зона за известия се открива автоматично; изберете друга от списъка и Запази, за да остане.",
    href: "/app/settings/notifications",
  },
  {
    key: "2026-09-retail-no-default-location",
    titleEn:
      "Business accounts start without a location. Bottom menu stays locked until a location is assigned; home and support stay available.",
    titleBg:
      "Бизнес акаунтите започват без обект. Долното меню е заключено до назначаване на обект; началото и поддръжката остават достъпни.",
    href: "/app",
  },
  {
    key: "2026-09-register-scroll-with-keyboard",
    titleEn:
      "Registration and other forms: you can scroll to the next fields while the keyboard is open.",
    titleBg:
      "Регистрация и други форми: можете да скролвате към следващите полета докато клавиатурата е отворена.",
    href: "/register",
  },
  {
    key: "2026-09-price-reduced-by-user",
    titleEn:
      "Price reduced shows who last set the discount and when (updates if someone else changes it).",
    titleBg:
      "Намалена цена показва кой последно е задал отстъпката и кога (обновява се при промяна от друг).",
    href: "/app/expiry",
  },
  {
    key: "2026-09-action-flash-above-nav",
    titleEn:
      "Cart and expiry success messages stay pinned above the bottom menu so the list does not jump.",
    titleBg:
      "Съобщенията за успех в количката и годността остават над долното меню, за да не подскача списъкът.",
    href: "/app/buy-list",
  },
  {
    key: "2026-09-retail-default-main-location",
    titleEn:
      "New business accounts start with a Main location again. Ready to scan right after signup (rename anytime).",
    titleBg:
      "Новите бизнес акаунти отново започват с обект Main. Готови за скен веднага след регистрация (преименувайте когато искате).",
    href: "/app",
  },
  {
    key: "2026-09-expiry-bulk-remove",
    titleEn:
      "Expiry list: long-press an item to select several, then remove them together.",
    titleBg:
      "Списък с годност: задръжте артикул, за да изберете няколко и да ги премахнете заедно.",
    href: "/app/expiry",
  },
  {
    key: "2026-10-home-menu-compact",
    titleEn:
      "Home menu is more compact. Team, Billing, Support, and alerts show title only.",
    titleBg:
      "Началните менюта са по-компактни. Екип, Плащания, Поддръжка и известия са само със заглавие.",
    href: "/app",
  },
  {
    key: "2026-10-store-schedule-mvp",
    titleEn:
      "Schedule (per location): open from Team. Staff set desired hours; owners run auto or manual and finalize.",
    titleBg:
      "График (по обект): от Екип. Персоналът задава желани часове; собственикът пуска авто или ръчно и финализира.",
    href: "/app/team",
  },
  {
    key: "2026-10-schedule-access-toggle",
    titleEn:
      "Team → Schedule: Off, Private (owner only), or Everyone (shows on Home for staff).",
    titleBg:
      "Екип → График: Изкл., Само аз (само собственик) или Всички (на Начало за служители).",
    href: "/app/team",
  },
  {
    key: "2026-10-schedule-week-label-live-hours",
    titleEn:
      "Schedule: week shows start–end dates; hours update live while you drag shifts.",
    titleBg:
      "График: седмицата показва начална–крайна дата; часовете се обновяват наживо при плъзгане.",
    href: "/app/schedule",
  },
  {
    key: "2026-10-schedule-ui-tidy",
    titleEn:
      "Schedule: tighter week controls, slimmer shift sliders, and clearer save confirmation for desired hours.",
    titleBg:
      "График: по-компактна седмица, по-тънки плъзгачи и ясно потвърждение при запазване на желани часове.",
    href: "/app/schedule",
  },
  {
    key: "2026-10-schedule-duration-hm",
    titleEn:
      "Schedule durations show as hours and minutes (e.g. 3h 15m), not decimals.",
    titleBg:
      "Продължителността в графика е в часове и минути (напр. 3ч 15мин), без десетични.",
    href: "/app/schedule",
  },
  {
    key: "2026-10-schedule-day-coverage",
    titleEn:
      "Schedule shows day coverage at the top. Whether 07:00–22:00 is fully filled by staff shifts.",
    titleBg:
      "Графикът показва покритие на деня отгоре. Дали 07:00–22:00 е напълно запълнен от смените.",
    href: "/app/schedule",
  },
  {
    key: "2026-10-schedule-auto-stays-manual",
    titleEn:
      "Schedule: Automatic schedule fills the day, then stays Manual so you can adjust.",
    titleBg:
      "График: Автоматичен график запълва деня и остава Ръчно, за да можете да го коригирате.",
    href: "/app/schedule",
  },
  {
    key: "2026-10-schedule-auto-all-staff",
    titleEn:
      "Automatic schedule uses desired hours; if two desires overlap, fewer hours this month wins that slot.",
    titleBg:
      "Автоматичният график ползва желаните часове; при застъпване печели този с по-малко часове за месеца.",
    href: "/app/schedule",
  },
  {
    key: "2026-10-schedule-coverage-hint",
    titleEn:
      "Schedule day coverage is clearer, and hints when someone still needs a shift.",
    titleBg:
      "Покритието на деня в графика е по-ясно и подсказва когато някой още няма смяна.",
    href: "/app/schedule",
  },
  {
    key: "2026-10-schedule-selected-day-header",
    titleEn:
      "Schedule header shows the selected weekday and date on the left; week arrows stay on the right.",
    titleBg:
      "В заглавието на графика вляво са избраният ден и датата; стрелките за седмицата са вдясно.",
    href: "/app/schedule",
  },
  {
    key: "2026-10-team-display-name",
    titleEn:
      "Team: optional Name field for each person. Shown in the team list and schedule.",
    titleBg:
      "Екип: по желание поле Име за всеки. Показва се в списъка и в графика.",
    href: "/app/team",
  },
  {
    key: "2026-10-schedule-week-save-print",
    titleEn:
      "Schedule: save icon next to the week switches. Print or save the week as PDF (table per day).",
    titleBg:
      "График: икона за запис до седмицата. Печат или PDF на седмицата (таблица по дни).",
    href: "/app/schedule",
  },
  {
    key: "2026-10-schedule-finalize-edit",
    titleEn:
      "Schedule: Finalize locks the day; tap Edit to reopen and change shifts again.",
    titleBg:
      "График: Финализирай заключва деня; Редактирай го отваря отново за промени.",
    href: "/app/schedule",
  },
  {
    key: "2026-10-schedule-all-team-staff",
    titleEn:
      "Schedule (owners): see and assign every team member, not only staff linked to that location.",
    titleBg:
      "График (собственик): виждате и назначавате целия екип, не само служителите за обекта.",
    href: "/app/schedule",
  },
  {
    key: "2026-10-schedule-participant-toggle",
    titleEn:
      "Schedule: owners can tick people in or out per day; auto-fill skips those marked out that day.",
    titleBg:
      "График: собственикът включва/изключва хора по ден; авто ги пропуска за маркирания ден.",
    href: "/app/schedule",
  },
  {
    key: "2026-10-team-hours-this-month",
    titleEn:
      "Team → edit employee: see hours worked this month from the schedule (1st through yesterday).",
    titleBg:
      "Екип → редакция на служител: отработени часове за месеца от графика (от 1-во до вчера).",
    href: "/app/team",
  },
  {
    key: "2026-10-schedule-save-pdf-or-picture",
    titleEn:
      "Schedule save: choose PDF (print dialog) or Picture (PNG download) for the week table.",
    titleBg:
      "Запис на график: изберете PDF (печат) или Снимка (PNG) за седмичната таблица.",
    href: "/app/schedule",
  },
  {
    key: "2026-10-schedule-save-flash",
    titleEn:
      "Schedule: after saving the week as PDF or Picture, a short Saved confirmation appears.",
    titleBg:
      "График: след запис на седмицата като PDF или Снимка се показва кратко „Готово“.",
    href: "/app/schedule",
  },
  {
    key: "2026-10-android-no-phantom-scrollbar",
    titleEn:
      "Android: removed the grey side scrollbar on short screens (Home and similar).",
    titleBg:
      "Android: премахнат е сивият страничен скролер на къси екрани (Начало и подобни).",
    href: "/app",
  },
  {
    key: "2026-10-android-viewport-height-scrollbar",
    titleEn:
      "Android: short pages (login, home) no longer show a side scrollbar when nothing needs scrolling.",
    titleBg:
      "Android: късите екрани (вход, начало) вече не показват страничен скролер, когато няма какво да се скролва.",
    href: "/app",
  },
  {
    key: "2026-10-document-preview-red-within-3-days",
    titleEn:
      "Document import: lines expiring in 3 days or less (including already expired) show in red in the review list.",
    titleBg:
      "Импорт на документ: редове със срок до 3 дни или по-малко (вкл. вече изтекли) са в червено в прегледа.",
    href: "/app/add-document",
  },
  {
    key: "2026-10-document-keep-shared-godnost",
    titleEn:
      "Document import: short product names keep their expiry date even when the next line has the same date.",
    titleBg:
      "Импорт на документ: кратките имена на продукти запазват срока си, дори когато следващият ред има същата дата.",
    href: "/app/add-document",
  },
  {
    key: "2026-10-document-merge-wrapped-names",
    titleEn:
      "Document import: long product names that wrap onto two lines stay one item with their expiry date.",
    titleBg:
      "Импорт на документ: дългите имена на два реда остават един продукт със своя срок на годност.",
    href: "/app/add-document",
  },
  {
    key: "2026-10-document-keep-first-row-godnost",
    titleEn:
      "Document import: a full first product no longer loses its expiry when a later line on the page has no date.",
    titleBg:
      "Импорт на документ: пълният първи продукт вече не губи срока си, когато по-долу на страницата има ред без дата.",
    href: "/app/add-document",
  },
  {
    key: "2026-10-document-ocr-alignment-pass",
    titleEn:
      "Document import: clearer OCR reading of each row’s own quantity and expiry (fewer shifted or missing dates).",
    titleBg:
      "Импорт на документ: по-ясно разчитане на количество и срок по редове (по-малко разместени или липсващи дати).",
    href: "/app/add-document",
  },
  {
    key: "2026-10-document-duplicate-names-ok",
    titleEn:
      "Document import: the same product name on consecutive rows is kept as separate lines (own qty and date).",
    titleBg:
      "Импорт на документ: едно и също име на няколко реда остава отделни редове (собствено к-во и срок).",
    href: "/app/add-document",
  },
  {
    key: "2026-10-document-ocr-row-separator-lines",
    titleEn:
      "Document import: when a page has horizontal lines between products, those lines keep each row’s qty and expiry separate.",
    titleBg:
      "Импорт на документ: когато има хоризонтални линии между продуктите, те държат к-во и срок на правилния ред.",
    href: "/app/add-document",
  },
  {
    key: "2026-10-schedule-no-desired-hours",
    titleEn:
      "Schedule: desired hours are removed. Staff can view the week; owners still set and finalize shifts.",
    titleBg:
      "График: желаните часове са премахнати. Служителите само преглеждат седмицата; собствениците задават и финализират смените.",
    href: "/app/schedule",
  },
  {
    key: "2026-10-expiry-push-per-store",
    titleEn:
      "Expiry alerts: one notification per store, with the location name first in the title.",
    titleBg:
      "Известия за годност: отделно известие за всеки обект, с името на локацията в началото на заглавието.",
    href: "/app/settings/notifications",
  },
  {
    key: "2026-10-document-processing-keep-awake",
    titleEn:
      "Document scan: the screen stays awake while Processing is shown, so the phone is less likely to drop the wait.",
    titleBg:
      "Сканиране на документ: екранът не заспива докато тече „Обработка“, за да не се прекъсва чакането.",
    href: "/app/add-document",
  },
  {
    key: "2026-10-document-ai-try-again-5m",
    titleEn:
      "Document scan: if reading is busy, you’ll see a clear message to wait about 5 minutes and try again.",
    titleBg:
      "Сканиране на документ: ако четенето е заето, виждате ясно съобщение да изчакате около 5 минути и да опитате отново.",
    href: "/app/add-document",
  },
  {
    key: "2026-10-document-literal-names-xh-match",
    titleEn:
      "Document scan: names stay closer to the print, and x/х or гр/г quirks no longer create duplicate products as often.",
    titleBg:
      "Сканиране на документ: имената са по-близо до отпечатаното, а обърквания x/х или гр/г по-рядко правят дублирани продукти.",
    href: "/app/add-document",
  },
  {
    key: "2026-10-document-sku-leading-9",
    titleEn:
      "Document scan: if a SKU looks like it lost a leading 9 (0000…), we also check the 9… form so the same product merges.",
    titleBg:
      "Сканиране на документ: ако SKU изглежда без водеща 9 (0000…), проверяваме и варианта с 9…, за да се слее същият продукт.",
    href: "/app/add-document",
  },
  {
    key: "2026-10-schedule-picture-share-gesture",
    titleEn:
      "Schedule: Save as picture opens the share sheet reliably again on phones (no more silent fail).",
    titleBg:
      "График: „Запази като снимка“ отново отваря споделянето надеждно на телефона (без тихо отказване).",
    href: "/app/schedule",
  },
  {
    key: "2026-10-pwa-install-remind-week",
    titleEn:
      "Home screen icon: if you skip Add icon, we’ll ask again after about a week (only if it still isn’t installed).",
    titleBg:
      "Икона на началния екран: ако пропуснете „Добави икона“, ще попитаме отново след около седмица (само ако още не е добавена).",
    href: "/app",
  },
  {
    key: "2026-10-team-activity-log",
    titleEn:
      "Team: owners can open Activity log. Only your locations and your users, with search and filters.",
    titleBg:
      "Екип: собствениците отварят „Дневник на действията“. Само вашите обекти и хора, с търсене и филтри.",
    href: "/app/team/activity",
  },
  {
    key: "2026-10-business-no-default-main",
    titleEn:
      "New business signups no longer get a Main location. Contact support to add one before using the app.",
    titleBg:
      "Новите бизнес регистрации вече не получават автоматично обект Main. Свържете се с поддръжката за добавяне на обект, преди да ползвате приложението.",
    href: "/app",
  },
  {
    key: "2026-10-app-screen-keep-awake",
    titleEn:
      "Screen stays awake on Expiry list, document scan, and while the camera/scanner is open.",
    titleBg:
      "Екранът остава буден в списъка с годност, при скен на документ и докато е отворена камерата/скенерът.",
    href: "/app",
  },
  {
    key: "2026-10-remember-last-location",
    titleEn:
      "Your last selected location is remembered after logout. It’s selected again when you sign back in.",
    titleBg:
      "Последният избран обект се запомня след изход. При следващ вход отново е избран.",
    href: "/app",
  },
  {
    key: "2026-10-scan-location-confirm",
    titleEn:
      "Before document scan, confirm the location (Yes / No) so items go to the right store.",
    titleBg:
      "Преди скен на документ потвърдете обекта (Да / Не), за да отидат артикулите на правилното място.",
    href: "/app/add-document",
  },
  {
    key: "2026-10-lock-store-while-scanning",
    titleEn:
      "Location picker is locked while scanning (and after you confirm a document location) so items can’t go to the wrong store.",
    titleBg:
      "Изборът на обект е заключен по време на сканиране (и след потвърждение при документ), за да не отидат артикули на грешен обект.",
    href: "/app/scan",
  },
  {
    key: "2026-10-expiry-export-selection",
    titleEn:
      "Expiry multi-select: the scan button becomes a save icon that exports up to 20 selected items as a picture.",
    titleBg:
      "Годност, множествен избор: бутонът за скен става дискета и запазва до 20 избрани артикула като снимка.",
    href: "/app/expiry",
  },
  {
    key: "2026-10-expiry-export-saves-file",
    titleEn:
      "Expiry export saves the picture on your phone (Downloads), instead of only copying it.",
    titleBg:
      "Експортът от Годност запазва снимката на телефона (Изтегляния), вместо само да я копира.",
    href: "/app/expiry",
  },
  {
    key: "2026-10-schedule-picture-saves-file",
    titleEn:
      "Schedule “Picture” saves the week on your phone (Downloads), instead of only copying it.",
    titleBg:
      "График „Снимка“ запазва седмицата на телефона (Изтегляния), вместо само да я копира.",
    href: "/app/schedule",
  },
  {
    key: "2026-10-detail-photo-double-tap",
    titleEn:
      "Item details: double-tap a real product photo to see it larger. The no-picture art stays as it is.",
    titleBg:
      "Детайли на артикул: двойно докосване на истинска снимка я показва по-голяма. Картинката без снимка остава същата.",
    href: "/app/expiry",
  },
  {
    key: "2026-10-detail-photo-tap-zoom",
    titleEn:
      "Item details: tap a real product photo once to see it larger. Tap again or Close to dismiss.",
    titleBg:
      "Детайли на артикул: едно докосване на истинска снимка я показва по-голяма. Докоснете отново или Затвори, за да я затворите.",
    href: "/app/expiry",
  },
  {
    key: "2026-10-document-iso-date-in-printed",
    titleEn:
      "Document scan: year-first dates like 2027-02-11 are kept even when the scanner puts them in the wrong field.",
    titleBg:
      "Скан на документ: дати като 2027-02-11 (година първа) се запазват, дори когато скенерът ги сложи в грешното поле.",
    href: "/app/add-document",
  },
  {
    key: "2026-10-alerts-both-tiers-off-saves",
    titleEn:
      "Expiry alerts: turn Early and Urgent both off, then Save. Alerts disable instead of blocking save.",
    titleBg:
      "Известия за годност: изключете Ранно и Спешно и Запази. Известията се спират, вместо да блокират записа.",
    href: "/app/settings/notifications",
  },
  {
    key: "2026-10-register-household-disabled",
    titleEn:
      "Registration: Household is shown but unavailable for now. New signups are Business only.",
    titleBg:
      "Регистрация: Домакинство се вижда, но временно не може да се избере. Новите акаунти са само Бизнес.",
    href: "/register",
  },
  {
    key: "2026-10-document-multi-page-sections",
    titleEn:
      "Document scan: multi-photo review groups items by photo. Retake or Reattach one page without losing the others.",
    titleBg:
      "Скан на документ: при няколко снимки артикулите са по секции. Повтори или Прикачи само една страница, без да губите останалите.",
    href: "/app/add-document",
  },
  {
    key: "2026-10-document-ocr-edge-confirm",
    titleEn:
      "Document scan: we quickly re-check the first and last rows against the photo (up to two tries) and ask for a clearer picture if they still disagree.",
    titleBg:
      "Скан на документ: бързо сверяваме първите и последните редове със снимката (до два опита) и искаме по-ясна снимка, ако пак не съвпадат.",
    href: "/app/add-document",
  },
  {
    key: "2026-10-document-ocr-edge-confirm-removed",
    titleEn:
      "Document scan: removed the extra first/last-row photo check that often blocked scans with “clearer photo” errors.",
    titleBg:
      "Скан на документ: махнахме допълнителната проверка на първи/последни редове, която често блокираше с грешка „по-ясна снимка“.",
    href: "/app/add-document",
  },
  {
    key: "2026-10-document-page-no-date",
    titleEn:
      "Document review: each photo section has its own No date button next to Retake / Reattach (search-bar button still clears all pages).",
    titleBg:
      "Преглед на документ: всяка снимка има бутон Без дата до Повтори / Прикачи (бутонът до търсенето пак чисти всички страници).",
    href: "/app/add-document",
  },
  {
    key: "2026-10-document-server-deskew",
    titleEn:
      "Document scan: automatic photo straighten was turned off. It was slowing Retake and mis-rotating some pages.",
    titleBg:
      "Скан на документ: автоматичното изправяне на снимки е изключено. Забавяше Повтори и обръщаше някои страници грешно.",
    href: "/app/add-document",
  },
  {
    key: "2026-10-document-leave-review-confirm",
    titleEn:
      "Document review: Scan and Expiry ask before leaving so you do not lose an unfinished review by accident.",
    titleBg:
      "Преглед на документ: Скан и Годност питат преди изход, за да не загубите незавършен преглед по погрешка.",
    href: "/app/add-document",
  },
  {
    key: "2026-10-document-retake-busy-feedback",
    titleEn:
      "Document retake: Continue shows reading progress right away, and the spinner always clears when reading finishes.",
    titleBg:
      "Повторно снимане на документ: Напред веднага показва четене, и спинерът винаги изчезва когато четенето приключи.",
    href: "/app/add-document",
  },
  {
    key: "2026-10-document-import-ready-pages",
    titleEn:
      "Document review: Add items stays available after removing No date rows even if another photo is still reading.",
    titleBg:
      "Преглед на документ: Добави стоките остава активен след Без дата, дори ако друга снимка още се чете.",
    href: "/app/add-document",
  },
  {
    key: "2026-10-document-retake-no-hint",
    titleEn:
      "Document Retake: removed the hint above the camera so the capture buttons sit higher.",
    titleBg:
      "Повторно снимане на документ: махнат е текстът над камерата, за да са по-високо бутоните.",
    href: "/app/add-document",
  },
  {
    key: "2026-10-document-retake-faster-prep",
    titleEn:
      "Document Retake: photo prep before reading is much faster when you already have several pages open.",
    titleBg:
      "Повторно снимане на документ: подготовката на снимката преди четене е много по-бърза, когато вече имате няколко страници.",
    href: "/app/add-document",
  },
  {
    key: "2026-10-document-gallery-paper-crop",
    titleEn:
      "Document upload from gallery: prep now crops to the white page so table background does not waste resolution.",
    titleBg:
      "Качване на документ от галерията: подготовката изрязва белия лист, за да не се губи резолюция в масата наоколо.",
    href: "/app/add-document",
  },
  {
    key: "2026-10-document-paper-crop-keep-bottom",
    titleEn:
      "Document gallery prep keeps the full page even when phone shadow falls on any side.",
    titleBg:
      "Подготовката при качване от галерията запазва целия лист дори когато сянката от телефона пада от която и да е страна.",
    href: "/app/add-document",
  },
  {
    key: "2026-10-whats-new-dialog-scroll",
    titleEn:
      "What’s new: long update lists scroll on the phone so nothing is cut off.",
    titleBg:
      "Новости: дългите списъци с промени се превъртат на телефона и нищо не се отрязва.",
  },
  {
    key: "2026-10-expiry-member-remove-toggle",
    titleEn:
      "Team → person details: allow or block removing items from the expiry list (owners always can).",
    titleBg:
      "Екип → детайли на човек: разрешете или забранете премахване от списъка със срокове (собствениците винаги могат).",
    href: "/app/team",
  },
  {
    key: "2026-10-expiry-search-all-matches",
    titleEn:
      "Expiry search finds every matching item in the store - including ones that expire soon - even when the list is very long.",
    titleBg:
      "Търсенето в Годност намира всички съвпадащи артикули в обекта - включително тези, които изтичат скоро - дори при много дълъг списък.",
    href: "/app/expiry",
  },
  {
    key: "2026-10-expiry-bulk-select-cap",
    titleEn:
      "Expiry multi-select stops at 50 items for staff and 150 for owners. You cannot select more than you can remove at once.",
    titleBg:
      "Множественият избор в Годност спира на 50 артикула за служители и 150 за собственици. Не може да изберете повече, отколкото можете да премахнете наведнъж.",
    href: "/app/expiry",
  },
  {
    key: "2026-10-push-urgent-first",
    titleEn:
      "Notification settings: Urgent alerts are listed above Early reminders.",
    titleBg:
      "Настройки на известия: Спешните са над ранните напомняния.",
    href: "/app/settings/notifications",
  },
  {
    key: "2026-10-push-independent-day-windows",
    titleEn:
      "Expiry alerts: Urgent and Early day windows are independent. E.g. Urgent 7 days and Early 3 days both work.",
    titleBg:
      "Известия за годност: дните за Спешно и Ранно са независими. Например Спешно 7 дни и Ранно 3 дни работят заедно.",
    href: "/app/settings/notifications",
  },
  {
    key: "2026-10-document-review-multiselect",
    titleEn:
      "Document review: long-press rows to multi-select and remove several at once (same as Expiry). Lists no longer select page text while you hold.",
    titleBg:
      "Преглед на документ: задръжте ред за множествен избор и премахване на няколко наведнъж (като в Годност). Списъците вече не маркират текст при задържане.",
    href: "/app/add-document",
  },
  {
    key: "2026-10-change-password-show-hide",
    titleEn:
      "Choose a new password: show or hide what you type with the eye icon, same as login and register.",
    titleBg:
      "Избор на нова парола: покажете или скрийте въведеното с иконата око, както при вход и регистрация.",
    href: "/change-password",
  },
  {
    key: "2026-10-scan-hide-header-live",
    titleEn:
      "Document camera: the top header stays hidden while you frame and on the still with Next/Back, so those buttons stay on screen; it returns on the document review.",
    titleBg:
      "Камера за документ: горният хедър остава скрит докато кадрирате и на снимката с Напред/Назад, за да останат бутоните на екрана; връща се при прегледа на документа.",
    href: "/app/add-document",
  },
  {
    key: "2026-10-nav-retap-restarts",
    titleEn:
      "Tap Add, Document, or Expiry again while you are already there. Confirm “Start over?” to restart that screen from the beginning.",
    titleBg:
      "Докоснете отново Добави, Документ или Годност, докато сте там. Потвърдете „Отначало?“, за да рестартирате екрана.",
    href: "/app/scan",
  },
  {
    key: "2026-10-document-exit-confirms",
    titleEn:
      "Document scan: prompts only after the flow has started (still, review, page retake, or draft pages). Empty camera leaves freely; review Retake / Start over asks first.",
    titleBg:
      "Сканиране на документ: пита само след като потокът е започнал (снимка, преглед, Повтори страница или чернова). Празна камера без питане; Повтори / Отначало от прегледа пита първо.",
    href: "/app/add-document",
  },
  {
    key: "2026-10-document-retap-no-confirm-live",
    titleEn:
      "Document (Scan): re-tap restarts immediately only before anything is captured. After the flow has started, “Start over?” asks first.",
    titleBg:
      "Сканирай: повторен таб рестартира веднага само преди да има заснето. След като потокът е започнал. Първо „Отначало?“.",
    href: "/app/add-document",
  },
  {
    key: "2026-10-scan-toolbar-above-nav",
    titleEn:
      "Document camera: capture and Next/Back stay pinned just above the bottom navigation so the shutter is never cropped.",
    titleBg:
      "Камера за документ: заснемане и Напред/Назад остават закачени точно над долната навигация, за да не се отрязва бутонът за снимка.",
    href: "/app/add-document",
  },
  {
    key: "2026-10-scan-shutter-frame-camera",
    titleEn:
      "Document camera: the shutter is a thin corner frame with a camera icon inside. No filled circle.",
    titleBg:
      "Камера за документ: бутонът за снимка е тънка рамка от ъгли с икона на камера вътре. Без запълнен кръг.",
    href: "/app/add-document",
  },
  {
    key: "2026-10-document-no-scan-line",
    titleEn:
      "Document camera: no bouncing scan line. That animation is only for barcode scanning. Document framing keeps the corner guides.",
    titleBg:
      "Камера за документ: без движеща се линия. Тази анимация е само за баркод. За документ остават ъгловите водачи.",
    href: "/app/add-document",
  },
  {
    key: "2026-10-support-phone-field",
    titleEn:
      "Contact support: our phone is shown under the title, and yours is required on the form.",
    titleBg:
      "Поддръжка: телефонът ни е под заглавието, а вашият е задължителен във формата.",
    href: "/app/contact",
  },
  {
    key: "2026-10-owner-billing-reminder",
    titleEn:
      "Owners: a soft billing reminder can appear on Home when the month is still open. Not now hides it for a week; Billing has the details.",
    titleBg:
      "Собственици: на Начало може да се появи меко напомняне за плащане, когато месецът все още е отворен. Не сега го скрива за седмица; детайлите са в Плащания.",
    href: "/app/billing",
  },
  {
    key: "2026-10-billing-pay-button",
    titleEn:
      "Billing: clearer paid-up status, Pay beside this month’s amount, and a scrollable payment history.",
    titleBg:
      "Плащания: по-ясен статус „Всичко е платено“, бутон Плащане до сумата за месеца и история с превъртане.",
    href: "/app/billing",
  },
  {
    key: "2026-10-payment-soft-lock",
    titleEn:
      "If a full month is unpaid, owners are taken to Billing (and Contact); other staff see a short message and can close to sign out.",
    titleBg:
      "Ако има неплатен пълен месец, собствениците отиват в Плащания (и Поддръжка); служителите виждат кратко съобщение и със Затвори излизат от акаунта.",
    href: "/app/billing",
  },
  {
    key: "2026-10-pay-methods-page",
    titleEn:
      "Pay: see the amount due, then choose Bank Transfer or Revolut. Each opens details you can copy.",
    titleBg:
      "Плащане: виждате дължимата сума и избирате банков превод или Revolut. Всеки отваря детайли за копиране.",
    href: "/app/billing/pay",
  },
  {
    key: "2026-10-payment-reference",
    titleEn:
      "Pay: each transfer shows a unique payment reference (основание) for your account and month. Copy it into the bank transfer.",
    titleBg:
      "Плащане: при превод виждате уникално основание за вашия акаунт и месец. Копирайте го в банковия превод.",
    href: "/app/billing/pay",
  },
  {
    key: "2026-10-revolut-open-link",
    titleEn:
      "Pay with Revolut: Open in Revolut jumps straight to the payment profile; still copy amount and reference.",
    titleBg:
      "Плащане с Revolut: „Отвори в Revolut“ води към профила за плащане; сумата и основанието копирайте както досега.",
    href: "/app/billing/pay",
  },
  {
    key: "2026-10-billing-reminder-force-days",
    titleEn:
      "Owners: the soft billing reminder always returns on the 1st, 15th, and 22nd while the month is unpaid.",
    titleBg:
      "Собственици: мекото напомняне за плащане винаги се появява на 1-во, 15-о и 22-ро число, докато месецът не е платен.",
    href: "/app/billing",
  },
  {
    key: "2026-11-billing-referral-discount",
    titleEn:
      "Billing amount due subtracts €5 per referral that is an active account with active locations.",
    titleBg:
      "Дължимата сума намалява с 5 € за всяка препоръка, която е активен акаунт с активни обекти.",
    href: "/app/billing",
  },
  {
    key: "2026-11-billing-due-vs-paid",
    titleEn:
      "Billing shows Payment due while this month is unpaid; Paid up to date only after this month is paid.",
    titleBg:
      "Плащания показва „Дължимо плащане“, докато месецът не е платен; „Платено до момента“ е само след плащане за месеца.",
    href: "/app/billing",
  },
  {
    key: "2026-11-registration-code",
    titleEn:
      "Register: an 8-digit registration code from expire365 is required to create an account.",
    titleBg:
      "Регистрация: нужен е 8-цифрен код от expire365, за да създадете акаунт.",
    href: "/register",
  },
  {
    key: "2026-11-marketing-homepage-desktop",
    titleEn:
      "The public homepage is redesigned for desktop and mobile. Wider layout, clearer hero, and feature grids.",
    titleBg:
      "Публичната начална страница е преработена за десктоп и мобилен. По-широк изглед, по-ясен герой и мрежи с функции.",
    href: "/",
  },
  {
    key: "2026-11-owner-activity-revert",
    titleEn:
      "Owners can revert team inventory and list changes from Team → Activity, including multi-select.",
    titleBg:
      "Собствениците могат да отменят промени по инвентар и списък от Екип → Действия, включително с множествен избор.",
    href: "/app/team/activity",
  },
  {
    key: "2026-11-activity-revert-hint",
    titleEn:
      "Activity explains when Revert is available. Only new inventory/list actions after the update can be undone.",
    titleBg:
      "В Действия пише кога е налична „Отмени“. Само нови промени по инвентар/списък след обновяването могат да се отменят.",
    href: "/app/team/activity",
  },
  {
    key: "2026-11-revert-no-barcode-removes",
    titleEn:
      "Removing items added without a barcode can now be reverted from Team → Activity.",
    titleBg:
      "Премахване на артикули без баркод вече може да се отмени от Екип → Действия.",
    href: "/app/team/activity",
  },
  {
    key: "2026-11-home-icon-hub",
    titleEn:
      "Home uses soft gradient shortcuts. Long-press to rearrange into any of the 9 slots; drop saves.",
    titleBg:
      "Началото е с меки градиентни икони. Задръж за пренареждане във всеки от 9-те слота; пускането записва.",
    href: "/app",
  },
  {
    key: "2026-11-home-hide-bottom-nav",
    titleEn:
      "Home and other hub screens hide the bottom tabs. Expiry / Add / Cart appear after you open Expiry.",
    titleBg:
      "На Начало и другите екрани от хъба долните табове са скрити. Годност / Добави / Количка се показват след отваряне на Годност.",
    href: "/app",
  },
  {
    key: "2026-11-home-legal-footer",
    titleEn:
      "Home keeps shortcuts up top and pins Terms and Privacy to the bottom of the screen.",
    titleBg:
      "На Начало иконите остават горе, а Общи условия и Политика са закачени най-отдоло на екрана.",
    href: "/app",
  },
  {
    key: "2026-11-ticket-style-document-review",
    titleEn:
      "Document review cards match the darker ticket look. Same borders, remove control, and green multi-select.",
    titleBg:
      "Картите в прегледа на документи са в същия тъмен ticket стил. Очертания, премахни и зелен мултиселект.",
    href: "/app/add-document",
  },
  {
    key: "2026-11-header-home-link",
    titleEn:
      "Away from Home, a green home button next to the language flag returns to the shortcuts.",
    titleBg:
      "Извън Начало зелен бутон до езиковия флаг връща към преките пътища.",
    href: "/app",
  },
  {
    key: "2026-11-hub-no-cart-tile",
    titleEn:
      "Home shortcuts no longer include Cart. Open it from Expiry’s bottom tabs.",
    titleBg:
      "На Начало вече няма икона Количка. Отваря се от долните табове в Годност.",
    href: "/app",
  },
  {
    key: "2026-11-notifications-enable-toggle",
    titleEn:
      "Notifications: turn push on/off at the top of the settings screen (browser will ask permission).",
    titleBg:
      "Известия: включване/изключване на push е горе в настройките (браузърът пита за разрешение).",
    href: "/app/settings/notifications",
  },
  {
    key: "2026-11-hub-billing-tile",
    titleEn:
      "Home Payments shortcut uses a clearer banknote icon and still appears only when billing is on.",
    titleBg:
      "Иконата Плащания на Начало е по-ясна (банкнота) и се показва само когато плащанията са пуснати.",
    href: "/app/billing",
  },
  {
    key: "2026-11-hub-coming-soon-tiles",
    titleEn:
      "Home shows Analysis, Journal, Checklists, and Temperature as disabled “Soon” shortcuts.",
    titleBg:
      "На Начало има Анализ, Дневник, Чеклисти и °C дневник. Изключени с етикет „Скоро“.",
    href: "/app",
  },
  {
    key: "2026-11-hub-thermocontrol-label",
    titleEn: "Home temperature shortcut is labeled °C log (BG: °C дневник).",
    titleBg: "Иконата за температури на Начало е с име °C дневник.",
    href: "/app",
  },
  {
    key: "2026-11-hub-responsive-shell",
    titleEn:
      "Home shortcuts scale cleanly on phone, tablet, and desktop (wider on larger screens).",
    titleBg:
      "Иконите на Начало се виждат добре на телефон, таблет и компютър (по-широко на голям екран).",
    href: "/app",
  },
  {
    key: "2026-11-hub-billing-card-icon",
    titleEn: "Home Payments shortcut uses a thin credit-card outline icon.",
    titleBg: "Иконата Плащания на Начало е тънък outline на банкова карта.",
    href: "/app/billing",
  },
  {
    key: "2026-11-hub-thinner-glyphs",
    titleEn:
      "Home shortcut icons use a thinner outline and sit at about half the tile size.",
    titleBg:
      "Иконите на Начало са с по-тънък outline и около половината от плочката.",
    href: "/app",
  },
  {
    key: "2026-11-hub-swipe-over-icons",
    titleEn:
      "Home: swipe between pages works even when you start the gesture on an icon.",
    titleBg:
      "На Начало смяната на страница с жест работи и когато започнеш върху икона.",
    href: "/app",
  },
  {
    key: "2026-11-hub-no-document-tile",
    titleEn:
      "Home no longer has a Document shortcut. Open Expiry, then use Document from that flow’s tabs.",
    titleBg:
      "На Начало вече няма икона Документ. Отвори Годност и ползвай Документ от табовете там.",
    href: "/app/expiry",
  },
  {
    key: "2026-11-hub-default-slot-order",
    titleEn:
      "Home default icon order: Expiry, Team, Notifications. Support, Schedule, Payments lower on the grid; Soon tiles on page 2.",
    titleBg:
      "По подразбиране на Начало: Годност, Екип, Известия. После Поддръжка, График и Плащания; „Скоро“ иконите са на страница 2.",
    href: "/app",
  },
  {
    key: "2026-11-header-back-under-logo",
    titleEn:
      "Back chevron under the Expire365 wordmark replaces the home house icon in the header.",
    titleBg:
      "Стрелка „Назад“ под текста Expire365 вместо къщичката в хедъра.",
    href: "/app",
  },
  {
    key: "2026-11-team-settings-layout",
    titleEn:
      "Team screen is more compact: people first, schedule and activity as quiet settings rows.",
    titleBg:
      "Екип е по-компактен: хората горе, график и дневник като редове в настройки.",
    href: "/app/team",
  },
  {
    key: "2026-11-activity-log-compact",
    titleEn:
      "Activity log: back to Team, tighter filters, page numbers, and clearer multi-select cancel.",
    titleBg:
      "Дневник на действията: назад към Екип, по-компактни филтри, страници и по-ясен отказ при избор.",
    href: "/app/team/activity",
  },
  {
    key: "2026-11-activity-goods-layout",
    titleEn:
      "Activity log shows products as name + qty/expiry. Barcodes and article numbers are hidden.",
    titleBg:
      "В дневника стоките са име + кол./годност. Без баркод и артикулен номер.",
    href: "/app/team/activity",
  },
  {
    key: "2026-11-activity-expiry-cards",
    titleEn:
      "Activity log product rows use the same ticket card layout as Expiry (qty, valid-until, urgency).",
    titleBg:
      "Редовете за стоки в дневника са като картите в Годност (бр., до кога, цветна лента).",
    href: "/app/team/activity",
  },
  {
    key: "2026-11-notifications-inline-compact",
    titleEn:
      "Expiry alerts settings are compact: days and time on one row, toggle at the end. Editable even when Push isn’t on.",
    titleBg:
      "Известията са по-компактни: дни и час на един ред, превключвател в края. Редактират се и без активен Push.",
    href: "/app/settings/notifications",
  },
  {
    key: "2026-11-legal-header-back",
    titleEn:
      "Terms and Privacy use the same green back chevron under the logo as the rest of the app.",
    titleBg:
      "Общи условия и Политика за поверителност имат същата зелена стрелка „Назад“ под логото.",
    href: "/terms",
  },
  {
    key: "2026-11-expiry-write-off",
    titleEn:
      "When removing from Expiry, mark how many units are write-off (waste). Also for bulk remove.",
    titleBg:
      "При премахване от Годност маркирате колко бройки са брак. И при групово премахване.",
    href: "/app/expiry",
  },
  {
    key: "2026-11-owner-analytics",
    titleEn:
      "Owners: new Analytics screen. Missed expired, write-off trends, markdowns, team leaders, coverage gaps.",
    titleBg:
      "Собственици: нов екран Анализ. Пропуснати, брак, намаления, екип, дни без проверка.",
    href: "/app/analytics",
  },
  {
    key: "2026-11-owner-analytics-charts",
    titleEn:
      "Analytics is reorganized into clear panels with write-off charts, location bars, team tabs, and a 14-day coverage strip.",
    titleBg:
      "Анализът е преструктуриран: панели с графики за брак, обекти, екип и лента за покритие за 14 дни.",
    href: "/app/analytics",
  },
  {
    key: "2026-11-analytics-layouts-details",
    titleEn:
      "Analytics: switch Panels / Focus / Compact layouts, and tap top write-off products for detailed history.",
    titleBg:
      "Анализ: сменяш изглед Панели / Фокус / Компактно и докосваш най-бракуваните стоки за история.",
    href: "/app/analytics",
  },
  {
    key: "2026-11-hub-statistics-label",
    titleEn: "Home shortcut renamed to Statistics (was Analysis).",
    titleBg: "Иконата на Начало вече е „Статистика“ (вместо „Анализ“).",
    href: "/app",
  },
  {
    key: "2026-11-statistics-per-store",
    titleEn:
      "Statistics are per location. Switch store in the header to see that site’s numbers.",
    titleBg:
      "Статистиката е по обект. Смени магазина в хедъра, за да видиш числата за него.",
    href: "/app/analytics",
  },
  {
    key: "2026-11-statistics-owners-only",
    titleEn: "Statistics is visible only to account owners (not staff).",
    titleBg: "Статистиката се вижда само от собственици (не от персонала).",
    href: "/app",
  },
  {
    key: "2026-11-hub-safari-drag",
    titleEn:
      "Home icon rearrange works more reliably on iPhone Safari (long-press drag).",
    titleBg:
      "Пренареждането на иконите на Начало работи по-стабилно в Safari на iPhone (задръж и влачи).",
    href: "/app",
  },
  {
    key: "2026-11-hub-safari-drag-v2",
    titleEn:
      "Home rearrange on iPhone: hold is less likely to be cancelled by scroll; drag feels steadier.",
    titleBg:
      "Пренареждане на iPhone: задържането по-рядко се прекъсва от скрол; влаченето е по-стабилно.",
    href: "/app",
  },
  {
    key: "2026-11-hub-hold-feedback",
    titleEn:
      "Home icons show a clear hold cue while you press. Rearrange mode no longer waits until you lift your finger.",
    titleBg:
      "Иконите на Начало показват ясно задържане докато държиш. Режимът за пренареждане вече не чака да пуснеш пръста.",
    href: "/app",
  },
  {
    key: "2026-11-hub-page3-drop",
    titleEn:
      "Home rearrange can open the 3rd page while dragging. Drop an icon onto an empty slot to keep it there.",
    titleBg:
      "Пренареждане на Начало: докато влачиш се отваря и 3-та страница. Пусни иконата върху празен слот, за да остане там.",
    href: "/app",
  },
  {
    key: "2026-11-hub-nav-no-flicker",
    titleEn:
      "Opening screens from Home (Team and others) no longer flashes the bottom Cancel before the page content.",
    titleBg:
      "При отваряне от Начало (Екип и др.) вече не проблясва долният бутон „Отказ“ преди съдържанието на екрана.",
    href: "/app",
  },
  {
    key: "2026-11-page-spinner-center",
    titleEn:
      "Loading spinner sits in the middle of the screen when you open Team, Billing, Schedule, and similar pages.",
    titleBg:
      "Спинерът за зареждане стои по средата на екрана при отваряне на Екип, Плащания, График и подобни екрани.",
    href: "/app",
  },
  {
    key: "2026-11-ui-tokens-unify",
    titleEn:
      "App screens share the same buttons, switches, header glow, paddings, and centered loading spinner.",
    titleBg:
      "Екраните в приложението споделят едни и същи бутони, превключватели, glow в хедъра, padding и центриран спинер.",
    href: "/app",
  },
  {
    key: "2026-11-checklists-mvp",
    titleEn:
      "Checklists per location: daily/weekly/monthly or one date, favourites, mark done, and a home glow when something is due today.",
    titleBg:
      "Чеклисти по локация: ежедневни/седмични/месечни или на дата, любими, отмятане като направени и светеща икона на Начало, когато има задача за днес.",
    href: "/app/checklists",
  },
  {
    key: "2026-11-checklists-favourites-catalog",
    titleEn:
      "Checklist favourites are a searchable slider of templates. Tap to add to the working list; star list items to save templates.",
    titleBg:
      "Любимите в чеклиста са плъзгащ се ред с търсене. Докосвате шаблон, за да влезе в списъка; със ★ запазвате задача като шаблон.",
    href: "/app/checklists",
  },
  {
    key: "2026-11-checklists-weekly-monthly-period",
    titleEn:
      "Checklist weekly tasks are due anytime Mon–Sun (once that week); monthly anytime that month (once).",
    titleBg:
      "Седмичните задачи в чеклиста се изпълняват веднъж в седмицата (който и да е ден); месечните. Веднъж в месеца.",
    href: "/app/checklists",
  },
  {
    key: "2026-11-checklists-details-comment",
    titleEn:
      "Checklist tasks have Details (owner) and Comment. Staff can edit the comment only.",
    titleBg:
      "В задачите от чеклиста има Детайли (собственик) и Коментар. Служителите редактират само коментара.",
    href: "/app/checklists",
  },
  {
    key: "2026-11-document-scan-prefer-main-rear",
    titleEn:
      "Document scan prefers the main rear camera on multi-lens phones (avoids ultrawide/macro blur).",
    titleBg:
      "Сканирането на документи предпочита основната задна камера при телефони с няколко обектива (избягва ултраширока/макро).",
    href: "/app/add-document",
  },
  {
    key: "2026-11-document-prefer-ocr-name",
    titleEn:
      "Document scan keeps the product name from the photo when OCR finds one; barcode catalog name is only a fallback.",
    titleBg:
      "При сканиране на документ се показва името от снимката, ако OCR го разчете; името от баркода в каталога е само резерва.",
    href: "/app/add-document",
  },
  {
    key: "2026-11-document-extract-lot",
    titleEn:
      "Document scan can read lot/batch (Партида, Лот, Серия, Емисия, …) and save it on the expiry item.",
    titleBg:
      "Сканирането на документи разчита партида/лот (Партида, Лот, Серия, Емисия, …) и я записва към артикула.",
    href: "/app/add-document",
  },
  {
    key: "2026-11-expiry-articul-lot-copy",
    titleEn:
      "Expiry details have copy buttons next to SKU, lot, and barcode.",
    titleBg:
      "В детайлите на артикул има бутони за копиране до артикул, партида и баркод.",
    href: "/app/expiry",
  },
  {
    key: "2026-11-tablet-wider-layout",
    titleEn:
      "On tablets the app uses a wider content column so lists and forms are less phone-narrow.",
    titleBg:
      "На таблет приложението ползва по-широка колона, за да не изглеждат списъците и формите като на телефон.",
    href: "/app",
  },
  {
    key: "2026-11-checklist-comment-photo",
    titleEn:
      "Checklists: add an optional photo with the comment when you mark a task done.",
    titleBg:
      "Чеклисти: можете да добавите снимка към коментара, когато отбелязвате задача като направена.",
    href: "/app/checklists",
  },
  {
    key: "2026-11-checklist-recurrence-filters",
    titleEn:
      "Checklists: filter the list by Daily, Weekly, Monthly, or All.",
    titleBg:
      "Чеклисти: филтрирайте списъка на Дневни, Седмични, Месечни или Всички.",
    href: "/app/checklists",
  },
  {
    key: "2026-11-checklist-recurrence-badge",
    titleEn:
      "Checklists: each task and favourite shows a Daily / Weekly / Monthly badge.",
    titleBg:
      "Чеклисти: всяка задача и любима показва етикет Ежедневно / Седмично / Месечно.",
    href: "/app/checklists",
  },
  {
    key: "2026-11-checklist-recurrence-icons",
    titleEn:
      "Checklists: period icons: 1 for daily, 7 for weekly, 31 for monthly, clock for one-off.",
    titleBg:
      "Чеклисти: икони за периода: 1 за дневни, 7 за седмични, 31 за месечни, часовник за еднократни.",
    href: "/app/checklists",
  },
  {
    key: "2026-11-checklist-icon-period-labels",
    titleEn:
      "Checklists: period tile shows Daily / Weekly / Monthly (or date/time) under the calendar icon.",
    titleBg:
      "Чеклисти: в плочката под календара. Дневен / Седмичен / Месечен (или дата/час).",
    href: "/app/checklists",
  },
  {
    key: "2026-11-checklists-redesign-no-fav",
    titleEn:
      "Checklists refreshed: progress, week strip, clearer task cards. Favourites removed.",
    titleBg:
      "Чеклистите са обновени: напредък, седмица, по-ясни карти. Без любими.",
    href: "/app/checklists",
  },
  {
    key: "2026-11-schedule-week-day-strip",
    titleEn:
      "Schedule: same week changer and day dates strip as checklists.",
    titleBg:
      "График: същият сменител на седмица и лента с дни като при чеклистите.",
    href: "/app/schedule",
  },
  {
    key: "2026-11-checklist-activity-uncheck-confirm",
    titleEn:
      "Checklists: task done/undone appears in Activity; undoing a done task asks for confirmation.",
    titleBg:
      "Чеклисти: изпълнение и отмяна се виждат в Дейност; отмяна на отметната задача иска потвърждение.",
    href: "/app/checklists",
  },
  {
    key: "2026-11-checklist-owner-mark-done",
    titleEn:
      "Checklists: owners can mark tasks done from the task screen, same as staff.",
    titleBg:
      "Чеклисти: собствениците могат да отбелязват задачите като изпълнени от екрана на задачата, както персоналът.",
    href: "/app/checklists",
  },
  {
    key: "2026-11-checklist-hub-count-badge",
    titleEn:
      "Home: Tasks icon shows a count badge when tasks are due today.",
    titleBg:
      "Начало: иконата Задачи показва броя задачи за днес.",
    href: "/app",
  },
  {
    key: "2026-11-checklists-live-page1",
    titleEn:
      "Tasks are live. The icon sits on the first home screen by default.",
    titleBg:
      "Задачите са активни. Иконата е на първия екран на началото по подразбиране.",
    href: "/app/checklists",
  },
  {
    key: "2026-11-store-tasks-rename",
    titleEn: "Checklists are now called Tasks on Home and in the app.",
    titleBg: "Чеклистите вече се казват Задачи на Начало и в приложението.",
    href: "/app/checklists",
  },
  {
    key: "2026-11-document-upload-pdf-excel",
    titleEn:
      "Scan document Upload asks Picture or File. PDF, Excel, and CSV work too.",
    titleBg:
      "Качване при сканиране пита Снимка или Файл. Работят и PDF, Excel и CSV.",
    href: "/app/add-document",
  },
  {
    key: "2026-11-tasks-assignee",
    titleEn:
      "Tasks: owners can assign to Everyone or one person. Personal tasks stay private to that user.",
    titleBg:
      "Задачи: собствениците задават Всички или един човек. Личните задачи вижда само той.",
    href: "/app/checklists",
  },
  {
    key: "2026-11-tasks-period-assignee-row",
    titleEn: "Task edit: period and assignee sit side by side.",
    titleBg: "При задача: период и изпълнител са един до друг.",
    href: "/app/checklists",
  },
  {
    key: "2026-11-landing-tasks-customize-analytics",
    titleEn:
      "Landing page: Tasks, home customization, and Analytics in What you can do.",
    titleBg:
      "Начална страница: Задачи, кастомизация на екрана и Анализи в Какво можете.",
    href: "/",
  },
  {
    key: "2026-11-store-manager-role",
    titleEn:
      "Team: Store manager role. Owner-like in assigned locations only, without billing.",
    titleBg:
      "Екип: роля Управител. Като собственик само в зададените обекти, без плащания.",
    href: "/app/team",
  },
  {
    key: "2026-11-ocr-prefer-later-date",
    titleEn:
      "Document scan: when an item shows two dates, the later one is kept as expiry.",
    titleBg:
      "Скан на документ: при две дати за артикул се запазва по-късната като годност.",
    href: "/app/add-document",
  },
  {
    key: "2026-11-ocr-lot-encoded-expiry",
    titleEn:
      "Document scan: if Godnost is empty but the lot looks like a date (L11122026, L2027), that date is used.",
    titleBg:
      "Скан на документ: ако няма годност, но лотът прилича на дата (L11122026, L2027), ползва се тя.",
    href: "/app/add-document",
  },
  {
    key: "2026-11-ocr-lot-slash-date",
    titleEn:
      "Document scan: dates glued to a lot after / or \\ (e.g. L123/15.06.2027) are read when Godnost is empty.",
    titleBg:
      "Скан на документ: дата залепена към лот след / или \\ (напр. L123/15.06.2027) се чете, ако няма годност.",
    href: "/app/add-document",
  },
  {
    key: "2026-11-camera-permission-pwa-hint",
    titleEn:
      "Scan: clearer help when camera was blocked, including Android installed-app steps.",
    titleBg:
      "Скан: по-ясна помощ при блокирана камера, включително стъпки за Android приложение.",
    href: "/app/scan",
  },
  {
    key: "2026-11-ocr-compact-ddmmyy",
    titleEn:
      "Document scan: if Godnost has no dotted date, compact digits (170827 or 17082027) are used as a last resort.",
    titleBg:
      "Скан на документ: ако няма дата с точки, компактни цифри (170827 или 17082027) се ползват само като последен вариант.",
    href: "/app/add-document",
  },
  {
    key: "2026-11-expiry-export-picture-or-excel",
    titleEn:
      "Expiry export: choose Picture or Excel table for the selected items.",
    titleBg:
      "Експорт от Годност: изберете Снимка или Excel таблица за избраните артикули.",
    href: "/app/expiry",
  },
  {
    key: "2026-11-iphone-barcode-preview-fix",
    titleEn:
      "Barcode scan on iPhone: live camera preview should show instead of a black screen.",
    titleBg:
      "Скан на баркод на iPhone: прегледът на камерата трябва да се вижда вместо черен екран.",
    href: "/app/scan",
  },
  {
    key: "2026-11-iphone-barcode-canvas-mirror",
    titleEn:
      "Barcode scan on iPhone: after Allow Camera, the live preview is drawn even when Safari leaves the video black.",
    titleBg:
      "Скан на баркод на iPhone: след Allow камерата се показва дори когато Safari оставя video черен.",
    href: "/app/scan",
  },
  {
    key: "2026-11-iphone-barcode-native-preview",
    titleEn:
      "Barcode scan on iPhone uses the same live camera preview path as document scan (fixes black screen after Allow).",
    titleBg:
      "Скан на баркод на iPhone ползва същия преглед на камерата като скан на документ (оправя черен екран след Allow).",
    href: "/app/scan",
  },
  {
    key: "2026-11-expiry-excel-columns-flash",
    titleEn:
      "Expiry Excel export widens columns to fit text, and the save confirmation stays visible above Cancel/Remove.",
    titleBg:
      "Excel експорт от Годност разширява колоните по текста, а съобщението за запис остава видимо над Отказ/Премахни.",
    href: "/app/expiry",
  },
  {
    key: "2026-11-ocr-useby-before-lot",
    titleEn:
      "Document scan: Use by / Use before compact dates (DDMMYY) are preferred over lot codes when reading expiry.",
    titleBg:
      "Скан на документ: компактните дати след Използвай до / преди (ДДММГГ) имат приоритет пред партидата за годност.",
    href: "/app/add-document",
  },
  {
    key: "2026-11-ocr-paid-last-resort",
    titleEn:
      "Document scan: if Gemini is overloaded on free models, a paid backup (gemini-3.8-flash) retries automatically.",
    titleBg:
      "Скан на документ: ако безплатните Gemini модели са претоварени, автоматично се ползва платен резерв (gemini-3.8-flash).",
    href: "/app/add-document",
  },
  {
    key: "2026-11-temperature-journal",
    titleEn:
      "Temp. log on Home: daily fridge/freezer checks like Tasks, with day navigation and optional °C.",
    titleBg:
      "°C дневник на Начало: дневни проверки на хладилници/фризери като Задачи, с навигация по дни и по желание °C.",
    href: "/app/temperature",
  },
  {
    key: "2026-11-payment-lock-after-two-months",
    titleEn:
      "Billing: the app stays open after one unpaid past month; access locks only after two unpaid past months.",
    titleBg:
      "Плащания: приложението остава отворено след един неплатен минал месец; достъпът се заключва едва след два неплатени минали месеца.",
    href: "/app/billing",
  },
  {
    key: "2026-11-doc-lot-beside-expiry",
    titleEn:
      "Document scan: when a lot code sits next to a real use-by date, the calendar date is kept (lot digits are not treated as expiry).",
    titleBg:
      "Скан на документ: когато партидата е до реална дата на годност, се запазва календарната дата (цифрите от партидата не стават срок).",
    href: "/app/add-document",
  },
  {
    key: "2026-11-audit-articul-lot",
    titleEn:
      "Activity log: stock actions keep articul and lot when present, and you can search by them.",
    titleBg:
      "Дневник на активността: при складови действия се записват артикул и партида (когато ги има) и може да се търси по тях.",
    href: "/app/team/activity",
  },
  {
    key: "2026-12-doc-godnost-placeholder",
    titleEn:
      "Document scan: a lone 0/1 in the Godnost column is treated as empty (no fake dates like 31.01.2001).",
    titleBg:
      "Скан на документ: самотно 0/1 в колоната Годност се приема за празно (без измислени дати като 31.01.2001).",
    href: "/app/add-document",
  },
  {
    key: "2026-12-checklist-temp-retention-12mo",
    titleEn:
      "Checklists and temperature logs keep history for 12 months (was 6).",
    titleBg:
      "Чеклистите и температурните дневници пазят историята 12 месеца (преди беше 6).",
    href: "/app/checklists",
  },
  {
    key: "2026-12-checklist-multi-comment-photos",
    titleEn:
      "Checklist comments: add more than one photo; Add photo stays below after each shot.",
    titleBg:
      "Коментари в чеклист: може да добавяте повече от една снимка; бутонът Добави снимка остава отдолу след всяка.",
    href: "/app/checklists",
  },
  {
    key: "2026-12-temperature-hub-staff-locked",
    titleEn:
      "Temp. log: staff see a disabled Home icon until an owner or manager adds a fridge or freezer; then everyone can fill daily readings.",
    titleBg:
      "°C дневник: служителите виждат изключена икона на Начало, докато собственик или мениджър добави хладилник или фризер; след това всички попълват дневните замервания.",
    href: "/app/temperature",
  },
  {
    key: "2026-12-temperature-point-kinds-photo",
    titleEn:
      "Temp. log: pick type (fridge / display / freezer), adjust °C with steppers, and add one or more photos with the daily reading.",
    titleBg:
      "°C дневник: избирате тип (витрина / хладилник / фризер), (°C) със стрелки, а при замерване коментар и повече от една снимка.",
    href: "/app/temperature",
  },
  {
    key: "2026-12-temperature-day-calendar",
    titleEn:
      "Temp. log: open the small calendar next to the week strip to jump to any day.",
    titleBg:
      "°C дневник: малък календар до седмицата за бърз избор на конкретен ден.",
    href: "/app/temperature",
  },
  {
    key: "2026-12-register-closed-code-popup",
    titleEn:
      "Register: without a code, a popup explains invite-only signup and how to reach expire365 by phone or email.",
    titleBg:
      "Регистрация: без код се показва прозорец, че достъпът е със код, плюс телефон и имейл за expire365.",
    href: "/register",
  },
  {
    key: "2026-12-doc-godnost-do-label",
    titleEn:
      "Document scan: when a line has Годно до / best before, that date is used (not the PD or production date next to the lot).",
    titleBg:
      "Скан на документ: когато редът има Годно до, се взима тази дата (не PD / производствената до партидата).",
    href: "/app/add-document",
  },
  {
    key: "2026-12-pack-stacked-best-before",
    titleEn:
      "Document scan: stacked pack dates (production above, best before / Най-добър до below) use the best-before date.",
    titleBg:
      "Скан на документ: при две дати една под друга (производство горе, Най-добър до / best before долу) се взима срокът на годност.",
    href: "/app/add-document",
  },
  {
    key: "2026-12-location-module-settings",
    titleEn:
      "Settings: turn Schedule, Tasks, and Temp. log on or off per location (owners and managers).",
    titleBg:
      "Настройки: включвайте График, Задачи и °C дневник по локация (собственици и мениджъри).",
    href: "/app/settings",
  },
  {
    key: "2026-12-home-hub-only",
    titleEn:
      "Home is always the icon hub. The classic list menu is gone for every account.",
    titleBg:
      "Началото е винаги с иконки. Старото списъчно меню вече го няма за всички акаунти.",
    href: "/app",
  },
  {
    key: "2026-12-home-settings-icon",
    titleEn:
      "Home: owners and managers get a Settings icon for per-location modules.",
    titleBg:
      "Начало: собственици и мениджъри имат икона Настройки за модулите по локация.",
    href: "/app/settings",
  },
  {
    key: "2026-12-settings-analytics-toggle",
    titleEn:
      "Settings: turn Statistics on or off per location (same as other modules).",
    titleBg:
      "Настройки: включвайте и изключвайте Статистика по локация (като другите модули).",
    href: "/app/settings",
  },
  {
    key: "2026-12-schedule-slider-touch",
    titleEn:
      "Schedule: shift handles are easier to grab on phones (larger touch area).",
    titleBg:
      "График: плъзгачите за смяна се хващат по-лесно на телефон (по-голяма зона за допир).",
    href: "/app/schedule",
  },
  {
    key: "2026-12-schedule-day-lock",
    titleEn: "Schedule: finalized days show a lock on the weekday, not a tick.",
    titleBg: "График: финализираните дни имат катинар на деня, не тикче.",
    href: "/app/schedule",
  },
  {
    key: "2026-12-schedule-day-lock-bg",
    titleEn:
      "Schedule: the lock sits behind the date number across the whole day cell.",
    titleBg:
      "График: катинарът е фон зад числото върху цялото квадратче на деня.",
    href: "/app/schedule",
  },
  {
    key: "2026-12-schedule-board-columns",
    titleEn:
      "Schedule: stores as columns, days with +, and a popup to pick person and hours.",
    titleBg:
      "График: обектите са колони, дните са с +, а смяната се добавя с човек и часове.",
    href: "/app/schedule",
  },
  {
    key: "2026-12-schedule-live-shifts",
    titleEn:
      "Schedule: added shifts count right away. No separate finalize step.",
    titleBg:
      "График: въведените смени се броят веднага. Без отделна финализация.",
    href: "/app/schedule",
  },
  {
    key: "2026-12-schedule-export-entered",
    titleEn: "Schedule: PDF and picture export include every entered shift.",
    titleBg: "График: PDF и снимка включват всички въведени смени.",
    href: "/app/schedule",
  },
  {
    key: "2026-12-schedule-header-actions",
    titleEn:
      "Schedule: calendar and save sit next to the title; week arrows stay on their own row.",
    titleBg:
      "График: календарът и записът са до заглавието; седмицата със стрелките е на отделен ред.",
    href: "/app/schedule",
  },
  {
    key: "2026-12-schedule-multi-store-export",
    titleEn:
      "Schedule: hold a location to select several, then save PDF or picture for all of them.",
    titleBg:
      "График: задръжте обект, за да изберете няколко, после запазете PDF или снимка за всички.",
    href: "/app/schedule",
  },
  {
    key: "2026-12-schedule-add-shift-context",
    titleEn: "Schedule: add-shift popup shows the location and day.",
    titleBg: "График: в попапа за смяна се виждат обектът и денят.",
    href: "/app/schedule",
  },
  {
    key: "2026-12-schedule-day-fill-vertical",
    titleEn:
      "Schedule: day coverage is a vertical bar on the left that matches the card height.",
    titleBg:
      "График: покритието на деня е вертикална лента вляво с височината на картата.",
    href: "/app/schedule",
  },
  {
    key: "2026-12-day-calendar-viewport",
    titleEn: "Calendar picker stays fully on screen when opened from the right.",
    titleBg: "Календарът остава изцяло на екрана, когато се отвори отдясно.",
    href: "/app/schedule",
  },
  {
    key: "2026-12-schedule-day-double-tap-edit",
    titleEn:
      "Schedule: tap a day to select it everywhere; double-tap to edit and pick the person.",
    titleBg:
      "График: тап на ден го маркира във всички обекти; двоен тап отваря редакция с избор на човек.",
    href: "/app/schedule",
  },
  {
    key: "2026-12-schedule-export-store-columns",
    titleEn:
      "Schedule export: up to three locations side by side, then more on the next row.",
    titleBg:
      "Експорт на график: до три обекта едно до друго, а следващите на ред под тях.",
    href: "/app/schedule",
  },
  {
    key: "2026-12-schedule-export-board",
    titleEn:
      "Schedule export: compact day rows with colored names, Expire365 style, no legend.",
    titleBg:
      "Експорт на график: компактни дни с цветни имена в стил Expire365, без легенда.",
    href: "/app/schedule",
  },
  {
    key: "2026-12-schedule-export-day-align",
    titleEn:
      "Schedule export: Mondays, Tuesdays and the other days line up across locations on one page.",
    titleBg:
      "Експорт на график: понеделниците, вторниците и другите дни са подравнени между обектите на една страница.",
    href: "/app/schedule",
  },
  {
    key: "2026-12-schedule-export-logo",
    titleEn: "Schedule export: PDF and picture include the expire365 logo.",
    titleBg: "Експорт на график: PDF и снимка включват логото на expire365.",
    href: "/app/schedule",
  },
  {
    key: "2026-12-schedule-staff-colors",
    titleEn:
      "Schedule: each person gets a distinct name color across locations and export.",
    titleBg:
      "График: всеки човек има различен цвят на името в обектите и при експорт.",
    href: "/app/schedule",
  },
  {
    key: "2026-12-schedule-app-day-align",
    titleEn:
      "Schedule board: Mondays, Tuesdays and the other days line up across locations in the app.",
    titleBg:
      "График: понеделниците, вторниците и другите дни са подравнени между обектите и в приложението.",
    href: "/app/schedule",
  },
  {
    key: "2026-12-schedule-no-auto",
    titleEn: "Schedule: Automatic schedule was removed. Add shifts with + only.",
    titleBg: "График: Автоматичният график е премахнат. Смени се добавят само с +.",
    href: "/app/schedule",
  },
  {
    key: "2026-12-schedule-column-card",
    titleEn:
      "Schedule: each location is one column again; hold any day to highlight the whole store.",
    titleBg:
      "График: всеки обект е отново една колона; задръж който и да е ден, за да маркираш целия магазин.",
    href: "/app/schedule",
  },
  {
    key: "2026-12-schedule-see-all-stores",
    titleEn:
      "Settings → Schedule Details: choose whether everyone sees every location’s schedule (view only).",
    titleBg:
      "Настройки → Детайли за график: изберете дали всички виждат графика на всички обекти (само преглед).",
    href: "/app/settings",
  },
  {
    key: "2026-12-team-role-dropdown",
    titleEn: "Team: pick Owner, Manager, or Staff from a role dropdown when adding a user.",
    titleBg:
      "Екип: при нов потребител ролята се избира от падащо меню (Собственик, Управител, Служител).",
    href: "/app/team",
  },
  {
    key: "2026-12-schedule-manager-store-staff",
    titleEn:
      "Schedule: store managers edit only their locations and can assign only people linked to those stores.",
    titleBg:
      "График: управителят прави смени само за своите обекти и само с хора, асайнати към тях.",
    href: "/app/schedule",
  },
  {
    key: "2026-12-schedule-working-hours",
    titleEn:
      "Settings → Schedule Details: set default working hours for all locations, or custom hours per store. Fill % and shift times use that window.",
    titleBg:
      "Настройки → Детайли за график: задайте работно време по подразбиране за всички обекти или персонално за един. Запълнеността и часовете на смените следват този диапазон.",
    href: "/app/settings",
  },
  {
    key: "2026-12-schedule-shift-time-keep",
    titleEn:
      "Schedule add shift: changing the person keeps the times you typed (unless that person already has a shift). Phone entry like 0800 is accepted as 08:00.",
    titleBg:
      "График, нова смяна: смяната на човек запазва часовете, които сте писали (освен ако той вече има смяна). На телефон 0800 се приема като 08:00.",
    href: "/app/schedule",
  },
  {
    key: "2026-12-schedule-owner-see-all-center",
    titleEn:
      "Schedule: owners always see every location. A single location column is centered. Tap (i) next to settings toggles for a short explanation.",
    titleBg:
      "График: собственикът винаги вижда всички обекти. При един обект колоната е центрирана. До тогълите в Настройки има (i) с кратко обяснение.",
    href: "/app/schedule",
  },
  {
    key: "2026-12-schedule-shift-type-hierarchy",
    titleEn:
      "Schedule board: weekdays and times read clearer; staff names are smaller with softer colors.",
    titleBg:
      "График: дните и часовете се четат по-ясно; имената са по-малки и с по-меки цветове.",
    href: "/app/schedule",
  },
  {
    key: "2026-12-temperature-name-kind-icons",
    titleEn:
      "Temp. log: name each fridge, freezer, or display; the type only changes the icon.",
    titleBg:
      "°C дневник: дайте наименование на витрина, хладилник или фризер; типът сменя само иконката.",
    href: "/app/temperature",
  },
  {
    key: "2026-12-temperature-save-reading",
    titleEn:
      "Temp. log: Save keeps the °C you entered for that day. The temperature field text is no longer cut off.",
    titleBg:
      "°C дневник: Запази записва въведената температура за деня. Текстът в полето за °C вече не се отрязва.",
    href: "/app/temperature",
  },
  {
    key: "2026-12-temperature-hot-other-kinds",
    titleEn:
      "Temp. log: new types Hot display and Other, each with its own icon.",
    titleBg:
      "°C дневник: нови типове Топла витрина и Друго, всеки със своя иконка.",
    href: "/app/temperature",
  },
  {
    key: "2026-12-ocr-godnost-year-vs-lot",
    titleEn:
      "Document scan: Godnost year is not rewritten from lot digits. Suspicious Godnost-before-lot cases alert admins to check.",
    titleBg:
      "Скан на документ: годината на годност не се пренаписва от цифри в партидата. При съмнителни случаи админът получава сигнал да провери.",
    href: "/app/add-document",
  },
  {
    key: "2026-12-ocr-expired-second-pass",
    titleEn:
      "Document scan: if any line looks already expired, those lines get a second OCR check before you review.",
    titleBg:
      "Скан на документ: ако някой ред изглежда вече изтекъл, тези редове минават втори OCR преглед преди вашия review.",
    href: "/app/add-document",
  },
  {
    key: "2026-12-temp-hot-display-celsius-range",
    titleEn:
      "Temp. log: hot display readings can go above 40 °C (up to 120 °C), so 60-75 °C bands work.",
    titleBg:
      "°C дневник: за топла витрина температурата може да е над 40 °C (до 120 °C), така че диапазон 60-75 °C работи.",
    href: "/app/temperature",
  },
  {
    key: "2026-12-ocr-alert-no-lot-compare",
    titleEn:
      "Document scan alerts only for expiry more than 1 month past. Lot codes are not compared to Godnost.",
    titleBg:
      "Алармите при скан на документ са само при годност изтекла преди повече от 1 месец. Партидата не се сравнява с годността.",
    href: "/app/add-document",
  },
  {
    key: "2026-12-ocr-srok-partida-yyyyymmdd",
    titleEn:
      "Document scan: combined expiry+batch cells follow the table header, or the same date-vs-lot format across all rows on the page.",
    titleBg:
      "Скан на документ: комбинирани клетки срок+партида следват заглавието на таблицата или един и същ формат дата-срещу-партида във всички редове на страницата.",
    href: "/app/add-document",
  },
  {
    key: "2026-12-ocr-prompt-minifier-fix",
    titleEn:
      "Document scan OCR stays reliable after the first request (server prompt no longer gets wiped).",
    titleBg:
      "Сканът на документи остава стабилен след първата заявка (сървърният OCR prompt вече не се затрива).",
    href: "/app/add-document",
  },
  {
    key: "2026-12-team-open-own-profile",
    titleEn:
      "Team: tap your own profile to see hours worked this month and edit your details.",
    titleBg:
      "Екип: докоснете своя профил за отработени часове този месец и редакция на данните.",
    href: "/app/team",
  },
  {
    key: "2026-12-team-hours-projected-history",
    titleEn:
      "Team: this month shows worked hours plus the schedule forecast, with worked hours for previous months.",
    titleBg:
      "Екип: за този месец се виждат отработените часове и прогнозата по графика, плюс отработените часове за предходните месеци.",
    href: "/app/team",
  },
  {
    key: "2026-12-schedule-audit-log",
    titleEn:
      "Team Activity now records schedule changes: shifts, who is on a day, and schedule settings.",
    titleBg:
      "В Активност на Екип се записват промените по графика: смени, кой е на смяна за деня и настройките на графика.",
    href: "/app/team/activity",
  },
  {
    key: "2026-12-ocr-godnost-same-as-lot",
    titleEn:
      "Document scan: a printed expiry is kept even when the lot code encodes the same day.",
    titleBg:
      "Скан на документ: отпечатаната годност се запазва и когато партидата съдържа същата дата.",
    href: "/app/add-document",
  },
  {
    key: "2026-12-schedule-see-all-account",
    titleEn:
      "Schedule: Show all locations now covers every location on the account.",
    titleBg:
      "График: Да се виждат всички обекти вече важи за всички обекти в акаунта.",
    href: "/app/schedule",
  },
  {
    key: "2026-12-ocr-same-sku-own-expiry",
    titleEn:
      "Document scan: two lines with the same SKU keep their own expiry dates.",
    titleBg:
      "Скан на документ: два реда с едно и също SKU пазят всяка своя годност.",
    href: "/app/add-document",
  },
  {
    key: "2026-12-ocr-full-document-recheck",
    titleEn:
      "Document scan: an expired date rechecks the whole page, and a third read is used only when it matches one of the first two.",
    titleBg:
      "Скан на документ: при изтекла дата се проверява цялата страница, а трето четене се ползва само ако съвпада с едно от първите две.",
    href: "/app/add-document",
  },
  {
    key: "2026-12-ocr-iso-godnost-over-lot-date",
    titleEn:
      "Document scan: a printed expiry is kept when the lot line also shows a different date.",
    titleBg:
      "Скан на документ: отпечатаната годност се пази, когато на реда с партидата има и друга дата.",
    href: "/app/add-document",
  },
  {
    key: "2026-12-settings-module-locations",
    titleEn:
      "Settings: Checklists, Temperature, and Statistics turn on for every location. Open Details to turn one location off, then on again later.",
    titleBg:
      "Настройки: Чеклисти, Температурен дневник и Статистика се пускат за всички обекти. От Детайли изключвате обект и после го пускате отново.",
    href: "/app/settings",
  },
  {
    key: "2026-12-settings-module-locations-all",
    titleEn:
      "Settings Details: All turns every location on or off. Unchecking one location turns All off. Turning the last one back on turns All on again.",
    titleBg:
      "Детайли в Настройки: Всички пуска или спира всеки обект. Ако махнете един обект, Всички се изключва. Ако пуснете и последния, Всички се включва отново.",
    href: "/app/settings",
  },
  {
    key: "2026-12-task-kinds",
    titleEn:
      "Tasks now have a type: General, Personal hygiene, Store hygiene, or Training. Each type has its own icon.",
    titleBg:
      "Задачите вече имат тип: Общи, Лична хигиена, Хигиена магазин или Обучения. Всеки тип има своя икона.",
    href: "/app/checklists",
  },
  {
    key: "2026-12-task-kind-icons",
    titleEn:
      "General tasks keep the period icons. Personal hygiene, Store hygiene, and Training now have their own icons and colors.",
    titleBg:
      "Общите задачи запазват иконите за периода. Лична хигиена, Хигиена магазин и Обучения вече имат свои икони и цветове.",
    href: "/app/checklists",
  },
  {
    key: "2026-12-task-templates",
    titleEn:
      "Tasks: save a task as a template, then pick that template when you add a task for the next person.",
    titleBg:
      "Задачи: запазете задача като шаблон и после го изберете, когато добавяте задача за следващия човек.",
    href: "/app/checklists",
  },
  {
    key: "2026-12-task-once-trainer",
    titleEn:
      "Tasks: Training tasks have a Trainer field for the person or company who trains.",
    titleBg:
      "Задачи: при обучения има поле Обучител за името на човека или фирмата, която обучава.",
    href: "/app/checklists",
  },
  {
    key: "2026-12-task-on-date-anytime",
    titleEn:
      "Tasks: On a date is for one specific day. Once is a task you complete a single time, on any day.",
    titleBg:
      "Задачи: На дата е за конкретен ден. Еднократно е задача, която се прави само веднъж, без значение кога.",
    href: "/app/checklists",
  },
  {
    key: "2026-12-health-books",
    titleEn:
      "Health books: owners and managers can turn the module on in Settings, then track expiry dates from a new Home icon.",
    titleBg:
      "Здравни книжки: собственици и мениджъри пускат модула от Настройки и следят сроковете от нова икона на Начало.",
    href: "/app/health-books",
  },
  {
    key: "2026-12-health-books-icon",
    titleEn:
      "The Health books Home icon is now a booklet with a person on the cover.",
    titleBg:
      "Иконата Здр. книжки на Начало вече е книжка с човече върху нея.",
    href: "/app",
  },
  {
    key: "2026-12-health-books-calendar",
    titleEn:
      "Health books use the same expiry calendar as products, with day, month, and year.",
    titleBg:
      "Здравните книжки ползват същия календар като стоките, с ден, месец и година.",
    href: "/app/health-books",
  },
  {
    key: "2026-12-health-books-cards",
    titleEn:
      "Health books now use the same cards as the expiry list, with name, location, expiry date, and days left.",
    titleBg:
      "Здравните книжки вече са в същите карти като списъка с годност, с име, обект, дата на изтичане и оставащи дни.",
    href: "/app/health-books",
  },
  {
    key: "2026-12-health-books-add",
    titleEn:
      "Health books start empty. Add picks a team member from a list or a person without an account, with one Name field.",
    titleBg:
      "Здравните книжки започват празни. Добави избира човек от екипа от списък или човек без акаунт, с едно поле Име.",
    href: "/app/health-books",
  },
  {
    key: "2026-12-health-books-name",
    titleEn:
      "Health books take a team member's Name. Username is used only when Name is empty. People without an account still get a typed Name.",
    titleBg:
      "Здравните книжки взимат Името на човек от екипа. Потребителското име се ползва само ако няма Име. За човек без акаунт Име се въвежда.",
    href: "/app/health-books",
  },
  {
    key: "2026-12-health-books-save",
    titleEn:
      "Add health book keeps Save off until Name and date are filled. A past date shows a warning. Cards show locations on one line.",
    titleBg:
      "Добави книжка държи Запази изключен, докато Име и дата не са попълнени. Минала дата показва предупреждение. Картите показват обектите на един ред.",
    href: "/app/health-books",
  },
  {
    key: "2026-12-health-books-edit-name",
    titleEn:
      "A health book copies the team member Name, then the book Name can be edited on its own.",
    titleBg:
      "Здравната книжка копира Името на човека от екипа. После Името на книжката може да се редактира самостоятелно.",
    href: "/app/health-books",
  },
  {
    key: "2026-12-health-books-employee-label",
    titleEn:
      "Add health book now lists Employee without an account.",
    titleBg:
      "В Добави книжка опцията вече е Служител без акаунт.",
    href: "/app/health-books",
  },
  {
    key: "2026-12-health-books-clear-scroll",
    titleEn:
      "On Add health book, Clear stays fully visible beside the date.",
    titleBg:
      "В Добави книжка Изчисти остава изцяло видимо до датата.",
    href: "/app/health-books",
  },
  {
    key: "2026-12-health-books-scroll-fade",
    titleEn:
      "A long health books list fades at the bottom while more people remain below.",
    titleBg:
      "Дългият списък със здравни книжки се замъглява отдолу, докато има още хора надолу.",
    href: "/app/health-books",
  },
  {
    key: "2026-12-hub-scroll-fade",
    titleEn:
      "Screens without the expiry footer fade at the bottom while more content remains below.",
    titleBg:
      "Екраните без футър на Годност се замъгляват отдолу, докато има още съдържание надолу.",
    href: "/app/settings",
  },
  {
    key: "2026-12-health-book-notify",
    titleEn:
      "Owners and managers can set how many days before a health book expires to get a reminder.",
    titleBg:
      "Собственици и мениджъри могат да изберат колко дни преди изтичане на здравна книжка да получат напомняне.",
    href: "/app/settings/notifications",
  },
  {
    key: "2026-12-task-filter-dropdowns",
    titleEn:
      "Task period and type filters are two dropdowns side by side, both set to All by default.",
    titleBg:
      "Филтрите за период и тип в Задачи са два падащи списъка един до друг и по подразбиране са Всички.",
    href: "/app/checklists",
  },
  {
    key: "2026-12-faster-stored-photos",
    titleEn: "Product and task photos open faster.",
    titleBg: "Снимките на артикули и задачи се отварят по-бързо.",
    href: "/app/expiry",
  },
  {
    key: "2026-12-health-books-name-focus",
    titleEn:
      "On Add or Edit health book, the field you type stays visible above the keyboard.",
    titleBg:
      "В Добави или Редакция на здравна книжка полето, в което пишете, остава видимо над клавиатурата.",
    href: "/app/health-books",
  },
  {
    key: "2026-12-incoming-consent",
    titleEn:
      "Turning on Incoming control asks the owner to agree that goods-receipt copies stay on our server.",
    titleBg:
      "При пускане на Входящ контрол собственикът трябва да се съгласи, че копия от стоковите разписки се пазят на нашия сървър.",
    href: "/app/settings",
  },
  {
    key: "2026-12-incoming-journal",
    titleEn:
      "Incoming control keeps each scanned page, lists documents by day, and links them to expiry items.",
    titleBg:
      "Входящият контрол пази всяка сканирана страница, показва документите по дни и ги връзва към артикулите в Годност.",
    href: "/app/incoming",
  },
  {
    key: "2026-12-incoming-replaces-journal",
    titleEn:
      "Home no longer shows the disabled Journal tile. Incoming control is the working journal.",
    titleBg:
      "На Начало вече няма изключена плочка Дневник. Входящият контрол е работещият дневник.",
    href: "/app",
  },
  {
    key: "2026-12-incoming-manual-document",
    titleEn:
      "Incoming control can add a document for a day without linking it to an expiry item.",
    titleBg:
      "Във входящ контрол може да се добави документ за ден, без да се връзва към артикул в Годност.",
    href: "/app/incoming",
  },
  {
    key: "2026-12-incoming-document-preview",
    titleEn:
      "Incoming document details show the page photo. Tap it to open, and Save confirms when changes are stored.",
    titleBg:
      "В детайла на входящ документ се вижда снимката на страницата. Натискане я отваря, а Запази потвърждава записа.",
    href: "/app/incoming",
  },
  {
    key: "2026-12-incoming-manual-ocr-double-tap",
    titleEn:
      "A manually added Incoming document fills supplier and document fields from the page. Double-tap the camera to take a comment photo.",
    titleBg:
      "Ръчно добавен входящ документ попълва доставчик и данни от страницата. Докоснете два пъти камерата, за да снимате към коментара.",
    href: "/app/incoming",
  },
  {
    key: "2026-12-incoming-search-delete",
    titleEn:
      "Incoming control can search every day by supplier or product, and delete documents one by one or with multi-select.",
    titleBg:
      "Във входящ контрол може да се търси във всички дни по доставчик или стока и да се трият документи поотделно или с мултиселекция.",
    href: "/app/incoming",
  },
  {
    key: "2026-12-incoming-audit-restore",
    titleEn:
      "Incoming control actions appear in Activity. A deleted document can be restored there for 3 months.",
    titleBg:
      "Действията във входящ контрол се виждат в Активност. Изтрит документ може да се върне оттам до 3 месеца.",
    href: "/app/team/activity",
  },
  {
    key: "2026-12-document-bulk-expiry",
    titleEn:
      "Document review: Set date replaces Reattach. It stays off until none of the recognized items have an expiry, then one calendar date fills every row.",
    titleBg:
      "Преглед на документ: Сложи дата заменя Прикачи. Бутонът е изключен, докато нито една разпозната стока няма срок, после една дата от календара попълва всички редове.",
    href: "/app/add-document",
  },
  {
    key: "2026-12-document-first-row-expiry",
    titleEn:
      "Document scan uses the table lines to read the first product expiry from its own row, and leaves the date empty when that row has none.",
    titleBg:
      "Сканирането ползва линиите на таблицата, за да вземе срока на първата стока от нейния ред, и оставя датата празна, ако на реда няма срок.",
    href: "/app/add-document",
  },
  {
    key: "2026-12-hub-incoming-health-icons",
    titleEn:
      "Home icons for Incoming and Health books now match the size of the other hub icons.",
    titleBg:
      "Иконите за Входящ и Здр. книжки на Начало вече са със същия размер като останалите.",
    href: "/app",
  },
  {
    key: "2026-12-document-date-for-all",
    titleEn:
      "Document review: Shared expiry replaces Set date. After you confirm, a short message shows the date and how many items got it.",
    titleBg:
      "Преглед на документ: Общ срок заменя Сложи дата. След потвърждение кратко съобщение показва датата и колко стоки я получиха.",
    href: "/app/add-document",
  },
  {
    key: "2026-12-incoming-staff-no-delete",
    titleEn:
      "Staff can add incoming-control documents. Only the owner and store managers can delete them.",
    titleBg:
      "Служителите могат да добавят документи във входящия контрол. Триенето е само за собственика и управителите.",
    href: "/app/incoming",
  },
  {
    key: "2026-12-incoming-week-download",
    titleEn:
      "Incoming control: the week is centered, and you can select one or more documents to download the photo.",
    titleBg:
      "Входящ контрол: седмицата е центрирана, а избран документ или няколко се свалят като снимка.",
    href: "/app/incoming",
  },
  {
    key: "2026-12-health-books-card-icon",
    titleEn:
      "Health book cards now show the same booklet icon tile as the other list cards.",
    titleBg:
      "Картите за здравни книжки вече имат същата плочка с иконка като другите списъци.",
    href: "/app/health-books",
  },
  {
    key: "2026-12-settings-incoming-active-icon",
    titleEn:
      "Settings Active shows the Incoming control icon, wrapping to the next row when the first row is full.",
    titleBg:
      "В Настройки, Активни вече показва иконата за Входящ контрол. Ако редът е пълен, тя минава на следващия.",
    href: "/app/settings",
  },
  {
    key: "2026-12-expiry-incoming-standard-cards",
    titleEn:
      "Incoming documents opened from an expiry item now use the same cards, with the photo, date, and name.",
    titleBg:
      "Документите от входящ контрол към стока вече са със стандартните карти: снимка, дата и име.",
    href: "/app/expiry",
  },
  {
    key: "2026-12-hub-icons-same-size",
    titleEn:
      "Home icons now use the same drawing size, so the tiles look even.",
    titleBg:
      "Иконите на Начало вече са с еднакъв размер на рисунката, за да изглеждат равномерно.",
    href: "/app",
  },
  {
    key: "2026-12-hub-health-books-one-line",
    titleEn:
      "On Home, the Health books label now stays on one line.",
    titleBg:
      "На Начало етикетът на здравните книжки вече стои на един ред.",
    href: "/app",
  },
  {
    key: "2026-12-card-icons-same-size",
    titleEn:
      "List cards now use the same icon size on the same square tile.",
    titleBg:
      "Картите в списъците вече ползват еднакъв размер на иконата в същата квадратна плочка.",
    href: "/app/expiry",
  },
  {
    key: "2026-12-card-icon-mint-border",
    titleEn:
      "Health books, temperature, and incoming file tiles now use the same mint border as expiry cards.",
    titleBg:
      "Плочките на здравните книжки, температурите и файловете от входящия контрол вече ползват същия ментов кант като картите за годност.",
    href: "/app/health-books",
  },
  {
    key: "2026-12-temp-hot-display-last",
    titleEn:
      "Temp. log: Hot display is listed after the cold types, just above Other.",
    titleBg:
      "°C дневник: Топла витрина е след студените типове, точно над Друго.",
    href: "/app/temperature",
  },
  {
    key: "2026-12-detail-sheets-consistent",
    titleEn:
      "Add and edit screens for records now share the same full-page layout, with Cancel then Save.",
    titleBg:
      "Екраните за добавяне и редакция на записи вече са с еднакъв цял екран, с Отказ и после Запази.",
    href: "/app/health-books",
  },
  {
    key: "2026-12-save-needs-fields-or-change",
    titleEn:
      "Save stays off on a new record until the required fields are filled, and on edit until something changes. Saving then closes the form.",
    titleBg:
      "Запази стои неактивен при нов запис, докато не се попълнят нужните полета, и при редакция докато няма промяна. След запис формата се затваря.",
    href: "/app/temperature",
  },
  {
    key: "2026-12-ddd-treatments",
    titleEn:
      "Owners and managers can turn on DDD, add the next visit, upload protocol photos, and mark a visit as passed.",
    titleBg:
      "Собственици и мениджъри могат да пуснат ДДД, да добавят следващото посещение, да качат снимки на протоколи и да маркират обработката като преминала.",
    href: "/app/ddd",
  },
  {
    key: "2026-12-regulatory-inspector-pack",
    titleEn:
      "Owners can create a Regulatory user. That user opens only Regulatory, the monthly inspector pack.",
    titleBg:
      "Собствениците могат да създадат потребител Регулаторен. Той отваря само Регулаторен, месечния пакет за инспектор.",
    href: "/app/regulatory",
  },
  {
    key: "2026-12-team-disable-user",
    titleEn:
      "Owners and managers can disable a team user without deleting them. Disabled users stay on the list and cannot log in until they are enabled again.",
    titleBg:
      "Собственици и управители могат да деактивират човек от екипа, без да го изтриват. Деактивираният остава в списъка и не може да влезе, докато не бъде активиран отново.",
    href: "/app/team",
  },
  {
    key: "2026-12-regulatory-inspector-only",
    titleEn:
      "Regulatory now appears only for the Regulatory user. Owners and managers no longer see that inspector pack on Home.",
    titleBg:
      "Регулаторен вече се вижда само от потребителя с роля Регулаторен. Собственици и управители вече не виждат този пакет за инспектор на Начало.",
    href: "/app",
  },
  {
    key: "2026-12-regulatory-entry-details",
    titleEn:
      "The Regulatory inspector can open every pack entry and see its details. The view stays read-only.",
    titleBg:
      "Инспекторът Регулаторен може да отвори всеки запис от пакета и да види детайлите. Прегледът остава само за четене.",
    href: "/app/regulatory",
  },
  {
    key: "2026-12-ai-assistant",
    titleEn:
      "Owners and staff have AI assistant on Home. Ask what is happening in the store, or how a current screen works. It only reads what you can already open.",
    titleBg:
      "Собствениците и персоналът имат AI асистент на Начало. Питайте какво става в обекта или как работи текущ екран. Той чете само това, което вече можете да отворите.",
    href: "/app/assistant",
  },
  {
    key: "2026-12-assistant-today",
    titleEn:
      "AI assistant knows today's date, so questions like what expires within 10 days can be answered.",
    titleBg:
      "AI асистент знае днешната дата, затова може да отговори какво изтича до 10 дни.",
    href: "/app/assistant",
  },
  {
    key: "2026-12-assistant-write-off-and-support",
    titleEn:
      "AI assistant can say which products were written off most, and it knows the Support phone.",
    titleBg:
      "AI асистент може да каже кои стоки са бракувани най-много и знае телефона от Поддръжка.",
    href: "/app/assistant",
  },
  {
    key: "2026-12-assistant-all-screens",
    titleEn:
      "AI assistant can now read Alerts, Settings, Billing details, Team hours, and the other screens you can already open.",
    titleBg:
      "AI асистент вече чете Известия, Настройки, детайлите в Плащания, часовете в Екип и останалите екрани, които вече можете да отворите.",
    href: "/app/assistant",
  },
  {
    key: "2027-01-assistant-rename-and-composer",
    titleEn:
      "The Home assistant is now called AI assistant. The question box stays in view while you type.",
    titleBg:
      "Асистентът на Начало вече се казва AI асистент. Полето за въпрос остава на екрана, докато пишете.",
    href: "/app/assistant",
  },
  {
    key: "2027-01-homepage-haccp-features",
    titleEn:
      "The public homepage now lists HACCP records, temperature log, health books, incoming control, pest control, schedule, shopping list, and AI assistant.",
    titleBg:
      "Публичната начална страница вече показва НАССР записи, температурен дневник, здравни книжки, входящ контрол, ДДД, график, списък за поръчки и AI асистент.",
    href: "/",
  },
  {
    key: "2027-01-homepage-current-screens",
    titleEn:
      "The public homepage now shows the current store screens in Bulgarian.",
    titleBg:
      "Публичната начална страница вече показва текущите екрани на обекта на български.",
    href: "/",
  },
];

