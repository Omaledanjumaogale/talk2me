/// <reference types="vite/client" />

interface Window {
  talk2meDesktop?: {
    typeText: (text: string) => Promise<{ ok: boolean; method: string }>;
    hideWindow?: () => Promise<void>;
    platform?: string;
  };
  documentPictureInPicture?: {
    requestWindow: (options: { width: number; height: number }) => Promise<Window>;
    window?: Window | null;
  };
}
