import {
  Check,
  ChevronRight,
  Cpu,
  Download,
  GitBranch,
  Languages,
  Laptop,
  Moon,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  SunMoon,
  Trash2,
  WandSparkles,
  WifiOff
} from "lucide-react";
import type { AppSettings, EngineStatus, ThemeMode } from "../lib/types";
import { LANGUAGES, WHISPER_MODELS, modelName } from "../lib/models";

interface SettingsViewProps {
  settings: AppSettings;
  engine: EngineStatus;
  noteCount: number;
  installed: boolean;
  nativeTyping: boolean;
  onChange: (patch: Partial<AppSettings>) => void;
  onPrepare: () => void;
  onInstall: () => void;
  onClear: () => void;
}

const THEMES: { id: ThemeMode; label: string; icon: typeof Sun }[] = [
  { id: "light", label: "Light", icon: Sun },
  { id: "dark", label: "Dark", icon: Moon },
  { id: "system", label: "System", icon: SunMoon }
];

export function SettingsView({
  settings,
  engine,
  noteCount,
  installed,
  nativeTyping,
  onChange,
  onPrepare,
  onInstall,
  onClear
}: SettingsViewProps) {
  return (
    <div className="view settings-view">
      <section className="settings-head">
        <div>
          <span className="eyebrow"><Sparkles size={14} /> Tune your studio</span>
          <h1>Make it <em>yours.</em></h1>
          <p>Choose how Talk2Me listens, looks, and fits into your day.</p>
        </div>
      </section>

      <div className="settings-layout">
        <div className="settings-main">
          <section className="settings-panel">
            <div className="settings-panel-head">
              <span className="settings-icon"><Cpu size={19} /></span>
              <div><h2>Voice engine</h2><p>Whisper runs locally in your browser — no account, no cloud.</p></div>
              <span className={`status-pill ${engine.state === "ready" ? "is-ready" : ""}`}>
                <span className={`status-dot ${engine.state === "ready" ? "is-live" : ""}`} />
                {engine.state === "ready" ? "Ready offline" : engine.state === "loading" ? "Preparing…" : "Not prepared"}
              </span>
            </div>

            <div className="model-options">
              {WHISPER_MODELS.map((model) => (
                <button
                  key={model.id}
                  className={`model-option ${settings.model === model.id ? "is-selected" : ""}`}
                  onClick={() => onChange({ model: model.id })}
                >
                  <span className="model-radio">{settings.model === model.id && <Check size={12} />}</span>
                  <span className="model-copy">
                    <strong>{model.name} <small>{model.size}</small></strong>
                    <span>{model.note}</span>
                  </span>
                  <span className="model-lang"><Languages size={12} /> 99 languages</span>
                </button>
              ))}
            </div>

            <div className="setting-row">
              <div className="setting-copy">
                <strong>Spoken language</strong>
                <span>Auto-detect works well for most voices. Pick a language for faster, sharper results.</span>
              </div>
              <label className="select-wrap">
                <Languages size={15} />
                <select value={settings.language} onChange={(event) => onChange({ language: event.target.value })}>
                  {LANGUAGES.map((language) => (
                    <option key={language.code} value={language.code}>{language.label}</option>
                  ))}
                </select>
                <ChevronRight size={14} className="select-chevron" />
              </label>
            </div>

            <div className="engine-prep">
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
              <button className="button button-primary" onClick={onPrepare} disabled={engine.state === "loading"}>
                <WandSparkles size={16} /> {engine.state === "ready" ? "Warm up engine" : "Prepare engine"}
              </button>
            </div>
            {engine.state === "loading" && (
              <div className="settings-progress">
                <span style={{ width: `${Math.max(3, engine.progress)}%` }} />
              </div>
            )}
          </section>

          <section className="settings-panel">
            <div className="settings-panel-head">
              <span className="settings-icon"><Sun size={19} /></span>
              <div><h2>Appearance</h2><p>Choose the mood that helps you think.</p></div>
            </div>
            <div className="theme-options">
              {THEMES.map(({ id, label, icon: Icon }) => (
                <button key={id} className={settings.theme === id ? "is-selected" : ""} onClick={() => onChange({ theme: id })}>
                  <span className="theme-swatch" data-theme-swatch={id}>
                    <Icon size={20} />
                  </span>
                  <span>{label}</span>
                  {settings.theme === id && <Check size={14} />}
                </button>
              ))}
            </div>
          </section>

          <section className="settings-panel">
            <div className="settings-panel-head">
              <span className="settings-icon"><Laptop size={19} /></span>
              <div><h2>Type anywhere</h2><p>Send finished words into the app you’re already using.</p></div>
              <span className="status-pill is-ready"><span className="status-dot is-live" />{nativeTyping ? "Desktop bridge on" : "Clipboard mode"}</span>
            </div>
            <div className="typing-guide">
              <div className="guide-step">
                <span>01</span>
                <div><strong>Finish your transcript</strong><p>Speak, then make any edits in the studio. Your words are always under your control.</p></div>
              </div>
              <div className="guide-step">
                <span>02</span>
                <div><strong>Tap “Type anywhere”</strong><p>{nativeTyping ? "Talk2Me will place your words directly into the active app." : "Talk2Me copies your transcript and keeps it on your clipboard."}</p></div>
              </div>
              <div className="guide-step">
                <span>03</span>
                <div><strong>Paste — or let the desktop bridge type</strong><p>On phones, use your clipboard or the share sheet. On desktop, run the optional bridge for hands-free pasting into any field.</p></div>
              </div>
            </div>
            <p className="hint-box">
              <ShieldCheck size={15} /> Browsers cannot type into other apps directly. The optional desktop companion adds that power while keeping transcription offline.
            </p>
          </section>

          <section className="settings-panel danger-panel">
            <div className="settings-panel-head">
              <span className="settings-icon"><Trash2 size={19} /></span>
              <div><h2>Your data</h2><p>{noteCount} notes stored only in this browser.</p></div>
            </div>
            <div className="danger-row">
              <span>Delete every saved note. Drafts on this device will also be cleared.</span>
              <button className="button button-danger" onClick={onClear}>Clear library</button>
            </div>
          </section>
        </div>

        <aside className="settings-aside">
          <div className="aside-card install-aside">
            <span className="aside-orb"><Smartphone size={24} /></span>
            <h3>{installed ? "Talk2Me is installed" : "Take Talk2Me with you"}</h3>
            <p>{installed ? "You’re using the installed experience. Look for the Talk2Me icon on your home screen or desktop." : "Install on your phone or desktop for a full-screen, distraction-free studio that launches like any other app."}</p>
            <button className="button button-primary" onClick={onInstall} disabled={installed}>
              <Download size={16} /> {installed ? "Already installed" : "Install Talk2Me"}
            </button>
            {installed && <span className="installed-mark"><Check size={13} /> Installed</span>}
          </div>

          <div className="aside-card privacy-aside">
            <span className="aside-orb"><WifiOff size={24} /></span>
            <h3>Private by architecture</h3>
            <p>Audio is processed in a worker on this device. No recordings are uploaded, no account is required, and no analytics follow you.</p>
            <ul>
              <li><Check size={13} /> No cloud transcription</li>
              <li><Check size={13} /> No sign-in</li>
              <li><Check size={13} /> Works offline after setup</li>
            </ul>
          </div>

          <div className="aside-card about-aside">
            <span className="aside-orb"><GitBranch size={22} /></span>
            <h3>Open & extensible</h3>
            <p>Talk2Me is an independent, open-source tribute to Handy. Built with Whisper, Transformers.js, and a lot of care for the words you speak.</p>
            <a href="https://github.com/cjpais/Handy" target="_blank" rel="noreferrer">Inspired by Handy <ChevronRight size={14} /></a>
          </div>
        </aside>
      </div>
    </div>
  );
}
