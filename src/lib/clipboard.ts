export async function copyText(text: string): Promise<void> {
  if (!text.trim()) throw new Error("There is no text to copy yet.");
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.focus();
    area.select();
    document.execCommand("copy");
    area.remove();
  }
}

export interface DesktopBridge {
  typeText: (text: string) => Promise<{ ok: boolean; method: string }>;
  hideWindow?: () => Promise<void>;
  platform?: string;
}

export function desktopBridge(): DesktopBridge | undefined {
  return (window as Window & { talk2meDesktop?: DesktopBridge }).talk2meDesktop;
}

export async function typeAnywhere(text: string): Promise<"native" | "copied" | "shared"> {
  const bridge = desktopBridge();
  if (bridge) {
    try {
      const result = await bridge.typeText(text);
      if (!result || result.ok) return "native";
    } catch {
      // Fall back to the clipboard if the optional desktop bridge is unavailable.
    }
  }

  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  if (isMobile && navigator.share) {
    try {
      await navigator.share({ text, title: "Talk2Me transcript" });
      return "shared";
    } catch (error) {
      if ((error as Error).name === "AbortError") throw error;
    }
  }

  await copyText(text);
  return "copied";
}
