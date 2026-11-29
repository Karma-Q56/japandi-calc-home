import { useEffect, useRef, useState, type ReactNode } from "react";
import { prefersReducedMotion } from "@/components/patron/motion";
import { Phone } from "./ui";

/**
 * A large sentence whose words light up as the page scrolls past it.
 * Without scripts, or with reduced motion, every word is simply shown.
 */
export function WordLight({ text }: { text: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [progress, setProgress] = useState(1);
  useEffect(() => {
    if (prefersReducedMotion()) return;
    const node = ref.current;
    if (!node) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const box = node.getBoundingClientRect();
      const screen = window.innerHeight;
      const travelled = (screen * 0.88 - box.top) / (box.height + screen * 0.35);
      setProgress(Math.min(1, Math.max(0, travelled)));
    };
    const queue = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    return () => {
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);
  const words = text.split(" ");
  const lit = Math.round(progress * words.length);
  return (
    <p ref={ref} className="mk-statement">
      {words.map((word, index) => (
        <span key={`${word}-${index}`} className={index < lit ? "is-lit" : undefined}>
          {word}{" "}
        </span>
      ))}
    </p>
  );
}

export type StoryStep = { title: string; text: string; screen: ReactNode };

/**
 * Steps on the left, a phone that stays in place on the right and changes with
 * the step in the middle of the screen. Small screens show each picture inline.
 */
export function Story({ steps }: { steps: StoryStep[] }) {
  const [active, setActive] = useState(0);
  const items = useRef<(HTMLLIElement | null)[]>([]);
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset["step"]));
        }
      },
      { rootMargin: "-48% 0px -48% 0px" },
    );
    items.current.forEach((item) => item && observer.observe(item));
    return () => observer.disconnect();
  }, [steps.length]);
  return (
    <div className="mk-story">
      <ol className="mk-story-steps">
        {steps.map((step, index) => (
          <li
            key={step.title}
            ref={(node) => {
              items.current[index] = node;
            }}
            data-step={index}
            className={index === active ? "is-on" : undefined}
          >
            <span className="mk-story-number">{index + 1}</span>
            <h3>{step.title}</h3>
            <p>{step.text}</p>
            <div className="mk-story-inline" aria-hidden="true">
              <Phone>{step.screen}</Phone>
            </div>
          </li>
        ))}
      </ol>
      <div className="mk-story-stage" aria-hidden="true">
        <Phone>
          {steps.map((step, index) => (
            <div key={step.title} className={`mk-story-screen${index === active ? " is-on" : ""}`}>
              {step.screen}
            </div>
          ))}
        </Phone>
        <div className="mk-story-dots">
          {steps.map((step, index) => (
            <i key={step.title} className={index === active ? "is-on" : undefined} />
          ))}
        </div>
      </div>
    </div>
  );
}
