export type GuideLocale = "en" | "bg";

export type GuideSection = {
  heading: string;
  paragraphs?: string[];
  steps?: string[];
  bullets?: string[];
};

export type GuideFaq = {
  q: string;
  a: string;
};

export type GuideExternalLink = {
  label: string;
  href: string;
  note: string;
};

export type GuideDoc = {
  title: string;
  description: string;
  /** Opening answer Google / AI Overview can quote. */
  lead: string;
  sections: GuideSection[];
  faqs: GuideFaq[];
  /** Authority outbound links (EU / food safety / labeling). */
  externalLinks: GuideExternalLink[];
  ctaTitle: string;
  ctaBody: string;
};

export type GuideEntry = {
  slug: string;
  /** Shown on /guides index. */
  cardTitle: Record<GuideLocale, string>;
  cardBlurb: Record<GuideLocale, string>;
  byLocale: Record<GuideLocale, GuideDoc>;
};

export const GUIDE_SLUGS = [
  "kak-da-sledish-srok-na-godnost",
  "upotrebjavaj-predi-sreshtu-naj-dobar-do",
  "srok-na-godnost-v-magazin",
  "kak-da-namalish-brak-ot-srokove",
  "prilozhenie-za-srok-na-godnost",
] as const;

export type GuideSlug = (typeof GUIDE_SLUGS)[number];

export const guides: GuideEntry[] = [
  {
    slug: "kak-da-sledish-srok-na-godnost",
    cardTitle: {
      bg: "Как да следиш срок на годност",
      en: "How to track expiry dates",
    },
    cardBlurb: {
      bg: "Прости стъпки у дома и в магазина, плюс приложение което напомня навреме.",
      en: "Simple steps at home and in the shop, plus an app that reminds you in time.",
    },
    byLocale: {
      bg: {
        title: "Как да следиш срок на годност",
        description:
          "Практично ръководство: как да следиш срокове на годност у дома и в магазин, без таблици и забравени продукти.",
        lead:
          "За да следиш срок на годност ефективно, записвай датата при получаване или покупка, групирай продуктите по дата и си сложи напомняне преди изтичане. В магазин това се прави с баркод или снимка на доставен документ. У дома е достатъчен списък по хладилник и шкаф.",
        sections: [
          {
            heading: "Защо сроковете се пропускат",
            paragraphs: [
              "Продуктите влизат бързо, етикетите са дребни, а персоналът или семейството няма общ списък. Без система първо свършват видимите неща отпред, а зад тях остават по-стари партиди.",
            ],
          },
          {
            heading: "Стъпки у дома",
            steps: [
              "При покупка или разопаковане виж датата на етикета (Употребявай преди / Най-добър до).",
              "Сложи по-кратките срокове отпред в хладилника или в отделна кутия „първо за ядене“.",
              "Запиши в телефон или приложение: име, количество, дата.",
              "Включи напомняне 2–3 дни преди изтичане за млечни и готови храни.",
            ],
          },
          {
            heading: "Стъпки в магазин / минимирт",
            steps: [
              "При доставка сканирай баркод или снимай заявката/изписването.",
              "Потвърди количество и годност преди стоката да влезе в рафт.",
              "Работете FIFO: по-старото отпред, новото отзад.",
              "Всеки ден отваряйте списък „изтича скоро“ и действайте (цена, преместване, брак).",
            ],
          },
          {
            heading: "Как помага expire365",
            bullets: [
              "Скан на баркод и документи за доставка",
              "Списък по срокове за обекта",
              "Напомняния за екипа",
              "Няколко магазина под един акаунт",
            ],
          },
        ],
        faqs: [
          {
            q: "Трябва ли компютър?",
            a: "Не. expire365 е за телефон на обекта или у дома.",
          },
          {
            q: "Мога ли да следя и домакински запаси?",
            a: "Да. Има режим за дома, не само за магазини.",
          },
        ],
        externalLinks: [
          {
            label: "БАбХ",
            href: "https://www.babh.government.bg/",
            note: "Българска агенция по безопасност на храните",
          },
          {
            label: "Етикетиране на храни (EU)",
            href: "https://europa.eu/youreurope/citizens/consumers/food/food-labelling/index_bg.htm",
            note: "Официална информация за етикети и дати",
          },
        ],
        ctaTitle: "Започни да следиш сроковете",
        ctaBody: "Регистрирай се или влез. Работи на телефона.",
      },
      en: {
        title: "How to track expiry dates",
        description:
          "A practical guide to tracking best-before and use-by dates at home and in a store, without spreadsheets.",
        lead:
          "To track expiry dates well, capture the date when stock arrives, group items by date, and set a reminder before they expire. In a store that means barcode or delivery-document scan. At home a fridge and pantry list is enough.",
        sections: [
          {
            heading: "Why dates get missed",
            paragraphs: [
              "Stock moves fast, labels are tiny, and nobody shares one list. Without a system, newer packs go to the front while older ones sit behind.",
            ],
          },
          {
            heading: "Steps at home",
            steps: [
              "On purchase, read Use by / Best before on the pack.",
              "Keep shorter dates at the front of the fridge or in an eat-first box.",
              "Log name, quantity, and date on your phone or in an app.",
              "Set a reminder 2–3 days early for dairy and ready meals.",
            ],
          },
          {
            heading: "Steps in a shop",
            steps: [
              "On delivery, scan the barcode or photograph the delivery list.",
              "Confirm quantity and expiry before shelving.",
              "Use FIFO: older stock in front.",
              "Open the expiring-soon list every day and act (markdown, move, write-off).",
            ],
          },
          {
            heading: "How expire365 helps",
            bullets: [
              "Barcode and delivery-document scan",
              "Expiry list per location",
              "Team reminders",
              "Multi-store accounts",
            ],
          },
        ],
        faqs: [
          {
            q: "Do I need a computer?",
            a: "No. expire365 is built for phones on the floor or at home.",
          },
          {
            q: "Can I track household stock too?",
            a: "Yes. There is a home mode, not only store accounts.",
          },
        ],
        externalLinks: [
          {
            label: "EU food labelling",
            href: "https://europa.eu/youreurope/citizens/consumers/food/food-labelling/index_en.htm",
            note: "Official EU guidance on food labels and dates",
          },
          {
            label: "Use by and best before (FSAI)",
            href: "https://www.fsai.ie/consumer-advice/food-safety-and-hygiene/use-by-and-best-before-dates",
            note: "Clear explanation of Use by vs Best before",
          },
        ],
        ctaTitle: "Start tracking expiry",
        ctaBody: "Register or log in. It runs on your phone.",
      },
    },
  },
  {
    slug: "upotrebjavaj-predi-sreshtu-naj-dobar-do",
    cardTitle: {
      bg: "Употребявай преди срещу Най-добър до",
      en: "Use by vs Best before",
    },
    cardBlurb: {
      bg: "Каква е разликата и коя дата да следиш по-строго.",
      en: "What the labels mean and which date to treat as hard.",
    },
    byLocale: {
      bg: {
        title: "Употребявай преди срещу Най-добър до",
        description:
          "Разлика между „Употребявай преди“ и „Най-добър до“: безопасност, качество и какво да правиш в магазин.",
        lead:
          "„Употребявай преди“ е за безопасност: след тази дата храната не трябва да се продава или яде. „Най-добър до“ е за качество: продуктът може още да е безопасен, но вкусът или текстурата може да се влошат. В магазин и двете дати се следят, но „Употребявай преди“ е критичната.",
        sections: [
          {
            heading: "Употребявай преди (Use by)",
            paragraphs: [
              "Среща се при скоропортящи се стоки: месо, риба, прясно мляко, готови ястия. След датата рискът за здравето расте. За търговеца правилото е ясно: не продавай след тази дата.",
            ],
          },
          {
            heading: "Най-добър до (Best before)",
            paragraphs: [
              "Типично за сухи, консервирани или по-дълготрайни продукти. След датата качеството може да падне, но не винаги означава опасност. Все пак клиентите очакват свежест, а инспекциите гледат етикетите.",
            ],
          },
          {
            heading: "Какво да прави персоналът",
            bullets: [
              "При приемане записвай реалната дата от етикета, не приблизителна.",
              "За Use by: изваждай или маркирай навреме.",
              "За Best before: планирай промоция преди датата, ако оборотът е бавен.",
              "Не разчитай само на памет. Ползвай списък по дати.",
            ],
          },
        ],
        faqs: [
          {
            q: "Може ли Best before да се удължава?",
            a: "Не произволно. Следвай етикета и вътрешните правила на обекта. При съмнение не продавай.",
          },
        ],
        externalLinks: [
          {
            label: "Етикетиране на храни (EU)",
            href: "https://europa.eu/youreurope/citizens/consumers/food/food-labelling/index_bg.htm",
            note: "Употребявай преди и Най-добър до в европейските правила",
          },
          {
            label: "БАбХ",
            href: "https://www.babh.government.bg/",
            note: "Безопасност на храните в България",
          },
        ],
        ctaTitle: "Следи и двата вида дати",
        ctaBody: "expire365 пази срока към всеки продукт в обекта.",
      },
      en: {
        title: "Use by vs Best before",
        description:
          "The difference between Use by and Best before, and how shops should treat each label.",
        lead:
          "Use by is about safety: after that date the food should not be sold or eaten. Best before is about quality: it may still be safe, but taste or texture can drop. Shops track both, and treat Use by as the hard stop.",
        sections: [
          {
            heading: "Use by",
            paragraphs: [
              "Common on perishables: meat, fish, fresh milk, ready meals. After the date, health risk rises. For retailers: do not sell past Use by.",
            ],
          },
          {
            heading: "Best before",
            paragraphs: [
              "Typical for dry or longer-life goods. Quality may fall after the date. Customers still expect freshness, and inspectors look at labels.",
            ],
          },
          {
            heading: "What staff should do",
            bullets: [
              "On receipt, log the printed date, not a guess.",
              "For Use by: pull or mark stock in time.",
              "For Best before: plan a promo if sell-through is slow.",
              "Do not rely on memory. Use a dated list.",
            ],
          },
        ],
        faqs: [
          {
            q: "Can Best before be extended?",
            a: "Not casually. Follow the label and store policy. If unsure, do not sell.",
          },
        ],
        externalLinks: [
          {
            label: "Use by and best before (FSAI)",
            href: "https://www.fsai.ie/consumer-advice/food-safety-and-hygiene/use-by-and-best-before-dates",
            note: "Authority guidance on the two date types",
          },
          {
            label: "EU food labelling",
            href: "https://europa.eu/youreurope/citizens/consumers/food/food-labelling/index_en.htm",
            note: "EU consumer food information rules",
          },
        ],
        ctaTitle: "Track both label types",
        ctaBody: "expire365 stores the date on every item in the location.",
      },
    },
  },
  {
    slug: "srok-na-godnost-v-magazin",
    cardTitle: {
      bg: "Срок на годност в магазин",
      en: "Expiry control in a store",
    },
    cardBlurb: {
      bg: "Как минимиртите и веригите държат сроковете под контрол всеки ден.",
      en: "How minimarts and chains keep expiry under control every day.",
    },
    byLocale: {
      bg: {
        title: "Срок на годност в магазин: как да го държите под контрол",
        description:
          "Контрол на срокове в минимирт и хранителен магазин: прием, рафт, екип и по-малко брак.",
        lead:
          "В магазин контролът на срок на годност започва при доставката: всяка позиция трябва да има количество и дата преди да влезе в продажба. После идва дневен преглед на изтичащите артикули, ясни роли за персонала и запис какво е свалено или бракувано. expire365 е направен точно за този ритъм на обекта.",
        sections: [
          {
            heading: "Проблемът на обекта",
            paragraphs: [
              "Доставките са плътни, етикетите са различни, а смяната се сменя. Без общ списък по дати пропуските се трупат: промоции късно, брак късно, или стока скрита зад нова партида.",
            ],
          },
          {
            heading: "Работен ритъм за екипа",
            steps: [
              "Прием: скан или снимка на документа, проверка на годност.",
              "Рафт: FIFO и маркиране на кратки срокове.",
              "Сутрин или вечер: списък „изтича скоро“ по обекта.",
              "Край на деня: какво е продадено с намаление и какво е брак.",
            ],
          },
          {
            heading: "Какво да търсите в приложение",
            bullets: [
              "Работа на телефон без компютър на касата",
              "Няколко потребителя и обекти",
              "Напомняния, не само ръчен преглед",
              "История кой е добавил или махнал",
            ],
          },
          {
            heading: "expire365 в практиката",
            paragraphs: [
              "Магазините ползват expire365 за прием с баркод и документи, общ expiry списък и екипни акаунти. Целта е по-малко изненади на рафта и по-ясен контрол за управителя.",
            ],
          },
        ],
        faqs: [
          {
            q: "Подходящо ли е за верига с много обекти?",
            a: "Да. Собственикът вижда локациите, персоналът работи в назначените магазини.",
          },
        ],
        externalLinks: [
          {
            label: "БАбХ",
            href: "https://www.babh.government.bg/",
            note: "Изисквания и контрол за хранителни обекти",
          },
          {
            label: "EFSA",
            href: "https://www.efsa.europa.eu/en",
            note: "Европейски орган за безопасност на храните",
          },
        ],
        ctaTitle: "За магазини и вериги",
        ctaBody: "Регистрирай обект или се обади за кратко демо.",
      },
      en: {
        title: "Expiry control in a store",
        description:
          "How minimarts and grocery shops control use-by dates: receiving, shelf, team, less waste.",
        lead:
          "In a store, expiry control starts at delivery: every line needs quantity and a date before it goes on sale. Then comes a daily check of soon-to-expire items, clear staff roles, and a record of markdowns and write-offs. expire365 is built for that shop-floor rhythm.",
        sections: [
          {
            heading: "The shop-floor problem",
            paragraphs: [
              "Deliveries are dense, labels vary, and shifts change. Without one dated list, promos are late, waste is late, or old stock hides behind new packs.",
            ],
          },
          {
            heading: "A simple team rhythm",
            steps: [
              "Receive: scan or photograph the document, confirm expiry.",
              "Shelf: FIFO and mark short dates.",
              "Morning or evening: open expiring-soon for the location.",
              "End of day: what was marked down and what was written off.",
            ],
          },
          {
            heading: "What to look for in an app",
            bullets: [
              "Phone-first, no till-side PC required",
              "Several users and locations",
              "Reminders, not only manual checks",
              "Activity history for adds and removals",
            ],
          },
          {
            heading: "expire365 in practice",
            paragraphs: [
              "Stores use expire365 for barcode and document receiving, a shared expiry list, and staff accounts. The goal is fewer shelf surprises and clearer control for the manager.",
            ],
          },
        ],
        faqs: [
          {
            q: "Does it work for multi-location chains?",
            a: "Yes. Owners see locations; staff work in assigned stores.",
          },
        ],
        externalLinks: [
          {
            label: "EFSA",
            href: "https://www.efsa.europa.eu/en",
            note: "European food safety authority",
          },
          {
            label: "EU food waste",
            href: "https://food.ec.europa.eu/safety/food-waste_en",
            note: "EU context on food waste reduction",
          },
        ],
        ctaTitle: "Built for shops and chains",
        ctaBody: "Register a location or call for a short demo.",
      },
    },
  },
  {
    slug: "kak-da-namalish-brak-ot-srokove",
    cardTitle: {
      bg: "Как да намалиш брак от срокове",
      en: "How to cut expiry waste",
    },
    cardBlurb: {
      bg: "По-ранни намаления, по-добър прием, по-малко изхвърляне.",
      en: "Earlier markdowns, better receiving, less throw-away.",
    },
    byLocale: {
      bg: {
        title: "Как да намалиш брак от изтичащи срокове",
        description:
          "Практически начини да намалиш брак заради срок на годност в магазин: прием, FIFO, намаления и напомняния.",
        lead:
          "Бракът от срокове пада, когато датите се записват още при доставка, стоката се върти FIFO, а намалението или преместването става дни преди изтичане, не в последния момент. Най-скъпият брак е този, който никой не е видял навреме.",
        sections: [
          {
            heading: "Четири лоста",
            bullets: [
              "Прием с реална дата (не „утре ще го пишем“)",
              "FIFO на рафта и в склада",
              "Намаление 3–7 дни преди критичната дата (според категорията)",
              "Дневен списък „изтича скоро“ за смяната",
            ],
          },
          {
            heading: "Какво да измерваш",
            paragraphs: [
              "Колко бройки са бракувани седмично, кои категории доминират, и дали намаленията спасяват стока преди брак. Без тези числа разговорът остава на усещане.",
            ],
          },
          {
            heading: "Ролята на expire365",
            paragraphs: [
              "Приложението държи сроковете на едно място, дава напомняния и позволява да отбележиш брак при махане. Така управителят вижда повтарящи се проблеми по обект и по хора.",
            ],
          },
        ],
        faqs: [
          {
            q: "Кога е късно за намаление?",
            a: "Когато етикетът вече е в риск за продажба или клиентът няма време да ползва продукта. Действай по-рано.",
          },
        ],
        externalLinks: [
          {
            label: "Хранителни отпадъци (EC)",
            href: "https://food.ec.europa.eu/safety/food-waste_en",
            note: "Европейски контекст за намаляване на хранителен отпадък",
          },
          {
            label: "БАбХ",
            href: "https://www.babh.government.bg/",
            note: "Безопасност и контрол на храните",
          },
        ],
        ctaTitle: "По-малко брак с ясен списък",
        ctaBody: "Пробвай expire365 на един обект тази седмица.",
      },
      en: {
        title: "How to cut waste from expiry dates",
        description:
          "Practical ways to reduce write-offs from use-by dates: receiving, FIFO, markdowns, reminders.",
        lead:
          "Expiry waste drops when dates are logged at delivery, stock rotates FIFO, and markdowns happen days before the date, not at the last minute. The costliest waste is stock nobody saw in time.",
        sections: [
          {
            heading: "Four levers",
            bullets: [
              "Receive with a real date (not write it later)",
              "FIFO on shelf and in the back",
              "Markdown 3–7 days before the critical date (by category)",
              "Daily expiring-soon list for the shift",
            ],
          },
          {
            heading: "What to measure",
            paragraphs: [
              "Weekly write-off units, which categories dominate, and whether markdowns save stock before waste. Without numbers, the talk stays vague.",
            ],
          },
          {
            heading: "Where expire365 fits",
            paragraphs: [
              "The app keeps dates in one place, sends reminders, and can mark write-off on remove. Managers see repeating issues by store and by person.",
            ],
          },
        ],
        faqs: [
          {
            q: "When is a markdown too late?",
            a: "When the label is already risky to sell or the customer cannot use the product in time. Act earlier.",
          },
        ],
        externalLinks: [
          {
            label: "EU food waste",
            href: "https://food.ec.europa.eu/safety/food-waste_en",
            note: "Why cutting food waste matters at retail",
          },
          {
            label: "EU food labelling",
            href: "https://europa.eu/youreurope/citizens/consumers/food/food-labelling/index_en.htm",
            note: "Label dates that shops must respect",
          },
        ],
        ctaTitle: "Less waste with a clear list",
        ctaBody: "Try expire365 in one location this week.",
      },
    },
  },
  {
    slug: "prilozhenie-za-srok-na-godnost",
    cardTitle: {
      bg: "Приложение за срок на годност",
      en: "Expiry date tracking app",
    },
    cardBlurb: {
      bg: "Какво да очакваш от приложение за срокове и защо expire365 е за телефон на обекта.",
      en: "What to expect from an expiry app and why expire365 is phone-first for shops.",
    },
    byLocale: {
      bg: {
        title: "Приложение за срок на годност",
        description:
          "expire365 е приложение за следене на срок на годност в магазин и у дома: баркод, документи, напомняния, екип.",
        lead:
          "Приложение за срок на годност трябва да записва продукти с дата, да показва какво изтича скоро и да напомня навреме. За магазини са нужни още баркод, документи за доставка и няколко потребителя. expire365 е мобилно уеб приложение точно за това.",
        sections: [
          {
            heading: "Какво включва expire365",
            bullets: [
              "Скан на баркод и добавяне с количество и дата",
              "Снимка на доставен документ с разпознаване на редове",
              "Списък по срокове и търсене",
              "Напомняния, екип, няколко обекта",
              "Задачи и аналитика за управители",
            ],
          },
          {
            heading: "За кого е",
            paragraphs: [
              "Минимирти, хранителни магазини и малки вериги, плюс домакинства които искат ред в хладилника. Работи от телефона, без отделен настолен софтуер.",
            ],
          },
          {
            heading: "Как да започнеш",
            steps: [
              "Отвори expire365.com на телефона.",
              "Регистрирай акаунт или влез.",
              "Добави първите продукти със скан или документ.",
              "Включи напомнянията за обекта.",
            ],
          },
        ],
        faqs: [
          {
            q: "Има ли приложение в Google Play?",
            a: "expire365 се ползва като мобилен сайт / PWA. Можеш да го добавиш на началния екран.",
          },
          {
            q: "На какъв език е?",
            a: "Български и английски в интерфейса.",
          },
        ],
        externalLinks: [
          {
            label: "Етикетиране на храни (EU)",
            href: "https://europa.eu/youreurope/citizens/consumers/food/food-labelling/index_bg.htm",
            note: "Какво означават датите на етикета",
          },
          {
            label: "БАбХ",
            href: "https://www.babh.government.bg/",
            note: "Официален контрол за храни в България",
          },
        ],
        ctaTitle: "Отвори приложението",
        ctaBody: "Създай акаунт или влез сега.",
      },
      en: {
        title: "Expiry date tracking app",
        description:
          "expire365 is an expiry tracking app for stores and homes: barcodes, delivery docs, reminders, team.",
        lead:
          "An expiry date app should log products with a date, show what expires soon, and remind you in time. Shops also need barcodes, delivery documents, and multiple users. expire365 is a mobile web app built for that.",
        sections: [
          {
            heading: "What expire365 includes",
            bullets: [
              "Barcode scan with quantity and date",
              "Delivery document photo with row review",
              "Expiry list and search",
              "Reminders, team, multi-location",
              "Tasks and owner analytics",
            ],
          },
          {
            heading: "Who it is for",
            paragraphs: [
              "Minimarts, grocery shops, small chains, and households that want order in the fridge. Phone-first, no separate desktop install.",
            ],
          },
          {
            heading: "How to start",
            steps: [
              "Open expire365.com on your phone.",
              "Register or log in.",
              "Add first items by scan or document.",
              "Turn on reminders for the location.",
            ],
          },
        ],
        faqs: [
          {
            q: "Is there a Google Play app?",
            a: "expire365 runs as a mobile site / PWA. You can add it to the home screen.",
          },
          {
            q: "Which languages?",
            a: "Bulgarian and English in the UI.",
          },
        ],
        externalLinks: [
          {
            label: "EU food labelling",
            href: "https://europa.eu/youreurope/citizens/consumers/food/food-labelling/index_en.htm",
            note: "What date labels mean on packs",
          },
          {
            label: "EFSA",
            href: "https://www.efsa.europa.eu/en",
            note: "European food safety authority",
          },
        ],
        ctaTitle: "Open the app",
        ctaBody: "Create an account or log in now.",
      },
    },
  },
];

export function getGuideBySlug(slug: string): GuideEntry | undefined {
  return guides.find((guide) => guide.slug === slug);
}

export function isGuideSlug(value: string): value is GuideSlug {
  return (GUIDE_SLUGS as readonly string[]).includes(value);
}
