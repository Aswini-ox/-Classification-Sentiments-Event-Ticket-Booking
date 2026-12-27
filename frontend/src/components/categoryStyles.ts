import type { Category } from "../lib/types";

/** Stub colour per category, from the theme tokens in index.css. */
export const STUB_BG: Record<Category, string> = {
  concert: "bg-concert",
  conference: "bg-conference",
  sports: "bg-sports",
  theatre: "bg-theatre",
};

export const CATEGORY_TEXT: Record<Category, string> = {
  concert: "text-concert",
  conference: "text-conference",
  sports: "text-sports",
  theatre: "text-theatre",
};
