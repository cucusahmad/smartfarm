"use client";

import { useEffect } from "react";
import { getAnalytics, isSupported } from "firebase/analytics";
import { initializeApp } from "firebase/app";
import { firebaseConfig } from "@/lib/firebase-config";

export function FirebaseAnalytics() {
  useEffect(() => {
    async function startAnalytics() {
      const app = initializeApp(firebaseConfig);
      if (await isSupported()) getAnalytics(app);
    }

    void startAnalytics().catch((error: unknown) => {
      console.warn("Firebase Analytics gagal dimulai.", error);
    });
  }, []);

  return null;
}
