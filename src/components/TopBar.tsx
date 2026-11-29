import { Cloud, Download, Menu, Moon, Sun, Monitor, Sparkles } from "lucide-react";
import type { CloudUser } from "../lib/cloud";
import type { SyncState, ThemeMode, View } from "../lib/types";
import { LogoMark } from "./Logo";

interface TopBarProps {
  view: View;
  theme: ThemeMode;
  installed: boolean;
  user: CloudUser | null;
  syncState: SyncState;
  onMenu: () => void;
  onTheme: () => void;
  onInstall: () => void;
  onAccount: () => void;
}

const TITLES: Record<View, { eyebrow: string; title: string }> = {
  studio: { eyebrow: "Voice studio", title: "Make words happen" },
  library: { eyebrow: "Your archive", title: "Every word, kept" },
  account: { eyebrow: "Your account", title: "One studio, everywhere" },
  settings: { eyebrow: "Make it yours", title: "Studio settings" }
};

const SYNC_COPY: Record<SyncState, string> = {
  local: "Local only",
  syncing: "Syncing…",
  synced: "Synced",
  offline: "Offline",
  error: "Sync issue"
};

function shortName(user: CloudUser): string {
  return user.name.trim().split(/\s+/)[0] || user.email.split("@")[0] || "Account";
}

export function TopBar({ view, theme, installed, user, syncState, onMenu, onTheme, onInstall, onAccount }: TopBarProps) {
  return (
    <header className="topbar">
      <div className="topbar-brand">
        <button className="icon-button mobile-menu" onClick={onMenu} aria-label="Open menu">
          <Menu size={20} />
        </button>
        <LogoMark size={30} />
        <div>
          <span className="topbar-eyebrow">{TITLES[view].eyebrow}</span>
          <span className="topbar-title">{TITLES[view].title}</span>
        </div>
      </div>

      <div className="topbar-actions">
        <span className="topbar-privacy">
          <Sparkles size={13} />
          <span>On-device</span>
        </span>
        <button
          className={"account-chip " + (user ? "is-user " : "") + "sync-" + syncState}
          onClick={onAccount}
          aria-label={user ? "Open account and sync dashboard" : "Sign in to sync across devices"}
        >
          <span className="account-chip-avatar">
            {user ? (user.name.trim() || user.email).slice(0, 1).toUpperCase() : <Cloud size={16} />}
            <span className="account-chip-dot" />
          </span>
          <span className="account-chip-copy">
            <strong>{user ? shortName(user) : "Sign in"}</strong>
            <small>{user ? SYNC_COPY[syncState] : "Sync devices"}</small>
          </span>
        </button>
        <button className="icon-button" onClick={onTheme} aria-label="Change theme">
          {theme === "dark" ? <Moon size={18} /> : theme === "light" ? <Sun size={18} /> : <Monitor size={18} />}
        </button>
        {!installed && (
          <button className="button button-ghost topbar-install" onClick={onInstall}>
            <Download size={16} />
            <span>Install app</span>
          </button>
        )}
      </div>
    </header>
  );
}
