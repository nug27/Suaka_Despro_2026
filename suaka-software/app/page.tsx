"use client";
import { useState } from "react";
import { Button } from "@/src/components/ui/button";
import { InputField } from "@/src/components/ui/input-field";
import { useRouter } from "next/navigation";
import { apiRequest } from "@/src/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const form = e.currentTarget;
    const email = (form.elements.namedItem("email") as HTMLInputElement).value;
    const password = (form.elements.namedItem("password") as HTMLInputElement).value;
    try {
      const res = await apiRequest("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      if (res?.success) {
        sessionStorage.setItem("suaka_token", res.token);
        sessionStorage.setItem("suaka_user", JSON.stringify({ full_name: res.user?.full_name, email: res.user?.email }));
        router.push("/dashboard");
      } else {
        setError(res?.message || "Login gagal.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Tidak dapat terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-white px-5 py-6 sm:px-8">
      <div className="flex min-h-[calc(100vh-3rem)] items-center justify-center">
        <div className="grid w-full max-w-[1120px] min-h-[720px] overflow-hidden rounded-[20px] border border-[#EAECF0] bg-white shadow-[0_8px_30px_rgba(16,24,40,0.06)] lg:grid-cols-2">
          {/* Login */}
          <section className="flex items-center justify-center px-7 py-10 sm:px-10 sm:py-12 lg:px-14 lg:py-14">
            <div className="w-full max-w-[400px]">
              <div className="mb-8">
                <h1 className="text-[2rem] leading-tight text-[#1D2939] sm:text-[2.15rem]">
                  Selamat Datang
                </h1>

                <p className="mt-2 text-base text-[#7A7A7A]">
                  Masuk untuk mengakses dashboard SUAKA
                </p>
              </div>

              <form className="flex flex-col gap-5" onSubmit={handleLogin}>
                <InputField
                  id="email"
                  label="Email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="Masukkan email Anda"
                  required
                />

                <InputField
                  id="password"
                  label="Kata Sandi"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="***************"
                  required
                />

                <div className="-mt-1 flex justify-end">
                  <a
                    href="#forgot-password"
                    className="text-sm font-medium text-[#2194F3] underline-offset-4 transition-colors hover:text-[#1478d1] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2194F3] focus-visible:ring-offset-2"
                  >
                    Lupa Kata Sandi?
                  </a>
                </div>

                {error && (
                  <p className="text-sm text-red-500">{error}</p>
                )}

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  disabled={loading}
                  className="h-[52px] w-full rounded-lg font-[family-name:var(--font-general-sans)]"
                >
                  {loading ? "Memproses..." : "Masuk"}
                </Button>
              </form>
            </div>
          </section>

          {/* Brand panel */}
          <section
            aria-label="Tentang SUAKA"
            className="relative hidden items-end overflow-hidden bg-[linear-gradient(165deg,#388f40_0%,#58a85c_42%,#c7e6ca_100%)] px-10 py-10 lg:flex lg:px-12 lg:py-12"
          >
            <div className="relative ml-auto max-w-[390px] text-right">
              <p className="font-[family-name:var(--font-cabinet-grotesk)] text-[2.7rem] font-bold leading-none tracking-tight text-[#1D2939] sm:text-[3.15rem]">
                SUAKA
              </p>

              <p className="mt-2 text-base leading-[1.12] text-[#44515B] sm:text-lg">
                Akses data vital dan pantau tingkat stres
                <br className="hidden sm:block" />
                harian dalam satu platform yang
                <br className="hidden sm:block" />
                terintegrasi secara praktis.
              </p>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
