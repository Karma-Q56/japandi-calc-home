// Launch blog posts. Plain data, browser safe, no markdown parser needed:
// each post is a list of sections with paragraphs, and optionally a table,
// a bullet list or links. Keep the wording in plain
// South African English with no em dashes. Dates are ISO publish dates.

export interface BlogSection {
  heading: string;
  paragraphs: string[];
  list?: string[];
  table?: { label: string; columns: string[]; rows: string[][] };
  links?: Array<{ label: string; href: string }>;
  /** Paragraphs that come after the table, list or links. */
  after?: string[];
}

export interface BlogPost {
  slug: string;
  title: string;
  date: string;
  readMinutes: number;
  /** True only after the owner has read and approved the final copy. */
  reviewed?: boolean;
  excerpt: string;
  /** Paragraphs before the first heading. */
  intro?: string[];
  sections: BlogSection[];
}

export const blogPosts: BlogPost[] = [
  // Facts about other companies were read on their own websites on 29 November 2026.
  // Check them again before this post is marked reviewed.
  {
    slug: "loyalty-card-apps-compared",
    title: "Loyalty card apps for South African restaurants, compared",
    date: "2026-11-29",
    readMinutes: 3,
    excerpt:
      "Five loyalty card choices for South African shops, side by side, with monthly prices, free trials and what each one lists.",
    intro: [
      "A digital loyalty card can bring guests back to your shop. Here are five choices for South African shops, side by side.",
      "We make reTable, so we are not neutral. We took the facts about other companies from their own websites on 29 November 2026. Prices and features change, so check before you decide.",
    ],
    sections: [
      {
        heading: "Monthly prices",
        paragraphs: [
          "reTable costs more than the others to start, has no free plan, and has no guest limit.",
        ],
        table: {
          label: "Monthly prices of five loyalty card services",
          columns: [
            "Service",
            "First paid plan",
            "Second plan",
            "Third plan",
            "Guest limit on first paid plan",
            "Try before paying",
          ],
          rows: [
            ["Lekka", "R249", "R499", "R999", "250", "Free plan, up to 50 customers"],
            ["SME Loyalty", "R299", "R499", "No third plan", "No limit", "14 day trial"],
            ["Preepoints", "R299", "R599", "R999", "250 active a month", "30 day trial"],
            ["Rewardfinity", "R349", "R699", "No third plan", "None listed", "60 day trial"],
            [
              "reTable",
              "R399",
              "R749",
              "R2,999, we run it for you",
              "No limit",
              "30 day trial on the first two plans",
            ],
          ],
        },
        after: [
          "Plans include different things. reTable also charges R300 once for setup, and R0.45 for each SMS (some plans include free ones). Lekka and SME Loyalty list 20% off if you pay yearly.",
        ],
      },
      {
        heading: "What Lekka lists",
        paragraphs: [],
        list: [
          "A free plan for up to 50 customers. Customers scan a QR code and need no app.",
          "From R249: birthday treats, plus messages by email and inside the app.",
          "From R499: your own branding, bring a friend, Google review requests and AI reports. Staff logins cost R25 each a month.",
          "R999 includes 3 branches, with room for 5.",
        ],
      },
      {
        heading: "What SME Loyalty lists",
        paragraphs: [],
        list: [
          "Points that guests turn into rewards.",
          "R299 includes up to 10 messages a month to win guests back.",
          "R499 makes those messages automatic and unlimited, with extra reports.",
          "No setup fee. Cancel any time.",
        ],
      },
      {
        heading: "What Preepoints lists",
        paragraphs: [],
        list: [
          "Cashback, or rewards after a set number of visits.",
          "Messages on WhatsApp.",
          "R599 adds guest levels and WhatsApp messages that send themselves.",
          "R999 adds WhatsApp messages to many guests at once.",
        ],
      },
      {
        heading: "What Rewardfinity lists",
        paragraphs: [],
        list: [
          "Points, stamps, promo codes and games, including a spin wheel.",
          "R699 adds gift card rewards.",
          "SMS, email and WhatsApp may need separate setup and payment.",
        ],
      },
      {
        heading: "What reTable offers",
        paragraphs: [],
        list: [
          "A card made for you. Your first custom card design comes with setup.",
          "Offers by SMS and phone alerts. SMS reaches guests even without mobile data.",
          "Stamps your staff control. Each stamp is added at the till with a staff PIN. Add as many staff as you like at no extra cost.",
          "Reasons to come back. Spin wheel, visit challenges, new dish challenges and bring a friend rewards, from R749.",
          "No guest limit. Your price does not go up when more guests join.",
          "Someone to run it. On the R2,999 plan we write your offers and you approve each one.",
        ],
      },
      {
        heading: "Which one should you pick?",
        paragraphs: [],
        table: {
          label: "Which service to look at",
          columns: ["If you want", "Look at"],
          rows: [
            ["To start free with a small guest list", "Lekka"],
            ["The lowest monthly price listed here", "Lekka, at R249"],
            ["Points, with messages that win guests back", "SME Loyalty"],
            ["WhatsApp messages", "Preepoints"],
            ["A long free trial and games", "Rewardfinity"],
            ["SMS offers, a custom card, or someone to run it for you", "reTable"],
          ],
        },
      },
      {
        heading: "Sources",
        paragraphs: ["Checked on 29 November 2026."],
        links: [
          { label: "Lekka pricing", href: "https://lekkacard.co.za/vendor/pricing" },
          { label: "Lekka loyalty card page", href: "https://lekkacard.co.za/free-loyalty-card-app" },
          { label: "SME Loyalty", href: "https://smeloyalty.co.za/" },
          { label: "Preepoints", href: "https://preepoints.co.za/" },
          { label: "Rewardfinity South Africa", href: "https://rewardfinity.com/south-africa" },
          { label: "Rewardfinity pricing", href: "https://rewardfinity.com/pricing?country=ZA" },
        ],
        after: [
          "If you work for one of these companies and something here is wrong, tell us and we will fix it.",
        ],
      },
    ],
  },
  {
    slug: "why-the-card-still-works",
    title: "Why a card on the counter still works",
    date: "2026-10-28",
    readMinutes: 4,
    excerpt:
      "Apps come and go, but a visible card that fills up keeps bringing people back. The research behind the humble punch card, and how reTable puts it on your phone.",
    sections: [
      {
        heading: "You can see the gap",
        paragraphs: [
          "A loyalty card works because you can see it filling up. Six stamps in, four to go, and suddenly a Tuesday sandwich includes a visit to your counter. Researchers call it the goal gradient effect: people move faster when the reward is in sight.",
          "That is also why a card hidden inside an app with a login screen loses most of its power. If the guest cannot see the gap, there is no pull.",
        ],
      },
      {
        heading: "The card without the cardboard",
        paragraphs: [
          "reTable keeps the card idea and drops the login. A QR code at the till opens the guest's card in their browser in one scan. No app to download, no password to forget, and the stamps sit right there, filling towards the reward you chose.",
          "The restaurant still sees something the cardboard never gave you: which guests are one stamp away, which ones have not been back in a month, and how many visits a week your card is pulling.",
        ],
      },
      {
        heading: "Where to start",
        paragraphs: [
          "Pick a reward the guest actually wants and can reach in eight to ten visits. Anything further away and the goal gradient is too weak to change a habit. Then print the QR pack and put it where the till meets the guest.",
          "You can read the study on the goal gradient effect from Columbia Business School (2006) here: https://www.columbia.edu/~rk566/Session4/Goal-Gradient_Illusionary_Goal_Progress.pdf",
        ],
      },
    ],
  },
  {
    slug: "work-your-quiet-day",
    title: "Work your quiet day",
    date: "2026-10-21",
    readMinutes: 3,
    excerpt:
      "Every cafe has a Tuesday nobody wants. A double stamp day aimed at the quiet day fills it without discounting your busy Saturday.",
    sections: [
      {
        heading: "Discounts tax the good days",
        paragraphs: [
          "The obvious fix for a slow day is a discount. But a discount does not know a Tuesday from a Saturday, and regulars who would have come anyway pay less for the same plate.",
          "A quieter tool is a bonus that only lands on the day you choose. A double stamp day pays an extra stamp on the quiet weekday only, every week, so the Saturday crowd never feels it and the Tuesday starts to feel like the clever day to visit.",
        ],
      },
      {
        heading: "Two weeks is a habit",
        paragraphs: [
          "Habits take repetition. Pair the double day with a streak: guests who visit twice a week for a few weeks earn a bonus run of stamps. A missed week pauses the run rather than wiping it, so one bad week does not destroy a regular's progress.",
          "reTable runs both tools from one cap: a monthly bonus stamp budget the owner sets. When it is used up, the bonus stamps pause until the first of the month, so the give-away stays affordable whatever happens.",
        ],
      },
      {
        heading: "How to choose the day",
        paragraphs: [
          "Use your quietest hour, not your worst day. A double stamp day across a slow lunch window usually beats rewarding an entire dead weekday. Then keep the wording simple at the till: stamp twice today, one more visit sooner.",
          "Bonus days work best when they are limited and predictable. Say the same thing every week, and let the extra stamp do the persuading.",
        ],
      },
    ],
  },
  {
    slug: "three-messages-worth-the-airtime",
    title: "Three messages worth the airtime",
    date: "2026-10-14",
    readMinutes: 4,
    excerpt:
      "Most loyalty SMS goes out too often and reads like a flyer. Three message types earn their keep, and one habit keeps guests in charge.",
    sections: [
      {
        heading: "Say something they asked to hear",
        paragraphs: [
          "The guests on your list opted in once, usually at the counter. They did not sign up for weekly specials. The messages that keep opt-ins are the ones about their card: your reward is ready, you are one stamp away, or a simple thank you for a good month.",
          "The reward earned message is the strongest of the three. A guest who has earned their reward and is told about it comes back to collect, and the collection visit is where the next card starts.",
        ],
      },
      {
        heading: "The miss you message, done right",
        paragraphs: [
          "A guest who has not visited in a while is worth one quiet nudge, not a series. reTable's miss you offer waits a fortnight or more after the last visit, shows once, and moves on. Held back offers with a cooldown keep a small venue's SMS bill calm.",
          "Every message still carries a STOP line, the weekly cap and the monthly budget apply, and a guest who replies STOP is out of every send until they say otherwise.",
        ],
      },
      {
        heading: "A number you can check",
        paragraphs: [
          "Judge messages by visits, not clicks. After a campaign, compare the week with the weeks before it. If a campaign cannot beat a quiet thank you at bringing people back, run the thank you instead.",
        ],
      },
    ],
  },
];

export function findBlogPost(slug: string): BlogPost | undefined {
  return blogPosts.find((post) => post.slug === slug);
}

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("en-ZA", { dateStyle: "long" }).format(new Date(`${iso}T00:00:00Z`));
}
