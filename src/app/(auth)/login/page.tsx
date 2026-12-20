import Image from "next/image";
import { redirect } from "next/navigation";
import { CheckCircle2, ClipboardCheck, ShieldCheck, Trophy } from "lucide-react";
import { LoginForm } from "@/components/auth/login-form";
import { isDemoUserEmail } from "@/core/auth/demo";
import { getCurrentUser } from "@/core/auth/session";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const user = await getCurrentUser();
  if (user && !isDemoUserEmail(user.email)) {
    redirect("/dashboard");
  }

  const { next } = await searchParams;

  return (
    <main className="grid min-h-[calc(100vh-4rem)] lg:grid-cols-12">
      {/* Left Brand Showcase Panel */}
      <section className="relative hidden flex-col justify-between overflow-hidden bg-[#1F356E] p-10 text-white lg:col-span-6 lg:flex xl:p-14">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.08]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, white 1px, transparent 0)",
            backgroundSize: "24px 24px",
          }}
        />
        <div className="pointer-events-none absolute -right-24 -bottom-24 size-80 rounded-full bg-[#D6000D]/25 blur-3xl" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-white p-1.5 shadow-sm">
            <Image
              src="/brand/icon-favicon.png"
              alt="PointKu"
              width={28}
              height={28}
              className="size-7 object-contain"
            />
          </div>
          <span className="text-xl font-bold tracking-tight">PointKu</span>
        </div>

        <div className="relative z-10 max-w-md space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/90 ring-1 ring-white/15">
            <span className="size-2 rounded-full bg-[#D6000D]" />
            Platform Penilaian Lomba Modular
          </div>

          <h2 className="text-3xl leading-tight font-extrabold tracking-tight xl:text-4xl">
            Penjurian lebih cepat, akurat, dan transparan di setiap jenjang.
          </h2>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="rounded-2xl bg-white/10 p-4 ring-1 ring-white/10 backdrop-blur-xs">
              <div className="flex size-9 items-center justify-center rounded-lg bg-white text-[#2B468B]">
                <ClipboardCheck className="size-5" />
              </div>
              <p className="mt-3 text-sm font-semibold">Rubrik Bertingkat</p>
              <p className="mt-0.5 text-xs text-white/70">
                Range &amp; predikat ramah jempol
              </p>
            </div>
            <div className="rounded-2xl bg-white/10 p-4 ring-1 ring-white/10 backdrop-blur-xs">
              <div className="flex size-9 items-center justify-center rounded-lg bg-[#D6000D] text-white">
                <Trophy className="size-5" />
              </div>
              <p className="mt-3 text-sm font-semibold">Live Leaderboard</p>
              <p className="mt-0.5 text-xs text-white/70">
                Terpisah rapi per jenjang
              </p>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-white/75">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="size-4 text-white" />
            Akses Juri Terverifikasi
          </span>
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="size-4 text-white" />
            Pay-per-event tanpa langganan
          </span>
        </div>
      </section>

      {/* Right Login Form Panel */}
      <section className="flex flex-col items-center justify-center bg-white px-6 py-12 sm:px-10 lg:col-span-6">
        <LoginForm nextPath={next} />
      </section>
    </main>
  );
}
