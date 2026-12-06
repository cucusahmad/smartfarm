import Link from "next/link";
import Image from "next/image";

export function Brand() {
  return <Link href="/" className="farm-brand inline-flex items-center gap-3 font-bold tracking-tight text-slate-900">
    <Image src="/agriconnect.svg" width={36} height={36} alt="" />
    <span>AgriConnect</span>
  </Link>;
}
