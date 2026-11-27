import { Languages } from "lucide-react";
import { useLanguage } from "@/i18n/LanguageProvider";

export function LanguageToggle({ className = "" }: { className?: string }) {
  const { locale, setLocale } = useLanguage();
  return <div className={`language-toggle ${className}`.trim()} role="group" aria-label="界面语言">
    <Languages aria-hidden="true" />
    <button type="button" aria-label="切换为中文" aria-pressed={locale === "zh-CN"} onClick={() => setLocale("zh-CN")}>中</button>
    <span aria-hidden="true">/</span>
    <button type="button" aria-label="Switch to English" aria-pressed={locale === "en-US"} onClick={() => setLocale("en-US")}>EN</button>
  </div>;
}
