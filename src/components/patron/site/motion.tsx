import { useEffect, useRef, useState, type ReactNode } from "react";
import { prefersReducedMotion } from "@/components/patron/motion";
import { Phone } from "./ui";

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
