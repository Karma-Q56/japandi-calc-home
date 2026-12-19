import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { MarketingShell } from "@/components/patron/MarketingShell";
import { authClient } from "@/lib/auth-client";
import { joinReturnPath, landingForRole, type ViewerRole } from "@/lib/auth-rules";
import { PHONE_TAKEN_MESSAGE } from "@/lib/phone";
import { signOut } from "@/lib/sign-out";
import { completePhoneFn, getDataModeFn, getViewerFn } from "@/server/live";

export const Route = createFileRoute("/signup")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { next?: string; as?: "owner"; plan?: string } => {
    const next = joinReturnPath(search["next"]);
    const plan = typeof search["plan"] === "string" && /^[A-Za-z ]{1,30}$/.test(search["plan"]) ? search["plan"] : undefined;
    return {
      ...(next ? { next } : {}),
      ...(search["as"] === "owner" ? { as: "owner" as const } : {}),
      ...(plan ? { plan } : {}),
    };
  },
  loader: async () => getDataModeFn(),
  head: () => ({
    meta: [
      { title: "Create your account | reTable" },
      {
        name: "description",
        content: "One account for every loyalty card, stamp and reward on reTable.",
      },
    ],
  }),
  component: SignUpPage,
});

function SignUpPage() {
  const { mode } = Route.useLoaderData();
  const navigate = useNavigate();
  const { next, as } = Route.useSearch();
  // A restaurant owner makes a login without a mobile number, then sets up the restaurant on /app.
  const owner = as === "owner";
  // A guest who came from a join page goes back to it.
  const goOn = useCallback(
    (role: ViewerRole) => {
      if (next && role === "guest") window.location.assign(next);
      else void navigate({ to: landingForRole(role) });
    },
    [navigate, next],
  );
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [needsPhone, setNeedsPhone] = useState(false);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (mode !== "live") return;
    void getViewerFn().then((viewer) => {
      if (!viewer) return;
      if (owner && viewer.role === "guest" && !viewer.customerId) {
        void navigate({ to: "/app" });
      } else if (viewer.needsPhone) {
        setNeedsPhone(true);
        if (viewer.phoneTaken) setStatus(PHONE_TAKEN_MESSAGE);
      } else if (viewer.role !== "guest" || viewer.customerId) {
        goOn(viewer.role);
      }
    });
  }, [mode, goOn, owner, navigate]);

  const signUp = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setStatus("");
    const signUpBody = (
      owner ? { name, email, password } : { name, email, password, phoneNumber: phone }
    ) as unknown as Parameters<
      typeof authClient.signUp.email
    >[0];
    const result = await authClient.signUp.email(signUpBody);
    if (result.error) {
      setStatus("We could not create that account. Check your details and try again.");
      setBusy(false);
      return;
    }
    const viewer = await getViewerFn();
    if (!viewer) {
      setStatus("Your account was made, but the session did not start. Try signing in.");
      setBusy(false);
      return;
    }
    if (owner) {
      // Next: "Set up your restaurant", then Getting started on the home screen.
      void navigate({ to: "/app" });
      return;
    }
    if (viewer.needsPhone) {
      setNeedsPhone(true);
      if (viewer.phoneTaken) setStatus(PHONE_TAKEN_MESSAGE);
      setBusy(false);
      return;
    }
    goOn(viewer.role);
    setBusy(false);
  };

  const finishPhone = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setStatus("");
    const result = await completePhoneFn({ data: phone });
    if (!result.ok) {
      setStatus(result.message);
      setBusy(false);
      return;
    }
    goOn(result.viewer.role);
    setBusy(false);
  };

  if (mode !== "live") {
    return (
      <MarketingShell back={{ to: "/login", label: "Back to log in" }}>
        <section className="login-page page-width">
          <div className="login-card">
            <h1>Demo mode.</h1>
            <p>
              Real accounts are switched off in this preview. Use the demo accounts to look around
              {owner ? ", or talk to us to start with your restaurant." : "."}
            </p>
            <a className="builder-primary" href="/login">
              Back to log in
            </a>
          </div>
        </section>
      </MarketingShell>
    );
  }

  if (needsPhone) {
    return (
      <MarketingShell back={{ to: "/login", label: "Back to log in" }}>
        <section className="login-page page-width">
          <div className="login-card">
            <h1>One last detail.</h1>
            <p>Add the mobile number the restaurant should use for your card and messages.</p>
            <form className="login-form" onSubmit={(event) => void finishPhone(event)}>
              <label htmlFor="signup-phone">Mobile number</label>
              <input
                id="signup-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="082 123 4567"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                required
              />
              <button className="builder-primary login-continue" type="submit" disabled={busy}>
                Save and continue
              </button>
            </form>
            {status && <p className="login-status" role="alert">{status}</p>}
            <p className="login-new">
              <button className="text-link" type="button" onClick={() => void signOut("live")}>
                Log out
              </button>
            </p>
          </div>
        </section>
      </MarketingShell>
    );
  }

  return (
    <MarketingShell back={{ to: "/login", label: "Back to log in" }}>
      <section className="login-page page-width">
        <div className="login-card">
          <div className="signup-choice" role="group" aria-label="Who is this account for?">
            <a href="/signup" aria-current={owner ? undefined : "page"}>
              I collect stamps
            </a>
            <a href="/signup?as=owner" aria-current={owner ? "page" : undefined}>
              I own a restaurant
            </a>
          </div>
          <h1>{owner ? "Set up your restaurant." : "One account, every card."}</h1>
          <p className="login-lede">
            {owner
              ? "Make your login, then set up your restaurant in about a minute. Nothing is public until you publish. You start on Starter and can change plan any time."
              : "Your name and number are shared only with a restaurant after you join its card."}
          </p>
          <form className="login-form" onSubmit={(event) => void signUp(event)}>
            <label htmlFor="signup-name">{owner ? "Your name" : "Preferred name"}</label>
            <input
              id="signup-name"
              autoComplete="given-name"
              value={name}
              maxLength={40}
              onChange={(event) => setName(event.target.value)}
              required
            />
            {!owner && (
              <>
                <label htmlFor="signup-phone">Mobile number</label>
                <input
                  id="signup-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="082 123 4567"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  required
                />
              </>
            )}
            <label htmlFor="signup-email">Email address</label>
            <input
              id="signup-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
            <label htmlFor="signup-password">Password</label>
            <input
              id="signup-password"
              type="password"
              autoComplete="new-password"
              minLength={10}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
            <p className="demo-data-note">Use at least 10 letters or numbers.</p>
            <button className="builder-primary login-continue" type="submit" disabled={busy}>
              {owner ? "Create my login" : "Create my account"}
            </button>
          </form>
          <p className="login-new">
            Already have an account?{" "}
            <a href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"}>Log in</a>
          </p>
          {owner && (
            <p className="login-new">
              Want us to set it up for you? <a href="/contact?kind=owner#visit">Talk to us</a>
            </p>
          )}
          {status && (
            <p className="login-status" role="alert">
              {status}
            </p>
          )}
        </div>
      </section>
    </MarketingShell>
  );
}
