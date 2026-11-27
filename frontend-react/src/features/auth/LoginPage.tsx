import { useState, type FormEvent } from "react";
import type { DemoUser } from "@/types/crm";
import { authenticateDemoUser, DEMO_PASSWORD } from "./auth-session";
import { LanguageToggle } from "@/components/LanguageToggle";
import { LoginForm } from "@/components/login-form";

export function LoginPage({ users, initialUserId, onLogin }: { users: DemoUser[]; initialUserId: string; onLogin: (userId: string) => void }) {
  const initial = users.find((user) => user.id === initialUserId) ?? users[0];
  const [email, setEmail] = useState(initial?.email ?? ""), [password, setPassword] = useState(""), [error, setError] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const result = authenticateDemoUser(users, email, password);
    if (!result.user) { setError(result.error ?? "无法登录。"); return; }
    setError(""); onLogin(result.user.id);
  };
  return <main className="login-page" aria-labelledby="login-title">
    <LanguageToggle className="login-language-toggle" />
    <LoginForm email={email} password={password} error={error} demoEmail={initial?.email ?? ""} demoPassword={DEMO_PASSWORD} onEmailChange={(value) => { setEmail(value); if (error) setError(""); }} onPasswordChange={(value) => { setPassword(value); if (error) setError(""); }} onSubmit={submit} />
  </main>;
}
