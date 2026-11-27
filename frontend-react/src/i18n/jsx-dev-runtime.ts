import { Fragment, jsxDEV as reactJsxDEV } from "react/jsx-dev-runtime";
import type { ElementType, Key } from "react";
import { localizeProps } from "./locale";

export { Fragment };
export type { JSX } from "react/jsx-dev-runtime";

export function jsxDEV(type: ElementType, props: Record<string, unknown>, key: Key | undefined, isStaticChildren: boolean, source: Parameters<typeof reactJsxDEV>[4], self: Parameters<typeof reactJsxDEV>[5]) {
  return reactJsxDEV(type, localizeProps(props) ?? {}, key, isStaticChildren, source, self);
}
