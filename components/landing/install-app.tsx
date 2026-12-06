"use client";

import { useEffect, useRef, useState } from "react";
import { Download } from "lucide-react";

interface InstallPrompt extends Event {
  prompt(): Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function InstallApp() {
  const promptEvent = useRef<InstallPrompt | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [standalone, setStandalone] = useState(true);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    const mode = matchMedia("(display-mode: standalone)");
    const device = navigator as Navigator & { standalone?: boolean };
    const syncMode = () => setStandalone(mode.matches || device.standalone === true);
    const capturePrompt = (event: Event) => {
      event.preventDefault();
      promptEvent.current = event as InstallPrompt;
    };
    const installed = () => {
      promptEvent.current = null;
      setStandalone(true);
    };

    window.addEventListener("beforeinstallprompt", capturePrompt);
    window.addEventListener("appinstalled", installed);
    mode.addEventListener("change", syncMode);
    const initial = window.setTimeout(() => {
      syncMode();
      setIos(/iPhone|iPad|iPod/i.test(device.userAgent) ||
        (device.platform === "MacIntel" && device.maxTouchPoints > 1));
    }, 0);
    return () => {
      window.clearTimeout(initial);
      window.removeEventListener("beforeinstallprompt", capturePrompt);
      window.removeEventListener("appinstalled", installed);
      mode.removeEventListener("change", syncMode);
    };
  }, []);

  async function install() {
    if (promptEvent.current) {
      const event = promptEvent.current;
      promptEvent.current = null;
      try {
        await event.prompt();
        return;
      } catch {
        // The browser menu remains available if its prompt fails.
      }
    }
    dialog.current?.showModal();
  }

  if (standalone) return null;
  return <>
    <button type="button" className="sf-button sf-button-outline" onClick={() => void install()}>
      <Download size={17} aria-hidden="true" /> Install Aplikasi
    </button>
    <dialog ref={dialog} className="sf-install-dialog" aria-labelledby="install-title">
      <h2 id="install-title">Install AgriConnect</h2>
      {ios ? <>
        <p>Buka AgriConnect di Safari dan ikuti langkah berikut.</p>
        <ol>
          <li>Tekan ikon <strong>Bagikan</strong>.</li>
          <li>Pilih <strong>Tambahkan ke Layar Utama</strong>.</li>
          <li>Konfirmasi penambahan aplikasi.</li>
        </ol>
      </> : <p>Buka menu browser, lalu pilih <strong>Instal AgriConnect</strong> atau <strong>Tambahkan ke layar utama</strong> jika tersedia. Jika pilihan itu tidak muncul, buka AgriConnect di Chrome atau Edge.</p>}
      <form method="dialog"><button className="sf-button sf-button-primary">Tutup</button></form>
    </dialog>
  </>;
}
