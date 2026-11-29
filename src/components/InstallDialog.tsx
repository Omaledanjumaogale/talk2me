import { Check, Download, MoreVertical, PlusSquare, Share, Smartphone, X } from "lucide-react";

interface InstallDialogProps {
  open: boolean;
  installed: boolean;
  canPrompt: boolean;
  isIOS: boolean;
  onClose: () => void;
  onInstall: () => void;
}

export function InstallDialog({ open, installed, canPrompt, isIOS, onClose, onInstall }: InstallDialogProps) {
  if (!open) return null;
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <div className="install-dialog" role="dialog" aria-modal="true" aria-labelledby="install-title" onMouseDown={(event) => event.stopPropagation()}>
        <button className="modal-close" onClick={onClose} aria-label="Close"><X size={18} /></button>
        <div className="install-hero">
          <div className="install-app-icon">
            <img src="/logo-mark.svg" alt="" width={84} height={84} />
            <span className="install-badge"><Download size={12} /></span>
          </div>
          <span className="eyebrow">Install Talk2Me</span>
          <h2 id="install-title">{installed ? "You’re all set." : "Your studio, one tap away."}</h2>
          <p>
            {installed
              ? "Talk2Me is already installed. Open it from your home screen, dock, or app launcher."
              : "Install for a full-screen, offline voice studio with its own icon — no app store required."}
          </p>
        </div>

        {installed ? (
          <div className="install-success"><Check size={18} /> Installed and ready</div>
        ) : canPrompt ? (
          <button className="button button-primary install-main-button" onClick={onInstall}>
            <Download size={17} /> Install Talk2Me
          </button>
        ) : isIOS ? (
          <div className="install-steps">
            <div><span>1</span><p>Tap the <strong>Share</strong> button in Safari <Share size={15} className="inline-icon" /></p></div>
            <div><span>2</span><p>Scroll and choose <strong>Add to Home Screen</strong> <PlusSquare size={15} className="inline-icon" /></p></div>
            <div><span>3</span><p>Tap <strong>Add</strong> — the Talk2Me icon appears on your home screen.</p></div>
          </div>
        ) : (
          <div className="install-steps">
            <div><span>1</span><p>Open Talk2Me in Chrome, Edge, or Brave.</p></div>
            <div><span>2</span><p>Open the browser menu <MoreVertical size={15} className="inline-icon" /> and choose <strong>Install Talk2Me</strong>.</p></div>
            <div><span>3</span><p>Launch it like any desktop app — your notes and model stay available offline.</p></div>
          </div>
        )}

        <div className="install-note">
          <Smartphone size={16} />
          <span>Available on Android, iPhone, iPad, Windows, macOS, and Linux through your browser.</span>
        </div>
      </div>
    </div>
  );
}
