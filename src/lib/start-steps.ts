// The owner's "get your first guest stamped" steps. One list for the demo and live screens.
// Every step is worked out from real data, so it ticks itself when the owner does the thing.
// The goal is the first stamp at the till: that is when reTable starts working for them.

export type StartFacts = {
  hasMenu: boolean;
  hasStaff: boolean;
  hasSuburb: boolean;
  hasPicture: boolean;
  published: boolean;
  printedQr: boolean;
  hasStamp: boolean;
};

export type StartStepId = "account" | "menu" | "team" | "page" | "publish" | "qr" | "stamp";

export type StartStep = {
  id: StartStepId;
  title: string;
  /** One sentence: why it matters, in plain words. */
  why: string;
  action: string;
  href: string;
  done: boolean;
};

export function startSteps(facts: StartFacts, publishHref: string): StartStep[] {
  return [
    {
      id: "account",
      title: "Create your restaurant",
      why: "Done. Your card and page are ready to fill in.",
      action: "",
      href: "/app",
      done: true,
    },
    {
      id: "menu",
      title: "Add your menu",
      why: "Guests see it on your page. Three or four favourites is enough to start.",
      action: "Add menu items",
      href: "/app/menu",
      done: facts.hasMenu,
    },
    {
      id: "team",
      title: "Add your team",
      why: "Each person gets a PIN to give stamps at the till.",
      action: "Add a team member",
      href: "/app/team",
      done: facts.hasStaff,
    },
    {
      id: "page",
      title: "Finish your page",
      why: facts.hasPicture
        ? "Choose your neighbourhood so guests can find you."
        : "Choose your neighbourhood so guests can find you. A logo or banner picture makes it feel like yours.",
      action: "Open Your page",
      href: "/app/page",
      done: facts.hasSuburb,
    },
    {
      id: "publish",
      title: "Publish your page",
      why: "Guests can only join once your page is live.",
      action: "Publish",
      href: publishHref,
      done: facts.published,
    },
    {
      id: "qr",
      title: "Put your QR sign up",
      why: "Print it and stand it by the till. Guests scan it to get their card.",
      action: "Print your QR sign",
      href: "/app/qr",
      done: facts.printedQr,
    },
    {
      id: "stamp",
      title: "Stamp your first guest",
      why: "Open the till, find the guest and press Stamp. Your first regular is on the way.",
      action: "Open the till",
      href: "/stamp",
      done: facts.hasStamp,
    },
  ];
}

const printedKey = (slug: string) => `patron.qr-printed.${slug}`;

/** Remember on this device that the owner printed or downloaded a QR sign. Never throws. */
export function markQrPrinted(slug: string): void {
  try {
    window.localStorage.setItem(printedKey(slug), "1");
  } catch {
    // Private windows can refuse storage. The step can still be ticked by hand.
  }
}

export function qrPrinted(slug: string): boolean {
  try {
    return window.localStorage.getItem(printedKey(slug)) === "1";
  } catch {
    return false;
  }
}
