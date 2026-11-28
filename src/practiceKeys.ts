type PracticeKeyboardEvent = Pick<
  KeyboardEvent,
  | "key"
  | "keyCode"
  | "isComposing"
  | "metaKey"
  | "ctrlKey"
  | "altKey"
  | "getModifierState"
>;

export type KeyboardNotice = "ime" | "caps-lock";

export function readPracticeKey(
  event: PracticeKeyboardEvent,
  acceptsText: boolean,
  acceptsArrows = false,
): { key?: string; notice?: KeyboardNotice } | null {
  const { key } = event;
  if (event.metaKey || event.ctrlKey || event.altKey || key === "Tab")
    return null;
  if (event.isComposing || event.keyCode === 229 || key === "Process")
    return { notice: "ime" };
  if (!acceptsText && /[\u3000\uFF01-\uFF5E]/.test(key))
    return { notice: "ime" };

  const notice = event.getModifierState("CapsLock") ? "caps-lock" : undefined;
  if (key === "CapsLock") return { notice };
  if (
    key.length === 1 ||
    ["Escape", "Enter", "Backspace"].includes(key) ||
    (acceptsArrows && key.startsWith("Arrow"))
  )
    return { key, notice };
  return null;
}
