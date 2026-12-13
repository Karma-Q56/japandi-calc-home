import { useEffect, useState } from "react";
import { BirthdayFields } from "@/components/patron/BirthdayFields";
import { birthdayFieldsProblem } from "@/lib/birthday";
import { setMyBirthdayFn } from "@/server/live-birthday-fns";

// On a live card, for guests who have not given their birthday yet. Saved once to their login,
// so every restaurant they join can spoil them. "Not now" hides it on this phone.

const HIDDEN_KEY = "patron.birthday-prompt.hidden";

export function BirthdayPrompt() {
  const [hidden, setHidden] = useState(true);
  const [day, setDay] = useState("");
  const [month, setMonth] = useState("");
  const [notice, setNotice] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    try {
      setHidden(window.localStorage.getItem(HIDDEN_KEY) === "1");
    } catch {
      setHidden(false);
    }
  }, []);

  if (hidden) return null;

  const notNow = () => {
    try {
      window.localStorage.setItem(HIDDEN_KEY, "1");
    } catch {
      // Private browsing: it just shows again next time.
    }
    setHidden(true);
  };

  const save = async () => {
    const problem = birthdayFieldsProblem(day, month) ?? (!day ? "Choose the day and month." : null);
    if (problem) return setNotice(problem);
    setBusy(true);
    const result = await setMyBirthdayFn({ data: { day: Number(day), month: Number(month) } }).catch(() => ({
      ok: false as const,
      message: "Your birthday was not saved. Try again.",
    }));
    setBusy(false);
    setNotice(result.message);
    if (result.ok) setSaved(true);
  };

  return (
    <section className="gx-panel" aria-labelledby="birthday-prompt-heading">
      <h2 id="birthday-prompt-heading">When is your birthday?</h2>
      {saved ? (
        <p role="status">{notice}</p>
      ) : (
        <>
          <BirthdayFields
            day={day}
            month={month}
            onDay={setDay}
            onMonth={setMonth}
            label=""
            hint="Day and month only, never the year. Restaurants on reTable can spoil you on your birthday."
          />
          <div className="row-actions">
            <button type="button" className="builder-secondary" disabled={busy} onClick={() => void save()}>
              Save my birthday
            </button>
            <button type="button" className="builder-secondary" onClick={notNow}>
              Not now
            </button>
          </div>
          {notice && (
            <p className="field-error" role="alert">
              {notice}
            </p>
          )}
        </>
      )}
    </section>
  );
}
