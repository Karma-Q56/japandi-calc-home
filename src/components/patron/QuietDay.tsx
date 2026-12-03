import { useRef } from 'react';
import { commercial, rand } from '@/lib/patron';
import { QUIET_DAYS, setQuietDay, useQuietDay, type QuietDay as QuietDayName } from '@/lib/quiet-day';

const ideas = [
  { day: 'Mon', title: 'Double stamp Monday', idea: 'Two stamps for anyone who came last week.', sms: 'Hi Thandi. Get two stamps at The Daily Grind today. See you soon?' },
  { day: 'Tue', title: 'Two for one Tuesday', idea: 'Two coffees for the price of one, for guests you have not seen in 30 days.', sms: 'We miss you, Thandi. Bring a friend this Tuesday. Two coffees for the price of one.' },
  { day: 'Wed', title: 'Midweek lunch', idea: 'A set lunch deal for guests who live close by.', sms: 'Hi Thandi. Our R95 lunch is on this Wednesday, 12 to 3.' },
  { day: 'Thu', title: 'Bring a friend', idea: 'Bring a friend and you both get a free dessert.', sms: 'Hi Thandi. Bring a friend on Thursday. You both get a free dessert with a meal.' },
  { day: 'Fri', title: 'Early Friday', idea: 'A deal for the slow hour before supper.', sms: 'Hi Thandi. Come early on Friday. Pay 15% less between 5 and 6.' },
  { day: 'Sat', title: 'Tea and cake', idea: 'A tea and cake deal for the late afternoon.', sms: 'Hi Thandi. Tea and a slice of cake for R65 on Saturday, from 3.' },
  { day: 'Sun', title: 'Family evening', idea: 'A Sunday supper treat for guests with a birthday this week.', sms: 'Happy birthday week, Thandi. Bring the family on Sunday. Dessert is free.' },
];
const audience = 120;

export function QuietDay() {
  const chosen = useQuietDay();
  const selected = Math.max(0, ideas.findIndex((idea) => chosen.startsWith(idea.day)));
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const fullDay = (i: number): QuietDayName =>
    QUIET_DAYS.find((day) => day.startsWith(ideas[i]!.day)) ?? 'Tuesday';
  const pick = (i: number) => { setQuietDay(fullDay(i)); refs.current[i]?.focus(); };
  const onKey = (e: React.KeyboardEvent, i: number) => {
    const n = ideas.length;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); pick((i + 1) % n); }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); pick((i - 1 + n) % n); }
    if (e.key === 'Home') { e.preventDefault(); pick(0); }
    if (e.key === 'End') { e.preventDefault(); pick(n - 1); }
  };
  const current = ideas[selected]!;
  const cost = audience * commercial.smsPrice;
  return <section className="section page-width quiet-section" id="quiet-day">
    <div data-reveal><div className="eyebrow"><span className="eyebrow-line" />Slow days</div>
    <h2 className="section-heading">Which day is your <span className="editorial">quietest?</span></h2></div>
    <div className="day-chips" role="radiogroup" aria-label="Quietest day of the week" data-reveal>
      {ideas.map((d, i) => <button key={d.day} ref={el => { refs.current[i] = el; }} type="button" role="radio" aria-checked={selected === i} tabIndex={selected === i ? 0 : -1} className="day-chip" onClick={() => pick(i)} onKeyDown={e => onKey(e, i)}>{d.day}</button>)}
    </div>
    <div className="quiet-result" key={current.day} aria-live="polite">
      <div className="quiet-copy">
        <span className="demo-label">An idea to try</span>
        <h3>{current.title}</h3>
        <p>{current.idea}</p>
        <p className="quiet-cost">An SMS to {audience} guests costs about {rand(cost)} <span>(example). Phone alerts and email are free.</span></p>
        <p className="quiet-note">This is an idea. We cannot promise a result.</p>
        <a className="text-link" href={`/contact?kind=owner&quietDay=${fullDay(selected)}#visit`}>
          Plan a {fullDay(selected)} visit
        </a>
      </div>
      <div className="sms-phone" aria-label="Example SMS a guest would receive">
        <div className="sms-phone-top">The Daily Grind</div>
        <div className="sms-bubble">{current.sms}<span>Reply STOP to stop</span></div>
      </div>
    </div>
  </section>;
}
