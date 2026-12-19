import { useState, type FormEvent } from "react";
import {
  errorMessage,
  getServerUrl,
  isApk,
  normalizeServerUrl,
  setServerUrl,
} from "../api";
import { useAuth } from "../auth";
import { LogoMark } from "../components/icons";
import Waveform from "../components/Waveform";

export default function Login() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [loginName, setLoginName] = useState("");
  const [password, setPassword] = useState("");
  const [passwordAgain, setPasswordAgain] = useState("");
  const [server, setServer] = useState(() => getServerUrl());
  const [showServer, setShowServer] = useState(() => Boolean(getServerUrl()) || isApk());
  const [serverCheck, setServerCheck] = useState<{ ok: boolean; text: string } | null>(null);
  const [checkingServer, setCheckingServer] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function checkServer() {
    const clean = setServerUrl(server);
    setServer(clean);
    if (!clean) {
      setServerCheck({ ok: false, text: "Server manzilini kiriting (masalan: http://192.168.9.73:3000)" });
      return;
    }
    setCheckingServer(true);
    setServerCheck(null);
    try {
      const res = await fetch(`${clean}/api/v1/health`);
      const data = (await res.json().catch(() => null)) as { status?: string } | null;
      if (res.ok && data?.status === "ok") {
        setServerCheck({ ok: true, text: "Serverga ulandi" });
      } else {
        setServerCheck({ ok: false, text: `Server javob berdi (${res.status}), lekin CRM topilmadi` });
      }
    } catch {
      setServerCheck({
        ok: false,
        text: "Ulanib bo'lmadi. Telefon va kompyuter bitta Wi-Fi da ekanini hamda server yoqilganini tekshiring.",
      });
    } finally {
      setCheckingServer(false);
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (isApk() && !normalizeServerUrl(server)) {
      setShowServer(true);
      setError("APK uchun avval server manzilini kiriting");
      return;
    }
    if (mode === "register") {
      if (loginName.trim().length < 3) {
        setError("Login kamida 3 belgidan iborat bo'lsin");
        return;
      }
      if (password.length < 8) {
        setError("Parol kamida 8 belgidan iborat bo'lsin");
        return;
      }
      if (password !== passwordAgain) {
        setError("Parollar bir xil emas");
        return;
      }
    }
    const cleanServer = setServerUrl(server);
    setServer(cleanServer);
    setBusy(true);
    try {
      if (mode === "login") await login(loginName.trim(), password);
      else await register(loginName.trim(), password);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative grid min-h-[100dvh] place-items-center overflow-hidden p-4">
      {/* Oyna orqasidagi to'lqin: xira shisha orqali ko'rinadi */}
      <Waveform
        seed={11}
        bars={64}
        className="pointer-events-none absolute inset-x-0 top-1/2 h-72 w-full -translate-y-1/2 text-white/60"
      />

      <form onSubmit={onSubmit} className="glass-strong relative w-full max-w-sm rounded-3xl p-6 sm:p-8">
        <div className="mb-6 flex items-center gap-2.5">
          <LogoMark className="size-9" />
          <span className="font-display text-xl font-bold tracking-tight">Studiya</span>
        </div>

        <h1 className="font-display text-3xl font-bold tracking-tight">
          {mode === "login" ? "Tizimga kirish" : "Ro'yxatdan o'tish"}
        </h1>
        <p className="mb-4 mt-1 text-sm text-ink-soft">Bronlar, to'lovlar va kassa bitta joyda.</p>

        <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-console p-1 text-sm">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError("");
            }}
            className={`rounded-lg py-1.5 font-medium transition-colors ${
              mode === "login" ? "bg-white text-ink shadow-sm" : "text-ink-soft"
            }`}
          >
            Kirish
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setError("");
            }}
            className={`rounded-lg py-1.5 font-medium transition-colors ${
              mode === "register" ? "bg-white text-ink shadow-sm" : "text-ink-soft"
            }`}
          >
            Ro'yxatdan o'tish
          </button>
        </div>

        <label className="mb-1 block text-sm font-medium" htmlFor="login">
          Login
        </label>
        <input
          id="login"
          value={loginName}
          onChange={(e) => setLoginName(e.target.value)}
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          placeholder={mode === "register" ? "Kamida 3 belgi (masalan: ali)" : ""}
          className="field mb-4"
        />

        <label className="mb-1 block text-sm font-medium" htmlFor="password">
          Parol
        </label>
        <input
          id="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          placeholder={mode === "register" ? "Kamida 8 belgi" : ""}
          className="field mb-4"
        />

        {mode === "register" && (
          <>
            <label className="mb-1 block text-sm font-medium" htmlFor="password-again">
              Parolni takrorlang
            </label>
            <input
              id="password-again"
              type="password"
              value={passwordAgain}
              onChange={(e) => setPasswordAgain(e.target.value)}
              autoComplete="new-password"
              className="field mb-5"
            />
          </>
        )}

        {error && (
          <div className="mb-4 rounded-xl bg-miss-wash p-3 text-sm text-miss-ink">{error}</div>
        )}

        <button
          type="submit"
          disabled={
            busy || !loginName || !password || (mode === "register" && !passwordAgain)
          }
          className="btn btn-primary h-11 w-full"
        >
          {busy
            ? "Kutilmoqda..."
            : mode === "login"
              ? "Kirish"
              : "Ro'yxatdan o'tish"}
        </button>

        <div className="mt-4 border-t border-line pt-3">
          <button
            type="button"
            onClick={() => setShowServer((v) => !v)}
            className="text-xs font-medium text-ink-soft hover:text-ink"
          >
            {showServer ? "Server manzilini yashirish" : "Server manzilini sozlash (APK uchun)"}
          </button>
          {showServer && (
            <div className="mt-2">
              <div className="flex gap-2">
                <input
                  value={server}
                  onChange={(e) => {
                    setServer(e.target.value);
                    setServerCheck(null);
                  }}
                  placeholder="http://192.168.9.73:3000"
                  inputMode="url"
                  autoCapitalize="none"
                  autoCorrect="off"
                  className="field min-w-0 flex-1 text-sm"
                />
                <button
                  type="button"
                  disabled={checkingServer}
                  onClick={() => void checkServer()}
                  className="btn btn-quiet h-10 shrink-0 px-3 text-xs"
                >
                  {checkingServer ? "..." : "Tekshirish"}
                </button>
              </div>
              {serverCheck && (
                <p className={`mt-1.5 text-xs ${serverCheck.ok ? "text-ok-ink" : "text-miss-ink"}`}>
                  {serverCheck.text}
                </p>
              )}
              <p className="mt-1 text-[11px] text-ink-soft">
                APK ilovadan kirishda CRM server manzilini yozing (masalan: http://192.168.9.73:3000
                yoki Render manzili). Brauzerda bo&apos;sh qoldiring.
              </p>
            </div>
          )}
        </div>
      </form>
    </div>
  );
}
