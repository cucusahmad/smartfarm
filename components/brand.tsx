import Link from "next/link";
import { Droplets } from "lucide-react";

export function Brand() {
  return <Link href="/" className="farm-brand inline-flex items-center gap-3 font-bold tracking-tight text-slate-900">
    <span className="farm-brand-icon grid size-10 place-items-center rounded-xl bg-sky-700 text-white"><Droplets size={22} aria-hidden="true" /></span>
    <span>Smart Farm</span>
  </Link>;
}
