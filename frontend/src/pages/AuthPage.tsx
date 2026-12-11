import { useState, type FormEvent } from "react";

type AuthSubmission = {
  mode: "login" | "register";
  name?: string;
  email: string;
  password: string;
};

type Props = {
  onAuthenticated: (submission: AuthSubmission) => Promise<void>;
};

export function AuthPage({ onAuthenticated }: Props) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const registering = mode === "register";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await onAuthenticated({
        mode,
        ...(registering ? { name: name.trim() } : {}),
        email: email.trim(),
        password,
      });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to authenticate. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-layout">
      <section className="auth-story">
        <a className="brand brand--light" href="/">
          <span className="brand__mark">g</span>
          gather
        </a>
        <p className="eyebrow">GO WHERE THE MOMENT IS</p>
        <h1>Make a night<br />of it.</h1>
        <p className="auth-story__copy">
          Find the shows, ideas and little moments worth showing up for.
        </p>
        <div className="auth-story__note">
          <span aria-hidden="true">✳</span>
          <span>Good plans look good on you.</span>
        </div>
        <div className="auth-story__orbit auth-story__orbit--one" />
        <div className="auth-story__orbit auth-story__orbit--two" />
      </section>

      <section className="auth-panel">
        <div className="auth-panel__inner">
          <div className="auth-panel__mobile-brand">
            <a className="brand" href="/">
              <span className="brand__mark">g</span>
              gather
            </a>
          </div>
          <p className="eyebrow">{registering ? "YOUR NEXT GOOD THING" : "WELCOME BACK"}</p>
          <h2>{registering ? "Find your people." : "Your plans await."}</h2>
          <p className="auth-panel__intro">
            {registering
              ? "Create an account and start filling your calendar."
              : "Sign in to pick up right where the good stuff begins."}
          </p>

          <form onSubmit={submit} className="auth-form">
            {registering && (
              <label className="form-field">
                <span>Your name</span>
                <input
                  autoComplete="name"
                  name="name"
                  required
                  value={name}
                  onChange={(change) => setName(change.target.value)}
                />
              </label>
            )}
            <label className="form-field">
              <span>Email address</span>
              <input
                autoComplete="email"
                name="email"
                type="email"
                required
                value={email}
                onChange={(change) => setEmail(change.target.value)}
              />
            </label>
            <label className="form-field">
              <span>Password</span>
              <input
                autoComplete={registering ? "new-password" : "current-password"}
                name="password"
                type="password"
                minLength={8}
                required
                value={password}
                onChange={(change) => setPassword(change.target.value)}
              />
            </label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button type="submit" className="button button--primary button--wide" disabled={submitting}>
              {submitting ? "One moment…" : registering ? "Create account" : "Sign in"}
              <span aria-hidden="true">↗</span>
            </button>
          </form>

          <p className="auth-switch">
            {registering ? "Already have a spot here?" : "New around here?"}{" "}
            <button
              type="button"
              onClick={() => {
                setError("");
                setMode(registering ? "login" : "register");
              }}
            >
              {registering ? "Sign in instead" : "Create an account"}
            </button>
          </p>
          <p className="auth-panel__footnote">By continuing, you agree to keep making room for the good stuff.</p>
        </div>
      </section>
    </main>
  );
}
