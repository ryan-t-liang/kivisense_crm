import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";

type LoginFormProps = {
  demoEmail: string;
  demoPassword: string;
  email: string;
  error?: string;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  password: string;
};

export function LoginForm({
  demoEmail,
  demoPassword,
  email,
  error,
  onEmailChange,
  onPasswordChange,
  onSubmit,
  password,
}: LoginFormProps) {
  return (
    <Card className="login-card">
      <CardContent className="login-card-content">
        <form className="login-form" onSubmit={onSubmit} noValidate>
          <div className="login-form-brand">
            <span className="login-brand-mark">
              <img src="./kivisense-logo.svg" alt="" />
            </span>
            <span>
              <strong>KIVISENSE</strong>
              <small>CRM PROTOTYPE</small>
            </span>
          </div>
          <div className="login-heading">
            <p>客户关系与品牌运营工作台</p>
            <h1 id="login-title">登录 Kivisense CRM</h1>
            <span>使用演示账号进入对应的角色与数据范围。</span>
          </div>
          <FieldGroup>
            <Field data-invalid={Boolean(error)}>
              <FieldLabel htmlFor="login-email">邮箱</FieldLabel>
              <Input
                id="login-email"
                type="email"
                value={email}
                onChange={(event) => onEmailChange(event.target.value)}
                autoComplete="username"
                aria-invalid={Boolean(error)}
                required
              />
            </Field>
            <Field data-invalid={Boolean(error)}>
              <FieldLabel htmlFor="login-password">密码</FieldLabel>
              <Input
                id="login-password"
                type="password"
                value={password}
                onChange={(event) => onPasswordChange(event.target.value)}
                autoComplete="current-password"
                aria-invalid={Boolean(error)}
                aria-describedby={
                  error ? "login-error" : "login-demo-description"
                }
                required
              />
              <FieldError id="login-error">{error}</FieldError>
            </Field>
            <Field>
              <Button type="submit" className="w-full">
                登录
              </Button>
            </Field>
          </FieldGroup>
          <FieldDescription
            id="login-demo-description"
            className="login-demo-note"
          >
            <strong>演示账号</strong>
            <span>{demoEmail}</span>
            <span>密码：{demoPassword}</span>
          </FieldDescription>
        </form>
        <aside className="login-visual" aria-label="Kivisense CRM">
          <div className="login-visual-grid" aria-hidden="true" />
          <div className="login-visual-copy">
            <img src="./kivisense-logo.svg" alt="" />
            <p>KIVISENSE CRM</p>
            <h2>客户、销售与品牌运营，在同一个清晰的工作区中。</h2>
            <span>结构化信息、明确行动、可追踪进展。</span>
          </div>
        </aside>
      </CardContent>
    </Card>
  );
}
