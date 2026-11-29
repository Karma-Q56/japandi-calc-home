import { useEffect, useRef, useState, type CSSProperties, type FocusEvent } from "react";
import { ArrowRight, Gift, Stamp, Volume2, VolumeX } from "lucide-react";
import { Lamp, Scene, Skyline, Tree, Walker, type SceneName } from "./art";
import { Confetti } from "./Confetti";
import { motionAllowed, tada, thunk } from "./effects";
import { sceneryAt } from "./sky";

type Shop = {
  sign: string;
  title: string;
  text: string;
  scene: SceneName;
  roof: "flat" | "peak" | "round" | "step";
  wall: string;
  trim: string;
  stripe: string;
  glow: string;
};

const shops: Shop[] = [
  {
    sign: "Morning Cup",
    title: "Scan the code.",
    text: "Point your phone at the sign on the counter. Make one free account. Your card opens.",
    scene: "scan",
    roof: "peak",
    wall: "#ff8a66",
    trim: "#8c2f5c",
    stripe: "#c2321f",
    glow: "#ffd23f",
  },
  {
    sign: "Corner Bakery",
    title: "No app. No paper.",
    text: "Your card lives on your phone. It cannot get lost at the bottom of your bag.",
    scene: "paper",
    roof: "round",
    wall: "#ffc94d",
    trim: "#b8541f",
    stripe: "#2f7d6d",
    glow: "#ff9ad4",
  },
  {
    sign: "The Pie Window",
    title: "Buy. Get a stamp.",
    text: "Pay as you always do. The staff add your stamp with their own secret PIN.",
    scene: "pin",
    roof: "step",
    wall: "#57d6b1",
    trim: "#1f5c66",
    stripe: "#3b2670",
    glow: "#3ee6b0",
  },
  {
    sign: "Noodle Nook",
    title: "Full card? Free treat.",
    text: "Show your full card at the till. The staff give you your reward.",
    scene: "reward",
    roof: "flat",
    wall: "#ff7aa8",
    trim: "#7a1f4f",
    stripe: "#17102f",
    glow: "#ff7ac6",
  },
  {
    sign: "Sweet Spot",
    title: "Spin to win.",
    text: "Some places give you a spin on a prize wheel. You never pay to spin.",
    scene: "wheel",
    roof: "round",
    wall: "#a58bff",
    trim: "#3b2670",
    stripe: "#c2321f",
    glow: "#ffd23f",
  },
  {
    sign: "Juice Stop",
    title: "Take a challenge.",
    text: "Some places give extra stamps when you visit more often.",
    scene: "goal",
    roof: "peak",
    wall: "#b8e356",
    trim: "#3f6b1f",
    stripe: "#b8541f",
    glow: "#c8ff5a",
  },
  {
    sign: "Grill House",
    title: "Offers only if you say yes.",
    text: "Want deals by SMS? You choose. Reply STOP to stop them.",
    scene: "sms",
    roof: "step",
    wall: "#ff9f45",
    trim: "#8a2a14",
    stripe: "#17102f",
    glow: "#ff8a66",
  },
  {
    sign: "Moon Diner",
    title: "One account. Many places.",
    text: "Make one free account. Then join each place you love.",
    scene: "places",
    roof: "flat",
    wall: "#63b7ff",
    trim: "#1f2f7a",
    stripe: "#3b2670",
    glow: "#8fd6ff",
  },
];

/**
 * Shortest screen on which the walk starts, and the height under which it stops
 * again. The gap stops a phone's moving address bar from switching back and forth.
 */
const START_HEIGHT = 540;
const STOP_HEIGHT = 500;

function clamp(value: number) {
  return Math.min(1, Math.max(0, value));
}

/**
 * The walk. Scrolling down moves the street sideways, the day turns to night and
 * every shop you reach puts a stamp on your card. With reduced motion, on a very
 * short screen or without scripts, the same shops are shown as an ordinary list.
 */
export function Street() {
  const section = useRef<HTMLElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false);
  const [earned, setEarned] = useState(0);
  const [sound, setSound] = useState(false);
  const best = useRef(0);

  useEffect(() => {
    const check = () =>
      setLive(
        (walking) =>
          motionAllowed() && window.innerHeight >= (walking ? STOP_HEIGHT : START_HEIGHT),
      );
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  useEffect(() => {
    const outer = section.current;
    const stage = view.current;
    const street = track.current;
    if (!live || !outer || !stage || !street) return;
    const part = (name: string) => stage.querySelector<HTMLElement>(name);
    const sun = part(".st-sun");
    const moon = part(".st-moon");
    const stars = part(".st-stars");
    const farRow = part(".is-far");
    const nearRow = part(".is-near");
    const ground = part(".st-ground");
    let distance = 0;
    let centres: number[] = [];
    let shown = -1;
    let frame = 0;
    let shade = -1;

    const paint = (x: number) => {
      const progress = distance ? clamp(x / distance) : 0;
      const wide = stage.clientWidth;
      const tall = stage.clientHeight;
      street.style.transform = `translate3d(${-x}px, 0, 0)`;
      if (farRow) farRow.style.transform = `translate3d(${-x * 0.1}px, 0, 0)`;
      if (nearRow) nearRow.style.transform = `translate3d(${-x * 0.28}px, 0, 0)`;
      if (ground) ground.style.backgroundPositionX = `${-x}px`;

      // Colours change in small steps, so the browser does not repaint for every pixel.
      const step = Math.round(progress * 160) / 160;
      if (step !== shade) {
        shade = step;
        const now = sceneryAt(step);
        stage.style.setProperty("--sky-top", now.top);
        stage.style.setProperty("--sky-low", now.low);
        stage.style.setProperty("--far", now.far);
        stage.style.setProperty("--near", now.near);
        stage.style.setProperty("--dark", String(now.dark));
        if (sun) sun.style.backgroundColor = now.sun;
      }
      const day = clamp(progress / 0.82);
      if (sun) {
        sun.style.transform = `translate3d(${wide * (0.06 + day * 0.8)}px, ${tall * (0.62 - Math.sin(day * Math.PI * 0.92 + 0.16) * 0.42)}px, 0)`;
        sun.style.opacity = String(1 - clamp((progress - 0.76) / 0.08));
      }
      const evening = clamp((progress - 0.7) / 0.3);
      if (moon) {
        moon.style.transform = `translate3d(0, ${(1 - evening) * tall * 0.4}px, 0)`;
        moon.style.opacity = String(clamp(evening * 2));
      }
      if (stars) stars.style.opacity = String(clamp((progress - 0.68) / 0.2));

      const reached = centres.filter((centre) => centre - x < wide * 0.6).length;
      if (reached > best.current) {
        best.current = reached;
        setEarned(reached);
      }
    };

    const target = () => {
      const room = outer.offsetHeight - stage.offsetHeight;
      return room > 0 ? clamp(-outer.getBoundingClientRect().top / room) * distance : 0;
    };
    const tick = () => {
      frame = 0;
      const goal = target();
      const gap = shown < 0 ? 0 : goal - shown;
      shown = shown < 0 || Math.abs(gap) < 0.8 ? goal : shown + gap * 0.2;
      paint(shown);
      stage.classList.toggle("is-walking", Math.abs(gap) > 1.5);
      if (gap > 1.5) stage.classList.remove("is-back");
      else if (gap < -1.5) stage.classList.add("is-back");
      if (shown !== goal) queue();
    };
    const queue = () => {
      if (!frame) frame = window.requestAnimationFrame(tick);
    };
    const measure = () => {
      distance = Math.max(0, street.offsetWidth - stage.clientWidth);
      outer.style.height = `${distance + stage.offsetHeight}px`;
      centres = Array.from(
        street.querySelectorAll<HTMLElement>("[data-shop]"),
        (shop) => shop.offsetLeft + shop.offsetWidth / 2,
      );
      shade = -1;
      queue();
    };

    measure();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", measure);
      if (frame) window.cancelAnimationFrame(frame);
      outer.style.height = "";
      street.style.transform = "";
      stage.removeAttribute("style");
      stage.classList.remove("is-walking", "is-back");
    };
  }, [live]);

  const heard = useRef(0);
  useEffect(() => {
    if (earned <= heard.current) return;
    heard.current = earned;
    if (!sound) return;
    thunk();
    if (earned === shops.length) tada();
  }, [earned, sound]);

  /** Someone using the keyboard reaches the button at the far end: walk there. */
  const showEnd = (event: FocusEvent) => {
    const outer = section.current;
    const stage = view.current;
    if (!live || !outer || !stage || !event.target.closest(".st-end")) return;
    const top = outer.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + outer.offsetHeight - stage.offsetHeight });
  };

  const full = earned >= shops.length;

  return (
    <section
      ref={section}
      className={`st-street${live ? " is-live" : ""}`}
      id="street"
      aria-labelledby="street-title"
    >
      <div ref={view} className="st-view">
        <div className="st-heavens" aria-hidden="true">
          <span className="st-stars" />
          <span className="st-sun" />
          <span className="st-moon" />
        </div>
        <Skyline seed={7} className="is-far" />
        <Skyline seed={53} className="is-near" />
        <span className="st-ground" aria-hidden="true" />

        <div className="st-hud">
          <div className="st-hudcard">
            <p aria-live="polite">
              {full ? "Card full! Just for fun" : `${earned} of ${shops.length} stamps`}
            </p>
            <span className="st-huddots" aria-hidden="true">
              {shops.map((shop, index) => (
                <i key={shop.sign} className={index < earned ? "is-on" : undefined}>
                  {index === shops.length - 1 ? <Gift /> : index < earned ? <Stamp /> : null}
                </i>
              ))}
            </span>
          </div>
          <button
            type="button"
            className="st-sound"
            aria-label="Sound"
            aria-pressed={sound}
            onClick={() => {
              if (!sound) thunk();
              setSound(!sound);
            }}
          >
            {sound ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}
          </button>
          <a className="st-skip" href="#counter">
            Skip<span> the walk</span>
          </a>
        </div>
        {full && live && <Confetti />}

        <div ref={track} className="st-track" onFocus={showEnd}>
          <div className="st-intro">
            <div className="st-signpost">
              <h2 id="street-title">Patron Street</h2>
              <p className="st-if-live">Keep scrolling to walk. Every shop gives you one stamp.</p>
              <p className="st-if-still">Eight shops show you how it works.</p>
              <small>These shops are made up examples.</small>
              <ArrowRight className="st-point" aria-hidden="true" />
            </div>
          </div>
          <ol className="st-shops">
            {shops.map((shop, index) => (
              <li
                key={shop.sign}
                data-shop
                className={`st-shop is-roof-${shop.roof}${index < earned ? " is-done" : ""}`}
                style={
                  {
                    "--wall": shop.wall,
                    "--trim": shop.trim,
                    "--stripe": shop.stripe,
                    "--glow": shop.glow,
                  } as CSSProperties
                }
              >
                <div className="st-say">
                  <span className="st-no" aria-hidden="true">
                    {index + 1}
                  </span>
                  <h3>
                    <span className="sr-only">{shop.sign}: </span>
                    {shop.title}
                  </h3>
                  <p>{shop.text}</p>
                  <span className="st-got" aria-hidden="true">
                    <Stamp />
                  </span>
                </div>
                <div className="st-house" aria-hidden="true">
                  <span className="st-roof" />
                  <span className="st-name">{shop.sign}</span>
                  <span className="st-awning" />
                  <div className="st-front">
                    <div className="st-window">
                      <Scene name={shop.scene} />
                    </div>
                    <div className="st-door">
                      <i />
                    </div>
                  </div>
                </div>
                {index % 2 === 0 ? <Lamp /> : <Tree />}
              </li>
            ))}
          </ol>
          <div className="st-end">
            <div className="st-endcard">
              <span className="st-endgift" aria-hidden="true">
                <Gift />
              </span>
              <h3>End of the street.</h3>
              <p>That is how Patron feels. Every visit gets you closer to a treat.</p>
              <a className="st-btn st-btn-night" href="/find">
                Find a place
              </a>
            </div>
          </div>
        </div>
        <Walker />
      </div>
    </section>
  );
}
