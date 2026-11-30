"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";

export const Sheet = Dialog.Root;
export const SheetTrigger = Dialog.Trigger;
export const SheetClose = Dialog.Close;
export const SheetTitle = Dialog.Title;
export const SheetDescription = Dialog.Description;

export function SheetContent({ children }: { children: React.ReactNode }) {
  return <Dialog.Portal>
    <Dialog.Overlay className="sf-sheet-overlay" />
    <Dialog.Content className="sf-sheet">
      {children}
      <Dialog.Close className="sf-sheet-close" aria-label="Tutup navigasi"><X size={22} /></Dialog.Close>
    </Dialog.Content>
  </Dialog.Portal>;
}
