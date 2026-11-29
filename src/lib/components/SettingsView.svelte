<script lang="ts">
  import {
    Check, ChevronRight, Cpu, Download, GitBranch, Languages, Laptop, Moon, ShieldCheck,
    Smartphone, Sparkles, Sun, SunMoon, Trash2, WandSparkles, WifiOff
  } from "lucide-svelte";
  import type { AppSettings, EngineStatus, ThemeMode } from "$lib/types";
  import { LANGUAGES, WHISPER_MODELS, modelName } from "$lib/models";

  let {
    settings,
    engine,
    noteCount = 0,
    installed = false,
    nativeTyping = false,
    onChange,
    onPrepare,
    onInstall,
    onClear
  }: {
    settings: AppSettings;
    engine: EngineStatus;
    noteCount: number;
    installed: boolean;
    nativeTyping: boolean;
    onChange: (patch: Partial<AppSettings>) => void;
    onPrepare: () => void;
    onInstall: () => void;
    onClear: () => void;
  } = $props();

  const themes: { id: ThemeMode; label: string; icon: typeof Sun }[] = [
    { id: "light", label: "Light", icon: Sun },
    { id: "dark", label: "Dark", icon: Moon },
    { id: "system", label: "System", icon: SunMoon }
  ];

  let engineStatus = $derived(engine.state === "ready" ? "Ready offline" : engine.state === "loading" ? "Preparing…" : "Not prepared");
</script>

<div class="view settings-view">
  <section class="settings-head">
    <div>
      <span class="eyebrow"><Sparkles size={14} /> Tune your studio</span>
      <h1>Make it <em>yours.</em></h1>
      <p>Choose how Talk2Me listens, looks, and fits into your day.</p>
    </div>
  </section>

  <div class="settings-layout">
    <div class="settings-main">
      <section class="settings-panel">
        <div class="settings-panel-head">
          <span class="settings-icon"><Cpu size={19} /></span>
          <div><h2>Voice engine</h2><p>Whisper runs locally in your browser — no account, no cloud.</p></div>
          <span class={`status-pill ${engine.state === "ready" ? "is-ready" : ""}`}>
            <span class={`status-dot ${engine.state === "ready" ? "is-live" : ""}`}></span>
            {engineStatus}
          </span>
        </div>

        <div class="model-options">
          {#each WHISPER_MODELS as model}
            <button class={`model-option ${settings.model === model.id ? "is-selected" : ""}`} onclick={() => onChange({ model: model.id })}>
              <span class="model-radio">{#if settings.model === model.id}<Check size={12} />{/if}</span>
              <span class="model-copy">
                <strong>{model.name} <small>{model.size}</small></strong>
                <span>{model.note}</span>
              </span>
              <span class="model-lang"><Languages size={12} /> 99 languages</span>
            </button>
          {/each}
        </div>

        <div class="setting-row">
          <div class="setting-copy">
            <strong>Spoken language</strong>
            <span>Auto-detect works well for most voices. Pick a language for faster, sharper results.</span>
          </div>
          <label class="select-wrap">
            <Languages size={15} />
            <select value={settings.language} onchange={(event) => onChange({ language: event.currentTarget.value })}>
              {#each LANGUAGES as language}
                <option value={language.code}>{language.label}</option>
              {/each}
            </select>
            <ChevronRight size={14} class="select-chevron" />
          </label>
        </div>

        <div class="engine-prep">
          <div>
            <strong>{engine.state === "ready" ? `${modelName(settings.model)} is ready` : "Prepare once, then go offline"}</strong>
            <p>
              {engine.state === "loading"
                ? engine.detail
                : engine.state === "ready"
                  ? "The model is cached on this device. You can disconnect from the internet and keep talking."
                  : `Download the ${modelName(settings.model)} model once. After that, Talk2Me transcribes with no connection.`}
            </p>
          </div>
          <button class="button button-primary" onclick={onPrepare} disabled={engine.state === "loading"}>
            <WandSparkles size={16} /> {engine.state === "ready" ? "Warm up engine" : "Prepare engine"}
          </button>
        </div>
        {#if engine.state === "loading"}
          <div class="settings-progress"><span style={`width: ${Math.max(3, engine.progress)}%`}></span></div>
        {/if}
      </section>

      <section class="settings-panel">
        <div class="settings-panel-head">
          <span class="settings-icon"><Sun size={19} /></span>
          <div><h2>Appearance</h2><p>Choose the mood that helps you think.</p></div>
        </div>
        <div class="theme-options">
          {#each themes as { id, label, icon: Icon }}
            <button class={settings.theme === id ? "is-selected" : ""} onclick={() => onChange({ theme: id })}>
              <span class="theme-swatch" data-theme-swatch={id}><Icon size={20} /></span>
              <span>{label}</span>
              {#if settings.theme === id}<Check size={14} />{/if}
            </button>
          {/each}
        </div>
      </section>

      <section class="settings-panel">
        <div class="settings-panel-head">
          <span class="settings-icon"><Laptop size={19} /></span>
          <div><h2>Type anywhere</h2><p>Send finished words into the app you’re already using.</p></div>
          <span class="status-pill is-ready"><span class="status-dot is-live"></span>{nativeTyping ? "Desktop bridge on" : "Clipboard mode"}</span>
        </div>
        <div class="typing-guide">
          <div class="guide-step">
            <span>01</span>
            <div><strong>Finish your transcript</strong><p>Speak, then make any edits in the studio. Your words are always under your control.</p></div>
          </div>
          <div class="guide-step">
            <span>02</span>
            <div><strong>Tap “Type anywhere”</strong><p>{nativeTyping ? "Talk2Me will place your words directly into the active app." : "Talk2Me copies your transcript and keeps it on your clipboard."}</p></div>
          </div>
          <div class="guide-step">
            <span>03</span>
            <div><strong>Paste — or let the desktop bridge type</strong><p>On phones, use your clipboard or the share sheet. On desktop, run the optional bridge for hands-free pasting into any field.</p></div>
          </div>
        </div>
        <p class="hint-box">
          <ShieldCheck size={15} /> Browsers cannot type into other apps directly. The optional desktop companion adds that power while keeping transcription offline.
        </p>
      </section>

      <section class="settings-panel danger-panel">
        <div class="settings-panel-head">
          <span class="settings-icon"><Trash2 size={19} /></span>
          <div><h2>Your data</h2><p>{noteCount} notes stored only in this browser.</p></div>
        </div>
        <div class="danger-row">
          <span>Delete every saved note. Drafts on this device will also be cleared.</span>
          <button class="button button-danger" onclick={onClear}>Clear library</button>
        </div>
      </section>
    </div>

    <aside class="settings-aside">
      <div class="aside-card install-aside">
        <span class="aside-orb"><Smartphone size={24} /></span>
        <h3>{installed ? "Talk2Me is installed" : "Take Talk2Me with you"}</h3>
        <p>{installed ? "You’re using the installed experience. Look for the Talk2Me icon on your home screen or desktop." : "Install on your phone or desktop for a full-screen, distraction-free studio that launches like any other app."}</p>
        <button class="button button-primary" onclick={onInstall} disabled={installed}>
          <Download size={16} /> {installed ? "Already installed" : "Install Talk2Me"}
        </button>
        {#if installed}<span class="installed-mark"><Check size={13} /> Installed</span>{/if}
      </div>

      <div class="aside-card privacy-aside">
        <span class="aside-orb"><WifiOff size={24} /></span>
        <h3>Private by architecture</h3>
        <p>Audio is processed in a worker on this device. No recordings are uploaded, no account is required, and no analytics follow you.</p>
        <ul>
          <li><Check size={13} /> No cloud transcription</li>
          <li><Check size={13} /> No sign-in</li>
          <li><Check size={13} /> Works offline after setup</li>
        </ul>
      </div>

      <div class="aside-card about-aside">
        <span class="aside-orb"><GitBranch size={22} /></span>
        <h3>Open & extensible</h3>
        <p>Talk2Me is an independent, open-source tribute to Handy. Built with Whisper, Transformers.js, and a lot of care for the words you speak.</p>
        <a href="https://github.com/cjpais/Handy" target="_blank" rel="noreferrer">Inspired by Handy <ChevronRight size={14} /></a>
      </div>
    </aside>
  </div>
</div>
