import { ArrowRight, AudioLines, Download, FileDown, Lock, Sparkles, WifiOff } from "lucide-react";
import { Logo } from "./Logo";

interface OnboardingProps {
  onEnter: () => void;
  onInstall: () => void;
}

export function Onboarding({ onEnter, onInstall }: OnboardingProps) {
  return (
    <div className="onboarding" role="dialog" aria-modal="true" aria-label="Welcome to Talk2Me">
      <div className="onboarding-bg" aria-hidden="true">
        <span className="onboarding-blob blob-one" />
        <span className="onboarding-blob blob-two" />
        <span className="onboarding-grid" />
      </div>

      <div className="onboarding-shell">
        <div className="onboarding-top">
          <Logo size={42} />
          <span className="onboarding-version"><Sparkles size={12} /> Private voice studio</span>
        </div>

        <div className="onboarding-content">
          <div className="onboarding-copy">
            <span className="hero-kicker"><span className="kicker-dot" /> No cloud. No accounts. Just your voice.</span>
            <h1>A quieter way<br />to <em>write.</em></h1>
            <p>
              Talk2Me turns speech into polished text right on your device. Think out loud, capture
              a meeting, or draft a message — then save it, export it, or send it anywhere.
            </p>
            <div className="onboarding-actions">
              <button className="button button-primary onboarding-cta" onClick={onEnter}>
                <AudioLines size={18} /> Enter the studio <ArrowRight size={16} />
              </button>
              <button className="button button-ghost" onClick={onInstall}>
                <Download size={16} /> Install app
              </button>
            </div>
            <div className="onboarding-trust">
              <span><Lock size={13} /> 100% on-device</span>
              <span><WifiOff size={13} /> Works offline</span>
              <span><FileDown size={13} /> MD + DOCX</span>
            </div>
          </div>

          <div className="onboarding-visual" aria-hidden="true">
            <div className="welcome-orb">
              <div className="welcome-orb-inner">
                <img src="/logo-mark.svg" alt="" width={108} height={108} />
              </div>
              <span className="orb-ring ring-a" />
              <span className="orb-ring ring-b" />
              <span className="orb-spark spark-a">✦</span>
              <span className="orb-spark spark-b">✦</span>
            </div>

            <div className="welcome-card card-transcript">
              <span className="welcome-card-label"><span className="status-dot is-live" /> Live transcript</span>
              <p>“Ideas feel different when you say them out loud.”</p>
              <span className="welcome-card-foot">0 bytes uploaded <span>·</span> 00:04</span>
            </div>

            <div className="welcome-card card-export">
              <span className="file-icon md">MD</span>
              <span><strong>Ready to go</strong><small>Markdown · Word</small></span>
              <span className="export-check">✓</span>
            </div>

            <div className="welcome-wave">
              {[0.3, 0.6, 0.95, 0.54, 0.78, 0.38, 0.66, 0.44, 0.84, 0.5, 0.3].map((height, index) => (
                <span key={index} style={{ height: `${height * 100}%`, animationDelay: `${index * 70}ms` }} />
              ))}
            </div>
          </div>
        </div>

        <div className="onboarding-steps">
          <div><span>01</span><strong>Speak</strong><p>Tap the mic and talk naturally. Your audio is processed locally.</p></div>
          <div><span>02</span><strong>Shape it</strong><p>Edit, title, and polish in a calm, focused writing space.</p></div>
          <div><span>03</span><strong>Send it</strong><p>Save, export to Markdown or DOCX, or paste into any app.</p></div>
        </div>
      </div>
    </div>
  );
}
