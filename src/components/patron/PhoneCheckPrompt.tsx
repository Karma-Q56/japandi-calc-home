import { useState } from "react";
import { confirmPhoneCodeFn, sendPhoneCodeFn } from "@/server/live-phone-check-fns";
import { safely } from "@/lib/server-call";
import { FormField } from "@/components/patron/dash";

// On a live card, for guests who have not confirmed their mobile number. We text a code; once it
// is typed in, the restaurant's welcome treat lands on the card. Confirmed once per login.

export function PhoneCheckPrompt({ treat, onConfirmed }: { treat: string | null; onConfirmed: () => void }) {
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [notice, setNotice] = useState("");
  const [problem, setProblem] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const send = async () => {
    setBusy(true);
    setProblem("");
    const result = await safely(sendPhoneCodeFn());
    setBusy(false);
    if (result.ok) {
      setSent(true);
      setNotice(result.message);
    } else if (result.message === "Your number is already confirmed.") {
      setDone(true);
      onConfirmed();
    } else {
      setProblem(result.message);
    }
  };

  const confirm = async () => {
    setBusy(true);
    setProblem("");
    const result = await safely(confirmPhoneCodeFn({ data: { code } }));
    setBusy(false);
    if (result.ok || result.message === "Your number is already confirmed.") {
      setDone(true);
      onConfirmed();
    } else {
      setProblem(result.message);
    }
  };

  if (done) {
    return (
      <section className="gx-panel" aria-labelledby="phone-check-heading">
        <h2 id="phone-check-heading">Number confirmed.</h2>
        <p role="status">
          {treat ? `Your welcome treat is on your card: ${treat}. Show your card at the till.` : "Thank you."}
        </p>
      </section>
    );
  }

  return (
    <section className="gx-panel" aria-labelledby="phone-check-heading">
      <h2 id="phone-check-heading">{treat ? "Claim your welcome treat." : "Confirm your number."}</h2>
      <p>
        {treat
          ? `${treat}, on us. We text a code to your mobile number to check it is yours. Type it in and the treat lands on your card.`
          : "We text a code to your mobile number to check it is yours. It only takes a minute."}
      </p>
      {!sent ? (
        <div className="row-actions">
          <button type="button" className="builder-primary" disabled={busy} onClick={() => void send()}>
            Text me a code
          </button>
        </div>
      ) : (
        <>
          {notice && <p role="status">{notice}</p>}
          <FormField label="The 6 numbers from the text" hint="The code works for 10 minutes.">
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={12}
              value={code}
              onChange={(event) => setCode(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !busy) void confirm();
              }}
            />
          </FormField>
          <div className="row-actions">
            <button type="button" className="builder-primary" disabled={busy} onClick={() => void confirm()}>
              Confirm my number
            </button>
            <button type="button" className="builder-secondary" disabled={busy} onClick={() => void send()}>
              Send a new code
            </button>
          </div>
        </>
      )}
      {problem && (
        <p className="field-error" role="alert">
          {problem}
        </p>
      )}
    </section>
  );
}
