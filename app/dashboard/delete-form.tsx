"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";

export function DeleteForm({ remove, label, confirmation }: {
  remove: (previous: string, form: FormData) => Promise<string>;
  label: string;
  confirmation: string;
}) {
  const [error, action, pending] = useActionState(remove, "");
  return (
    <form action={action} onSubmit={(event) => {
      if (!window.confirm(confirmation)) event.preventDefault();
    }}>
      <Button variant="outline" type="submit" disabled={pending} className="text-red-600">
        {pending ? "Menghapus…" : label}
      </Button>
      {error && <p role="alert" className="mt-2 text-sm text-red-600">{error}</p>}
    </form>
  );
}
