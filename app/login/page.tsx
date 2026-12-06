import Link from "next/link";
import { redirect } from "next/navigation";
import { Brand } from "@/components/brand";
import { ThemeSelect } from "@/components/theme-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { currentUser } from "@/lib/session";

export const instant = false;

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await currentUser()) redirect("/dashboard");
  const { error } = await searchParams;

  return <main className="grid min-h-screen place-items-center farm-shell agri-admin agri-login px-5 py-12">
    <div className="w-full max-w-md">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3"><Brand /><ThemeSelect /></div>
      <section className="farm-panel p-7 sm:p-9">
        <h1 className="text-3xl font-bold tracking-tight">Masuk ke AgriConnect</h1>
        <p className="mt-2 leading-6 farm-text-muted">Gunakan akun Anda untuk membuka dashboard irigasi.</p>
        <form action="/api/auth/login" method="post" className="mt-7 grid gap-5">
          {error && <p role="alert" className="rounded-xl farm-alert p-3 text-sm">
            {error === "unavailable" ? "Login sedang tidak tersedia. Coba lagi nanti." : "Username atau kata sandi salah."}
          </p>}
          <label className="grid gap-2 text-sm font-semibold">
            Username
            <Input className="farm-input" name="username" autoComplete="username" placeholder="Masukkan username" maxLength={64} required />
          </label>
          <label className="grid gap-2 text-sm font-semibold">
            Kata sandi
            <Input className="farm-input" name="password" type="password" autoComplete="current-password" placeholder="Masukkan kata sandi" maxLength={128} required />
          </label>
          <Button type="submit" className="farm-button-primary mt-1 h-12">Masuk</Button>
        </form>
      </section>
      <Link href="/" className="mx-auto mt-6 block w-fit text-sm font-semibold farm-text-accent hover:underline">Kembali ke beranda</Link>
    </div>
  </main>;
}
