<script lang="ts">
  import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, UserRound, X } from "lucide-svelte";
  import LogoMark from "./LogoMark.svelte";

  type AuthMode = "login" | "signup";

  let {
    open = false,
    initialMode = "login",
    busy = false,
    onClose,
    onSubmit
  }: {
    open: boolean;
    initialMode?: AuthMode;
    busy: boolean;
    onClose: () => void;
    onSubmit: (mode: AuthMode, input: { email: string; password: string; name?: string }) => Promise<{ ok: boolean; error?: string }>;
  } = $props();

  let mode = $state<AuthMode>("login");
  let name = $state("");
  let email = $state("");
  let password = $state("");
  let showPassword = $state(false);
  let error = $state<string | null>(null);
  let emailInput: HTMLInputElement | undefined = $state();

  $effect(() => {
    if (!open) return;
    mode = initialMode;
    error = null;
    password = "";
    queueMicrotask(() => emailInput?.focus());
  });

  function switchMode(next: AuthMode) {
    mode = next;
    error = null;
  }

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    error = null;
    const cleanEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      error = "Enter a valid email address.";
      return;
    }
    if (password.length < 8) {
      error = "Use at least 8 characters for your password.";
      return;
    }
    const result = await onSubmit(mode, { email: cleanEmail, password, name: name.trim() });
    if (result.ok) {
      password = "";
      onClose();
    } else {
      error = result.error ?? "That didn’t work. Please try again.";
    }
  }
</script>

{#if open}
  <div class="auth-backdrop" role="presentation" onmousedown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
    <div class="auth-dialog" role="dialog" aria-modal="true" aria-labelledby="auth-title" tabindex="-1">
      <button class="auth-close" onclick={onClose} aria-label="Close sign in" disabled={busy}>
        <X size={18} />
      </button>

      <div class="auth-brand">
        <LogoMark size={44} />
        <span class="auth-brand-copy">
          <small>TALK2ME CLOUD</small>
          <strong>Your words, everywhere.</strong>
        </span>
      </div>

      <div class="auth-heading">
        <h2 id="auth-title">{mode === "login" ? "Welcome back." : "Make it yours."}</h2>
        <p>
          {mode === "login"
            ? "Sign in to pick up your notes and drafts on any device."
            : "One quiet account for every transcript, phone, and computer."}
        </p>
      </div>

      <div class="auth-tabs" role="tablist" aria-label="Account action">
        <button type="button" role="tab" aria-selected={mode === "login"} class={mode === "login" ? "is-active" : ""} onclick={() => switchMode("login")}>Sign in</button>
        <button type="button" role="tab" aria-selected={mode === "signup"} class={mode === "signup" ? "is-active" : ""} onclick={() => switchMode("signup")}>Create account</button>
      </div>

      <form class="auth-form" onsubmit={submit}>
        {#if mode === "signup"}
          <label class="auth-field">
            <span>Your name <em>optional</em></span>
            <span class="auth-input">
              <UserRound size={17} />
              <input bind:value={name} autocomplete="name" placeholder="How should we greet you?" maxlength="60" />
            </span>
          </label>
        {/if}

        <label class="auth-field">
          <span>Email</span>
          <span class="auth-input">
            <Mail size={17} />
            <input bind:this={emailInput} type="email" bind:value={email} autocomplete="email" inputmode="email" placeholder="you@example.com" required />
          </span>
        </label>

        <label class="auth-field">
          <span>Password</span>
          <span class="auth-input">
            <LockKeyhole size={17} />
            <input
              type={showPassword ? "text" : "password"}
              bind:value={password}
              autocomplete={mode === "login" ? "current-password" : "new-password"}
              placeholder={mode === "signup" ? "At least 8 characters" : "Your password"}
              required
            />
            <button type="button" class="auth-eye" onclick={() => (showPassword = !showPassword)} aria-label={showPassword ? "Hide password" : "Show password"}>
              {#if showPassword}<EyeOff size={17} />{:else}<Eye size={17} />{/if}
            </button>
          </span>
        </label>

        {#if error}<p class="auth-error" role="alert">{error}</p>{/if}

        <button class="button button-primary auth-submit" type="submit" disabled={busy}>
          <span>{busy ? "One moment…" : mode === "login" ? "Sign in to sync" : "Create my account"}</span>
          {#if !busy}<ArrowRight size={17} />{/if}
        </button>
      </form>

      <p class="auth-privacy">
        <ShieldCheck size={15} />
        <span>
          Your audio never leaves this device. Only text notes and drafts sync.
          {" "}<a href="/privacy" target="_blank" rel="noreferrer">Privacy</a>
        </span>
      </p>

      <p class="auth-switch">
        {mode === "login" ? "New to Talk2Me?" : "Already have an account?"}{" "}
        <button type="button" onclick={() => switchMode(mode === "login" ? "signup" : "login")}>
          {mode === "login" ? "Create one" : "Sign in"}
        </button>
      </p>
    </div>
  </div>
{/if}
