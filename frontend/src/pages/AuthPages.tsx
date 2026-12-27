import { type FormEvent, type ReactNode, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useAuth } from "../auth/AuthContext";
import { Brand } from "../components/Layout";
import { Notice } from "../components/Notice";

const input = "w-full rounded-lg border border-line bg-white px-3 py-2.5";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold">{label}</span>
      {children}
    </label>
  );
}

/** Shared frame for sign-in and registration: a single ticket-shaped card. */
function AuthCard({ title, intro, footer, children }: { title: string; intro: string; footer: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <Brand />
      <div className="mt-8 w-full max-w-md overflow-hidden rounded-2xl bg-stock">
        <div className="p-6 sm:p-8">
          <h1 className="text-3xl font-bold">{title}</h1>
          <p className="mt-1 text-ink-soft">{intro}</p>
          <div className="mt-6">{children}</div>
        </div>
        <div className="border-t-2 border-dashed border-line px-6 py-4 text-sm text-ink-soft sm:px-8">{footer}</div>
      </div>
    </div>
  );
}

function useSubmit(action: () => Promise<void>) {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent, validate?: () => string | null) => {
    event.preventDefault();
    const problem = validate?.() ?? null;
    setError(problem);
    if (problem) return;
    setBusy(true);
    try {
      await action();
      navigate("/events");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setBusy(false);
    }
  };
  return { error, busy, submit };
}

export function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { error, busy, submit } = useSubmit(() => login(email, password));

  return (
    <AuthCard
      title="Sign in"
      intro="Pick up where you left off."
      footer={<>New here? <Link to="/register" className="font-semibold text-ink underline">Create an account</Link></>}
    >
      <form className="space-y-4" onSubmit={(e) => submit(e)}>
        <Field label="Email">
          <input className={input} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Password">
          <input className={input} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        {error && <Notice tone="error">{error}</Notice>}
        <button type="submit" disabled={busy} className="w-full rounded-lg bg-ink py-3 font-semibold text-white hover:bg-ink/90 disabled:opacity-50">
          Sign in
        </button>
      </form>
    </AuthCard>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { error, busy, submit } = useSubmit(() => register(name, email, password));
  const validate = () => (password.length < 6 ? "Password must be at least 6 characters" : null);

  return (
    <AuthCard
      title="Create your account"
      intro="Book seats for concerts, talks, matches and plays."
      footer={<>Already have an account? <Link to="/login" className="font-semibold text-ink underline">Sign in</Link></>}
    >
      <form className="space-y-4" onSubmit={(e) => submit(e, validate)} noValidate>
        <Field label="Name">
          <input className={input} autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Email">
          <input className={input} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Password">
          <input className={input} type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        {error && <Notice tone="error">{error}</Notice>}
        <button type="submit" disabled={busy} className="w-full rounded-lg bg-ink py-3 font-semibold text-white hover:bg-ink/90 disabled:opacity-50">
          Create account
        </button>
      </form>
    </AuthCard>
  );
}
