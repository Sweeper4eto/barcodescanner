/** Compact how-to notes for current Expire365 screens. Loaded only when asked. */

import type { AssistantAccess } from "@/lib/assistant-access";
import { REGISTRATION_SUPPORT_PHONE_DISPLAY } from "@/lib/registration-code-public";
import type { Locale } from "@/i18n";

export type AssistantHelpTopic = {
  id: string;
  title: string;
  steps: string[];
};

type HelpCopy = { en: AssistantHelpTopic; bg: AssistantHelpTopic };

const TOPICS: HelpCopy[] = [
  {
    en: {
      id: "home",
      title: "Home",
      steps: [
        "Home is the icon hub. Tap a tile to open that screen.",
        "Hold an icon to rearrange it. Drag to the left or right edge to change page.",
        "The selected location is in the header.",
      ],
    },
    bg: {
      id: "home",
      title: "Начало",
      steps: [
        "Начало е хъбът с икони. Докоснете плочка, за да отворите екрана.",
        "Задръжте икона, за да я преместите. Плъзнете към левия или десния край за друга страница.",
        "Избраният обект е в горната лента.",
      ],
    },
  },
  {
    en: {
      id: "expiry",
      title: "Expiry",
      steps: [
        "Open Expiry from Home. Search, filter by days left, and tap a card for details.",
        "Add with Scan (barcode or photo), Document, or a typed product.",
        "On a card you can change quantity, date, markdown, or remove. Remove can mark write-off quantity.",
      ],
    },
    bg: {
      id: "expiry",
      title: "Годност",
      steps: [
        "Отворете Годност от Начало. Търсете, филтрирайте по оставащи дни и докоснете карта за детайли.",
        "Добавяне: Скан (баркод или снимка), Документ, или въведен продукт.",
        "На картата може да смените количество, дата, намаление или да премахнете. При премахване може да се отбележи брак.",
      ],
    },
  },
  {
    en: {
      id: "scan",
      title: "Scan and documents",
      steps: [
        "From Expiry open Scan. Point at a barcode, or take a photo of the date.",
        "Document scan reads a delivery note or invoice, then you review rows before import.",
        "If a date looks wrong, fix it on the review screen before saving.",
      ],
    },
    bg: {
      id: "scan",
      title: "Скан и документи",
      steps: [
        "От Годност отворете Скан. Насочете към баркод или снимайте срока.",
        "Сканът на документ чете стокова или фактура, после преглеждате редовете преди запис.",
        "Ако дата изглежда грешна, поправете я на екрана за преглед преди запис.",
      ],
    },
  },
  {
    en: {
      id: "tasks",
      title: "Tasks",
      steps: [
        "Open Tasks from Home. The list shows what is due for this location.",
        "Tap a task, add a comment or photo if needed, then mark it done.",
        "Owners and managers add tasks, pick Everyone or one person, and can save favourites.",
      ],
    },
    bg: {
      id: "tasks",
      title: "Задачи",
      steps: [
        "Отворете Задачи от Начало. Списъкът показва какво е за този обект.",
        "Докоснете задача, добавете коментар или снимка ако трябва, после я маркирайте като готова.",
        "Собственик и управител добавят задачи, избират Всички или един човек, и могат да пазят шаблони.",
      ],
    },
  },
  {
    en: {
      id: "temperature",
      title: "Temperature log",
      steps: [
        "Open Temp. log from Home. Each fridge, freezer, or display needs a reading for the day.",
        "Tap a point, set °C, add a comment or photo if needed, then Save.",
        "Owners and managers add points first. Staff fill readings.",
      ],
    },
    bg: {
      id: "temperature",
      title: "Температурен дневник",
      steps: [
        "Отворете °C дневник от Начало. Всеки хладилник, фризер или витрина има измерване за деня.",
        "Докоснете точка, задайте °C, добавете коментар или снимка ако трябва, после Запази.",
        "Собственик и управител първо добавят точки. Персоналът попълва измерванията.",
      ],
    },
  },
  {
    en: {
      id: "incoming",
      title: "Incoming control",
      steps: [
        "Open Incoming from Home. Pick the day, then add a photo or file of the delivery document.",
        "Tap a row to open the copy, header fields, products, and extra photos.",
        "Staff can add copies. Owners and managers can delete them.",
      ],
    },
    bg: {
      id: "incoming",
      title: "Входящ контрол",
      steps: [
        "Отворете Входящ от Начало. Изберете деня, после добавете снимка или файл на документа.",
        "Докоснете ред, за да видите копието, полетата, продуктите и допълнителните снимки.",
        "Персоналът може да добавя копия. Собственик и управител могат да ги изтриват.",
      ],
    },
  },
  {
    en: {
      id: "healthBooks",
      title: "Health books",
      steps: [
        "Owners and managers open Health books from Home.",
        "Add a person, set the expiry date, and choose locations.",
        "Alerts use the days set in Notifications.",
      ],
    },
    bg: {
      id: "healthBooks",
      title: "Здравни книжки",
      steps: [
        "Собственик и управител отварят Здр. книжки от Начало.",
        "Добавете човек, задайте дата на валидност и изберете обекти.",
        "Известията ползват дните от Известия.",
      ],
    },
  },
  {
    en: {
      id: "ddd",
      title: "DDD",
      steps: [
        "Owners and managers open DDD from Home.",
        "Add the next visit, date, note, and protocol photos.",
        "When the visit is done, mark it as passed.",
      ],
    },
    bg: {
      id: "ddd",
      title: "ДДД",
      steps: [
        "Собственик и управител отварят ДДД от Начало.",
        "Добавете следващото посещение, дата, бележка и снимки на протоколи.",
        "Когато обработката е минала, маркирайте я като преминала.",
      ],
    },
  },
  {
    en: {
      id: "schedule",
      title: "Schedule",
      steps: [
        "Open Schedule from Home. Columns are locations, rows are days.",
        "Owners and managers tap + to add a shift. Staff see the shifts they are allowed to view.",
        "Details can change working hours and who sees the board.",
      ],
    },
    bg: {
      id: "schedule",
      title: "График",
      steps: [
        "Отворете График от Начало. Колоните са обекти, редовете са дни.",
        "Собственик и управител натискат +, за да добавят смяна. Персоналът вижда графика според достъпа.",
        "От Детайли се сменят работните часове и кой вижда таблото.",
      ],
    },
  },
  {
    en: {
      id: "team",
      title: "Team",
      steps: [
        "Owners and managers open Team from Home.",
        "Create a user, set the role, assign locations, then share the password.",
        "Open a person to see hours. Disable keeps the user on the list but blocks login.",
      ],
    },
    bg: {
      id: "team",
      title: "Екип",
      steps: [
        "Собственик и управител отварят Екип от Начало.",
        "Създайте потребител, задайте роля, обекти, после предайте паролата.",
        "Отворете човек за часове. Деактивиране го оставя в списъка, но спира входа.",
      ],
    },
  },
  {
    en: {
      id: "analytics",
      title: "Statistics",
      steps: [
        "Owners and managers open Statistics from Home.",
        "The page shows missed expired stock, waste, markdowns, staff leaders, and coverage gaps.",
        "Most written-off products this month are listed under Top waste products. Home has no Write-offs tile.",
      ],
    },
    bg: {
      id: "analytics",
      title: "Статистика",
      steps: [
        "Собственик и управител отварят Статистика от Начало.",
        "Страницата показва пропуснати срокове, брак, намаления, водещи служители и пропуски в проверките.",
        "Най-бракуваните стоки този месец са в Най-бракувани стоки. На Начало няма плочка Бракувани.",
      ],
    },
  },
  {
    en: {
      id: "support",
      title: "Support",
      steps: [
        "Open Support from Home.",
        `The support phone is ${REGISTRATION_SUPPORT_PHONE_DISPLAY}, shown under the title.`,
        "You can also send a request with your email, phone, and message.",
      ],
    },
    bg: {
      id: "support",
      title: "Поддръжка",
      steps: [
        "Отворете Поддръжка от Начало.",
        `Телефонът на поддръжката е ${REGISTRATION_SUPPORT_PHONE_DISPLAY} и е под заглавието.`,
        "Може да изпратите и заявка с имейл, телефон и съобщение.",
      ],
    },
  },
  {
    en: {
      id: "notifications",
      title: "Alerts",
      steps: [
        "Open Alerts from Home.",
        "Set the early and urgent days before expiry, and the times those alerts go out.",
        "Owners and managers can also set health book reminder days.",
      ],
    },
    bg: {
      id: "notifications",
      title: "Известия",
      steps: [
        "Отворете Известия от Начало.",
        "Задайте ранните и спешните дни преди срока и часовете, в които тръгват известията.",
        "Собственик и управител могат да зададат и дните за напомняне на здравните книжки.",
      ],
    },
  },
  {
    en: {
      id: "settings",
      title: "Settings",
      steps: [
        "Owners and managers open Settings to turn modules on for the account, then Details per location.",
        "Details can change schedule hours, access, and which locations use a module.",
        "Location in the header switches which store the lists use.",
      ],
    },
    bg: {
      id: "settings",
      title: "Настройки",
      steps: [
        "Собственик и управител отварят Настройки, пускат модули за акаунта, после Детайли по обект.",
        "От Детайли се сменят часовете и достъпът на графика и кои обекти ползват модул.",
        "Обектът в горната лента сменя кой магазин ползват списъците.",
      ],
    },
  },
  {
    en: {
      id: "billing",
      title: "Billing",
      steps: [
        "The account owner opens Billing from Home.",
        "The page shows payment status and month history.",
      ],
    },
    bg: {
      id: "billing",
      title: "Плащания",
      steps: [
        "Собственикът на акаунта отваря Плащания от Начало.",
        "Страницата показва статус и история по месеци.",
      ],
    },
  },
  {
    en: {
      id: "buyList",
      title: "Shopping list",
      steps: [
        "Household accounts open the list from Expiry.",
        "Add items, change quantity, and move bought items to Expiry.",
      ],
    },
    bg: {
      id: "buyList",
      title: "Списък за пазаруване",
      steps: [
        "Домакинските акаунти отварят списъка от Годност.",
        "Добавяйте артикули, сменяйте количество и местете купеното към Годност.",
      ],
    },
  },
  {
    en: {
      id: "regulatory",
      title: "Regulatory pack",
      steps: [
        "The Regulatory user opens only Regulatory from Home.",
        "Pick the month. Tap a row to see read-only details, photos, and incoming copies.",
        "The inspector cannot edit or mark anything.",
      ],
    },
    bg: {
      id: "regulatory",
      title: "Пакет Регулаторен",
      steps: [
        "Потребителят Регулаторен отваря само Регулаторен от Начало.",
        "Изберете месец. Докоснете ред за детайли само за четене, снимки и копия от входящ контрол.",
        "Инспекторът не може да редактира или маркира нищо.",
      ],
    },
  },
  {
    en: {
      id: "assistant",
      title: "Expired Mustard",
      steps: [
        "Open Expired Mustard from Home and ask in your own words.",
        "It can read what you can already open in the app, and explain how a screen works.",
        "It does not save, delete, or change records. Do that on the real screen.",
      ],
    },
    bg: {
      id: "assistant",
      title: "Изтекла горчица",
      steps: [
        "Отворете Изтекла горчица от Начало и питайте със свои думи.",
        "Той чете това, което вече можете да отворите в приложението, и обяснява как работи екран.",
        "Не записва, не трие и не променя записи. Това се прави на истинския екран.",
      ],
    },
  },
];

function topicVisible(id: string, access: AssistantAccess): boolean {
  if (id === "home" || id === "assistant" || id === "support") return true;
  if (access.regulatory) return id === "regulatory";
  if (id === "expiry" || id === "scan") return access.sections.includes("expiry");
  if (id === "buyList") return access.sections.includes("buyList");
  if (id === "tasks") return access.sections.includes("tasks");
  if (id === "temperature") return access.sections.includes("temperature");
  if (id === "incoming") return access.sections.includes("incoming");
  if (id === "healthBooks") return access.sections.includes("healthBooks");
  if (id === "ddd") return access.sections.includes("ddd");
  if (id === "schedule") return access.sections.includes("schedule");
  if (id === "team") return access.sections.includes("team");
  if (id === "analytics") return access.sections.includes("analytics");
  if (id === "notifications") return access.sections.includes("notifications");
  if (id === "settings") return access.sections.includes("settings");
  if (id === "support") return access.sections.includes("support");
  if (id === "billing") return access.sections.includes("billing");
  if (id === "regulatory") return false;
  return false;
}

export function listAssistantHelpTopics(
  access: AssistantAccess,
  locale: Locale,
): AssistantHelpTopic[] {
  return TOPICS.filter((topic) => topicVisible(topic.en.id, access)).map(
    (topic) => topic[locale],
  );
}

export function readAssistantHelp(
  access: AssistantAccess,
  locale: Locale,
  query?: string,
): { topics: AssistantHelpTopic[] } {
  const topics = listAssistantHelpTopics(access, locale);
  const needle = query?.trim().toLowerCase() ?? "";
  if (!needle) {
    return {
      topics: topics.map((topic) => ({
        id: topic.id,
        title: topic.title,
        steps: topic.steps.slice(0, 1),
      })),
    };
  }
  const matched = topics.filter((topic) => helpTopicMatches(topic, needle));
  return {
    topics:
      matched.length > 0
        ? matched
        : topics.map((topic) => ({
            id: topic.id,
            title: topic.title,
            steps: topic.steps.slice(0, 1),
          })),
  };
}

const HELP_QUERY_ALIASES: Record<string, string[]> = {
  analytics: [
    "брак",
    "бракув",
    "waste",
    "writeoff",
    "write-off",
    "статистик",
    "statistic",
  ],
  support: ["телефон", "phone", "поддръж", "support", "контакт", "contact"],
  notifications: ["извести", "alert", "notif", "напомян"],
  settings: ["настрой", "setting", "модул", "module"],
  billing: ["плащан", "billing", "iban", "revolut"],
};

function helpTopicMatches(topic: AssistantHelpTopic, needle: string): boolean {
  const hay = `${topic.id} ${topic.title} ${topic.steps.join(" ")}`.toLowerCase();
  if (needle.split(/\s+/).some((part) => part.length > 2 && hay.includes(part))) {
    return true;
  }
  return (HELP_QUERY_ALIASES[topic.id] ?? []).some((alias) =>
    needle.includes(alias),
  );
}
