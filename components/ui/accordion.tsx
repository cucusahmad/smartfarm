"use client";

import * as AccordionPrimitive from "@radix-ui/react-accordion";
import { Plus } from "lucide-react";

export const Accordion = AccordionPrimitive.Root;
export const AccordionItem = AccordionPrimitive.Item;

export function AccordionTrigger({ children }: { children: React.ReactNode }) {
  return <AccordionPrimitive.Header>
    <AccordionPrimitive.Trigger className="sf-accordion-trigger">
      {children}<Plus size={20} aria-hidden="true" />
    </AccordionPrimitive.Trigger>
  </AccordionPrimitive.Header>;
}

export function AccordionContent({ children }: { children: React.ReactNode }) {
  return <AccordionPrimitive.Content className="sf-accordion-content"><p>{children}</p></AccordionPrimitive.Content>;
}
