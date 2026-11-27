import { Fragment, jsx as reactJsx, jsxs as reactJsxs } from "react/jsx-runtime";
import type { ElementType, Key } from "react";
import { localizeProps } from "./locale";

export { Fragment };
export type { JSX } from "react/jsx-runtime";

export function jsx(type: ElementType, props: Record<string, unknown>, key?: Key) {
  return reactJsx(type, localizeProps(props) ?? {}, key);
}

export function jsxs(type: ElementType, props: Record<string, unknown>, key?: Key) {
  return reactJsxs(type, localizeProps(props) ?? {}, key);
}
