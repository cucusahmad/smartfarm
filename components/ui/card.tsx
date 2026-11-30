import { cn } from "@/lib/utils";

export function Card({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card" className={cn("rounded-2xl border border-slate-200/90 bg-white text-slate-900 shadow-sm shadow-slate-900/4", className)} {...props} />;
}
