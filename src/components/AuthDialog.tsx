import { useEffect, useRef, useState } from "react";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, UserRound, X } from "lucide-react";
import type { AuthMode } from "../hooks/useCloudSync";
import { LogoMark } from "./Logo";

interface AuthDialogProps {
  open: boolean;
  initialMode?: AuthMode;
  busy: boolean;
  onClose: () => void;
  onSubmit: (
    mode: AuthMode,
    input: { email: string; password: string; name?: string }
  ) => Promise<{ ok: boolean; error?: string }>;
}

export function AuthDialog({ open, initialMode = "login", busy, onClose, onSubmit }: AuthDialogProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const emailRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setError(null);
    setPassword("");
    const frame = window.requestAnimationFrame(() => emailRef.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, [initialMode, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose, open]);

  if (!open) return null;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const cleanEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      setError("Enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setError("Use at least 8 characters for your password.");
      return;
    }
    const result = await onSubmit(mode, { email: cleanEmail, password, name: name.trim() });
    if (result.ok) {
      setPassword("");
      onClose();
    } else {
      setError(result.error ?? "That didn’t work. Please try again.");
    }
  }

  return (
    <div className="auth-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <section className="auth-dialog" role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <button className="auth-close" onClick={onClose} aria-label="Close sign in" disabled={busy}>
          <X size={18} />
        </button>

        <div className="auth-brand">
          <LogoMark size={44} />
          <span className="auth-brand-copy">
            <small>TALK2ME CLOUD</small>
            <strong>Your words, everywhere.</strong>
          </span>
        </div>

        <div className="auth-heading">
          <h2 id="auth-title">{mode === "login" ? "Welcome back." : "Make it yours."}</h2>
          <p>
            {mode === "login"
              ? "Sign in to pick up your notes and drafts on any device."
              : "One quiet account for every transcript, phone, and computer."}
          </p>
        </div>

        <div className="auth-tabs" role="tablist" aria-label="Account action">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "login"}
            className={mode === "login" ? "is-active" : ""}
            onClick={() => { setMode("login"); setError(null); }}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signup"}
            className={mode === "signup" ? "is-active" : ""}
            onClick={() => { setMode("signup"); setError(null); }}
          >
            Create account
          </button>
        </div>

        <form className="auth-form" onSubmit={submit}>
          {mode === "signup" && (
            <label className="auth-field">
              <span>Your name <em>optional</em></span>
              <span className="auth-input">
                <UserRound size={17} />
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  autoComplete="name"
                  placeholder="How should we greet you?"
                  maxLength={60}
                />
              </span>
            </label>
          )}

          <label className="auth-field">
            <span>Email</span>
            <span className="auth-input">
              <Mail size={17} />
              <input
                ref={emailRef}
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                inputMode="email"
                placeholder="you@example.com"
                required
              />
            </span>
          </label>

          <label className="auth-field">
            <span>Password</span>
            <span className="auth-input">
              <LockKeyhole size={17} />
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                placeholder={mode === "signup" ? "At least 8 characters" : "Your password"}
                required
              />
              <button
                type="button"
                className="auth-eye"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </span>
          </label>

          {error && <p className="auth-error" role="alert">{error}</p>}

          <button className="button button-primary auth-submit" type="submit" disabled={busy}>
            <span>{busy ? "One moment…" : mode === "login" ? "Sign in to sync" : "Create my account"}</span>
            {!busy && <ArrowRight size={17} />}
          </button>
        </form>

        <p className="auth-privacy">
          <ShieldCheck size={15} />
          <span>
            Your audio never leaves this device. Only text notes and drafts sync.
            {" "}<a href="/privacy" target="_blank" rel="noreferrer">Privacy</a>
          </span>
        </p>

        <p className="auth-switch">
          {mode === "login" ? "New to Talk2Me?" : "Already have an account?"}{" "}
          <button type="button" onClick={() => { setMode(mode === "login" ? "signup" : "login"); setError(null); }}>
            {mode === "login" ? "Create one" : "Sign in"}
          </button>
        </p>
      </section>
    </div>
  );
}
