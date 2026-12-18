// What the public website says about prices (29 November 2026, plans reworked 18 December 2026).
// What each plan allows in the app lives in src/config/plan-rules.ts. Keep the two saying the same.
// Plain data, browser safe. Very simple wording and no long dashes.
// The app's own billing amounts live in src/config/plans.ts and are changed separately.

export type SitePlanName = "Starter" | "Growth" | "Done for you";
// Free is not in sitePlans: it is shown on its own (freePlan) and is never paid for.

export interface SitePlan {
  name: SitePlanName;
  /** Rand each month. */
  price: number;
  /** Small badge on the card. */
  tag?: string;
  /** The one line that says what kind of help this is. */
  promise: string;
  description: string;
  /** A short line under the price. */
  trial?: string;
  /** "Everything in ..., plus:" on the higher plans. */
  plus?: string;
  features: string[];
  /** The few lines shown where space is tight. */
  highlights: string[];
  cta: string;
}

export const sitePlans: readonly SitePlan[] = [
  {
    name: "Starter",
    price: 399,
    trial: "Plus R300 setup once",
    promise: "You run it.",
    description: "Your own card, and a way to reach your guests.",
    plus: "Everything in Free, plus:",
    features: [
      "Your own custom card design and logo",
      "No limit on guests",
      "Specials on your page",
      "Send offers as phone alerts and email, to everyone or to guests you miss",
      "Your logo in the middle of your QR code",
      "Basic numbers: visits, new guests and rewards",
      "2 till phones paired at once",
      "1 branch",
    ],
    highlights: [
      "Your own card design and logo",
      "No limit on guests",
      "Offers by phone alert and email",
      "Specials on your page",
      "2 till phones, 1 branch",
    ],
    cta: "Choose Starter",
  },
  {
    name: "Growth",
    price: 749,
    tag: "Best value",
    trial: "Plus R300 setup once",
    promise: "It works while you cook.",
    description: "Texts reach everyone, and messages send themselves.",
    plus: "Everything in Starter, plus:",
    features: [
      "Send offers by SMS too, from reTable's number, so they reach guests without the app",
      "200 free SMS every month",
      "Automatic messages: we miss you, birthdays and almost at your reward. Up to 3 on at once",
      "Send offers to the right people: new guests, guests close to a reward, birthday month or your own lists",
      "See which offers brought guests back",
      "Spin to win wheel",
      "Challenges, like visit 3 times this week or try our new dish",
      "Rewards when a guest brings a friend",
      "Bonus stamps and guest levels, like Regular and VIP",
      "See what your guests order",
      "5 till phones paired at once",
      "Up to 3 branches",
    ],
    highlights: [
      "Offers by SMS, 200 free a month",
      "Messages that send themselves",
      "Spin wheel, challenges, bring a friend",
      "See which offers brought guests back",
      "5 till phones, up to 3 branches",
    ],
    cta: "Choose Growth",
  },
  {
    name: "Done for you",
    price: 2999,
    promise: "We run it for you.",
    description: "You look after the food.",
    plus: "Everything in Growth, plus:",
    trial: "Plus R300 setup once",
    features: [
      "We write and send up to 4 offers a month. Nothing goes out until you say yes",
      "600 free SMS every month (instead of 200)",
      "We set up your rewards, games and automatic messages",
      "We update your menu and specials when you send them to us",
      "A report every month and a 30 minute talk about what to try next",
      "A new card design every 3 months",
      "We train your new staff",
      "You are first in line for help on WhatsApp",
      "Your own SMS number if you want one. You pay what it costs us",
      "10 till phones paired at once",
      "Up to 5 branches",
    ],
    highlights: [
      "We write and send up to 4 offers a month",
      "600 free SMS a month",
      "A monthly report and a 30 minute talk",
      "Your own SMS number if you want one",
      "10 till phones, up to 5 branches",
    ],
    cta: "Talk to us",
  },
];

/** The Free plan: small on purpose, so the paid plans are clearly worth it. No setup fee. */
export const freePlan = {
  name: "Free",
  price: 0,
  promise: "Try the card.",
  description: "A stamp card for your first 50 guests.",
  features: [
    "The standard reTable stamp card",
    "Up to 50 guests",
    "Guests scan your QR code to join. No app to download",
    "Your own page with your menu",
    "Staff add stamps at the till with their own PIN",
    "A reward when the card is full",
    "Your guest list and visit history",
    "Send offers by email",
    "1 till phone, 1 branch",
  ],
  highlights: [
    "The standard reTable card",
    "Up to 50 guests",
    "Page with your menu",
    "Offers by email",
    "1 till phone, 1 branch",
  ],
  trial: "No setup fee",
  note: "No bank card and no setup fee. Guests over 50 can still join, and you move up when you are ready.",
  cta: "Start free",
} as const;

/** true is yes, false is no, text is shown as it is. Order: Free, Starter, Growth, Done for you. */
export type CompareCell = boolean | string;
export type CompareRow = readonly [string, CompareCell, CompareCell, CompareCell, CompareCell];

/** The compare table, in groups so it is easy to scan. */
export const compareGroups: ReadonlyArray<{ title: string; rows: readonly CompareRow[] }> = [
  {
    title: "The basics",
    rows: [
      ["Price a month", "R0", "R399", "R749", "R2,999"],
      ["Setup", "None", "R300 once", "R300 once", "R300 once"],
      ["Guests", "Up to 50", "No limit", "No limit", "No limit"],
      ["Branches", "1", "1", "Up to 3", "Up to 5"],
    ],
  },
  {
    title: "Your card and the till",
    rows: [
      ["Card design", "Standard reTable card", "Your own design and logo", "Your own design and logo", "New design every 3 months"],
      ["Page with your menu", true, true, true, true],
      ["Specials", false, true, true, true],
      ["Staff with their own PIN", "No limit", "No limit", "No limit", "No limit"],
      ["Till phones paired at once", "1", "2", "5", "10"],
      ["Card says Powered by reTable", true, false, false, false],
    ],
  },
  {
    title: "Offers to your guests",
    rows: [
      ["Email", "Free", "Free", "Free", "Free"],
      ["Phone alerts", false, "Free", "Free", "Free"],
      ["SMS", false, false, "R0.45 each, 200 free a month", "R0.45 each, 600 free a month"],
      ["Your own SMS number", false, false, false, "At cost"],
      ["Who you can send to", "Everyone, or guests you miss", "Everyone, or guests you miss", "Any group or list", "Any group or list"],
      ["Automatic messages", false, false, "Up to 3", "Up to 10, set up by us"],
    ],
  },
  {
    title: "Tools that bring guests back",
    rows: [
      ["Which offers brought guests back", false, false, true, "Yes, and we explain it"],
      ["Spin wheel, challenges, bring a friend", false, false, true, true],
      ["Bonus stamps and guest levels", false, false, true, true],
      ["What guests order", false, false, true, true],
    ],
  },
  {
    title: "Help from us",
    rows: [
      ["We write and send your offers", false, false, false, "Up to 4 a month"],
      ["We update your menu", false, false, false, true],
      ["A monthly report and a talk", false, false, false, true],
    ],
  },
];

/** Every compare row in one list. */
export const compareRows: readonly CompareRow[] = compareGroups.flatMap((group) => group.rows);

export const moreBranches = "Need more than 5 branches? Talk to us.";

/** Everything a restaurant gets, grouped by job. No "from" means every plan has it. */
export interface FeatureGroup {
  title: string;
  text: string;
  items: ReadonlyArray<{ title: string; text: string; from?: "Growth" | "Done for you" }>;
}

export const featureGroups: readonly FeatureGroup[] = [
  {
    title: "Bring guests in",
    text: "Make joining quick.",
    items: [
      { title: "Your own stamp card", text: "A custom design in your colours, from Starter." },
      { title: "A QR code to join", text: "Guests scan it. No app to download." },
      { title: "Your own page", text: "Your menu, hours and specials in one place." },
      { title: "Bring a friend", text: "Reward guests who bring someone new.", from: "Growth" },
    ],
  },
  {
    title: "Know your guests",
    text: "See who comes often and who has gone quiet.",
    items: [
      { title: "Your guest list", text: "Who joined, who came back and who you have not seen." },
      { title: "Simple numbers", text: "Visits, new guests and rewards." },
      { title: "What guests order", text: "See which dishes they choose.", from: "Growth" },
      { title: "Which offers worked", text: "See which ones brought guests back.", from: "Growth" },
    ],
  },
  {
    title: "Bring them back",
    text: "Give guests a good reason to return.",
    items: [
      {
        title: "Offers",
        text: "By email on every plan, phone alerts from Starter, SMS from Growth.",
      },
      { title: "A birthday treat", text: "Something small on their day." },
      {
        title: "Automatic messages",
        text: "We miss you, birthdays and almost at your reward. Switch them on once.",
        from: "Growth",
      },
      {
        title: "Free SMS every month",
        text: "200 on Growth, 600 on Done for you.",
        from: "Growth",
      },
      {
        title: "The right people",
        text: "New guests, guests close to a reward, birthday month or your own lists.",
        from: "Growth",
      },
      {
        title: "Spin wheel and challenges",
        text: "Like visit 3 times this week, or try our new dish.",
        from: "Growth",
      },
      { title: "Bonus stamps and levels", text: "Reward your Regulars and VIPs.", from: "Growth" },
    ],
  },
  {
    title: "At the till",
    text: "Quick, even when it is busy.",
    items: [
      { title: "A PIN for each staff member", text: "Add as many staff as you need. Till phones: 1 on Free, 2 on Starter, 5 on Growth, 10 on Done for you." },
      { title: "Your choice of reward", text: "A free item, % off or rand off." },
      { title: "Fewer mistakes", text: "It stops double stamps, and mistakes can be undone." },
      {
        title: "More than one branch",
        text: "Up to 3 on Growth, up to 5 on Done for you.",
        from: "Growth",
      },
    ],
  },
  {
    title: "Help from us",
    text: "We run it for you, so you can look after the food.",
    items: [
      {
        title: "We write and send your offers",
        text: "Up to 4 a month. Nothing goes out until you say yes.",
        from: "Done for you",
      },
      {
        title: "We set things up",
        text: "Your rewards, games and automatic messages.",
        from: "Done for you",
      },
      { title: "We update your menu", text: "Send us the changes.", from: "Done for you" },
      {
        title: "A report and a talk",
        text: "Every month, with 30 minutes on what to try next.",
        from: "Done for you",
      },
      { title: "A new card design", text: "Every 3 months.", from: "Done for you" },
      { title: "Staff training", text: "We train your new staff.", from: "Done for you" },
      { title: "First in line", text: "For help on WhatsApp.", from: "Done for you" },
    ],
  },
];

export const commercial = {
  /** Paid once. */
  setup: 300,
  /** Rand for one SMS. */
  smsPrice: 0.45,
  /** A new custom card design made by us after the first one. */
  newDesign: 250,
  foundingSpots: 3,
  discountMonths: 3,
  foundingSetup: 150,
  /** Founding monthly prices, same order as the plans. */
  foundingMonthly: [299, 559, 2249],
} as const;

export const setupIncludes = [
  "Your page set up",
  "One custom card design, made by us, with up to 2 rounds of changes before you say yes",
  "Your own QR code, ready to print",
  "We show your team how to use the till",
];

export const designChoices: ReadonlyArray<readonly [string, string]> = [
  ["Do it yourself, free", "Change your colours, logo and stamp shape any time."],
  ["Ask us", "A new custom design costs R250."],
];

export const designNote = "On Done for you, one new design every 3 months is included.";

export const channels: ReadonlyArray<{ name: string; price: string; note: string }> = [
  {
    name: "Phone alerts",
    price: "Free",
    note: "From Starter. Reaches guests who switch alerts on. On iPhone they first add the card to their home screen.",
  },
  { name: "Email", price: "Free", note: "Every plan, Free too. Reaches guests who said yes." },
  {
    name: "SMS",
    price: "R0.45 each",
    note: "From Growth. Reaches guests who said yes, even without data. A long message counts as 2.",
  },
];

export const messageRules = [
  "You pay for extra SMS up front, like airtime. You see the cost before you send.",
  "Free SMS do not carry over to the next month.",
  "Guests can stop messages at any time.",
  "We do not send offers between 8pm and 8am.",
  "There is a weekly limit on offers to each guest.",
];

export const priceQuestions: ReadonlyArray<readonly [string, string]> = [
  ["Is there a contract?", "No. You pay month by month. Tell us when you want to stop."],
  [
    "Is there a free plan?",
    "Yes. Free covers your first 50 guests with the standard reTable card, your page and menu, the till and email offers. There is no free trial of the paid plans.",
  ],
  [
    "What happens when I pass 50 guests on Free?",
    "Nothing stops at the till. New guests can still join and collect stamps. We ask you to move up to Starter, which has no limit on guests.",
  ],
  [
    "Do you charge for each staff member?",
    "No. Add as many staff as you need. What the plans limit is how many till phones are paired at once: 1 on Free, 2 on Starter, 5 on Growth and 10 on Done for you.",
  ],
  ["Is there a limit on guests?", "Only on Free, which covers 50. Starter and up have no limit."],
  [
    "Can I send SMS on Starter?",
    "No. Starter sends offers as phone alerts and email, which are free. SMS start on Growth, from reTable's number. On Done for you you can have your own number, at what it costs us.",
  ],
  [
    "Do guests need an app?",
    "No. They make a free login once, and the card opens in their phone's browser.",
  ],
  [
    "How do I pay?",
    "Starter and Growth are paid by card each month. Done for you is paid by invoice. You can buy SMS credit by card or bank transfer.",
  ],
  [
    "What if a payment fails?",
    "You have 7 days to fix it. After that, offers pause. Your till and stamp card keep working.",
  ],
  [
    "Can I change plans?",
    "Yes. Tell us and we move you up or down. If you move down, you may need to close extra branches first.",
  ],
];
