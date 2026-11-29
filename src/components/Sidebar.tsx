import {
  AudioLines,
  Cloud,
  Download,
  LibraryBig,
  SlidersHorizontal,
  Sparkles
} from "lucide-react";
import type { SyncState, View } from "../lib/types";
import { Logo } from "./Logo";

interface SidebarProps {
  view: View;
  onNavigate: (view: View) => void;
  noteCount: number;
  engineReady: boolean;
  installed: boolean;
  signedIn: boolean;
  syncState: SyncState;
  onInstall: () => void;
  mobileOpen?: boolean;
  onClose?: () => void;
}

const NAV = [
  { id: "studio" as const, label: "Studio", icon: AudioLines, hint: "Dictate" },
  { id: "library" as const, label: "Library", icon: LibraryBig, hint: "Notes" },
  { id: "account" as const, label: "Account", icon: Cloud, hint: "Sync" },
  { id: "settings" as const, label: "Settings", icon: SlidersHorizontal, hint: "Tune" }
];

export function Sidebar({ view, onNavigate, noteCount, engineReady, installed, signedIn, syncState, onInstall, mobileOpen, onClose }: SidebarProps) {
  return (
    <aside className={`sidebar ${mobileOpen ? "is-open" : ""}`}>
      <button className="sidebar-close" onClick={onClose} aria-label="Close menu">×</button>
      <button className="sidebar-brand" onClick={() => onNavigate("studio")} aria-label="Talk2Me home">
        <Logo size={42} />
        <span className="brand-tag">VOICE STUDIO</span>
      </button>

      <nav className="sidebar-nav" aria-label="Main navigation">
        <span className="nav-label">Workspace</span>
        {NAV.map(({ id, label, icon: Icon, hint }) => (
          <button
            key={id}
            className={`nav-item ${view === id ? "is-active" : ""}`}
            onClick={() => onNavigate(id)}
            aria-current={view === id ? "page" : undefined}
          >
            <span className="nav-icon"><Icon size={19} strokeWidth={1.8} /></span>
            <span className="nav-copy">
              <span>{label}</span>
              <small>{hint}</small>
            </span>
            {id === "library" && noteCount > 0 && <span className="nav-badge">{noteCount}</span>}
            {id === "account" && signedIn && <span className={"nav-sync-dot sync-" + syncState} />}
            {view === id && <span className="nav-active-dot" />}
          </button>
        ))}
      </nav>

      <div className="sidebar-spacer" />

      <div className="offline-card">
        <span className="offline-orbit">
          <Sparkles size={17} />
        </span>
        <div>
          <strong>{engineReady ? "Engine ready" : "Private by design"}</strong>
          <p>{engineReady ? "Your voice model is cached for offline." : "Audio never leaves this device."}</p>
        </div>
        <span className={`status-dot ${engineReady ? "is-live" : ""}`} />
      </div>

      {!installed && (
        <button className="install-card" onClick={onInstall}>
          <span className="install-icon"><Download size={18} /></span>
          <span>
            <strong>Install Talk2Me</strong>
            <small>Desktop & mobile app</small>
          </span>
          <span className="install-arrow">↗</span>
        </button>
      )}

      <div className="sidebar-foot">
        <span className="privacy-seal">Audio on-device</span>
        <span className="version">v1.1</span>
      </div>
    </aside>
  );
}

export function MobileNav({
  view,
  onNavigate,
  signedIn,
  syncState
}: {
  view: View;
  onNavigate: (view: View) => void;
  signedIn: boolean;
  syncState: SyncState;
}) {
  return (
    <nav className="mobile-nav" aria-label="Mobile navigation">
      <button className={view === "studio" ? "is-active" : ""} onClick={() => onNavigate("studio")}>
        <AudioLines size={21} />
        <span>Studio</span>
      </button>
      <button className={view === "library" ? "is-active" : ""} onClick={() => onNavigate("library")}>
        <LibraryBig size={21} />
        <span>Library</span>
      </button>
      <button className="mobile-nav-record" onClick={() => onNavigate("studio")} aria-label="Record">
        <span className="mobile-rec-dot" />
      </button>
      <button className={view === "account" ? "is-active" : ""} onClick={() => onNavigate("account")}>
        <span className="mobile-account-icon">
          <Cloud size={21} />
          {signedIn && <span className={"mobile-sync-dot sync-" + syncState} />}
        </span>
        <span>Account</span>
      </button>
      <button className={view === "settings" ? "is-active" : ""} onClick={() => onNavigate("settings")}>
        <SlidersHorizontal size={21} />
        <span>Settings</span>
      </button>
    </nav>
  );
}
