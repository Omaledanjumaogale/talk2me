<script lang="ts">
  import { ArrowRight, AudioLines, Download, FileDown, Lock, Sparkles, WifiOff } from "lucide-svelte";
  import Logo from "./Logo.svelte";
  let { onEnter, onInstall } = $props();
</script>

<div class="onboarding" role="dialog" aria-modal="true" aria-label="Welcome to Talk2Me">
  <div class="onboarding-bg" aria-hidden="true">
    <span class="onboarding-blob blob-one"></span>
    <span class="onboarding-blob blob-two"></span>
    <span class="onboarding-grid"></span>
  </div>

  <div class="onboarding-shell">
    <div class="onboarding-top">
      <Logo size={42} />
      <span class="onboarding-version"><Sparkles size={12} /> Private voice studio</span>
    </div>

    <div class="onboarding-content">
      <div class="onboarding-copy">
        <span class="hero-kicker"><span class="kicker-dot"></span> No cloud. No accounts. Just your voice.</span>
        <h1>A quieter way<br />to <em>write.</em></h1>
        <p>
          Talk2Me turns speech into polished text right on your device. Think out loud, capture
          a meeting, or draft a message — then save it, export it, or send it anywhere.
        </p>
        <div class="onboarding-actions">
          <button class="button button-primary onboarding-cta" onclick={onEnter}>
            <AudioLines size={18} /> Enter the studio <ArrowRight size={16} />
          </button>
          <button class="button button-ghost" onclick={onInstall}>
            <Download size={16} /> Install app
          </button>
        </div>
        <div class="onboarding-trust">
          <span><Lock size={13} /> 100% on-device</span>
          <span><WifiOff size={13} /> Works offline</span>
          <span><FileDown size={13} /> MD + DOCX</span>
        </div>
      </div>

      <div class="onboarding-visual" aria-hidden="true">
        <div class="welcome-orb">
          <div class="welcome-orb-inner">
            <img src="/logo-mark.svg" alt="" width="108" height="108" />
          </div>
          <span class="orb-ring ring-a"></span>
          <span class="orb-ring ring-b"></span>
          <span class="orb-spark spark-a">✦</span>
          <span class="orb-spark spark-b">✦</span>
        </div>

        <div class="welcome-card card-transcript">
          <span class="welcome-card-label"><span class="status-dot is-live"></span> Live transcript</span>
          <p>“Ideas feel different when you say them out loud.”</p>
          <span class="welcome-card-foot">0 bytes uploaded <span>·</span> 00:04</span>
        </div>

        <div class="welcome-card card-export">
          <span class="file-icon md">MD</span>
          <span><strong>Ready to go</strong><small>Markdown · Word</small></span>
          <span class="export-check">✓</span>
        </div>

        <div class="welcome-wave">
          {#each [0.3, 0.6, 0.95, 0.54, 0.78, 0.38, 0.66, 0.44, 0.84, 0.5, 0.3] as height, index}
            <span style={`height: ${height * 100}%; animation-delay: ${index * 70}ms`}></span>
          {/each}
        </div>
      </div>
    </div>

    <div class="onboarding-steps">
      <div><span>01</span><strong>Speak</strong><p>Tap the mic and talk naturally. Your audio is processed locally.</p></div>
      <div><span>02</span><strong>Shape it</strong><p>Edit, title, and polish in a calm, focused writing space.</p></div>
      <div><span>03</span><strong>Send it</strong><p>Save, export to Markdown or DOCX, or paste into any app.</p></div>
    </div>
  </div>
</div>
