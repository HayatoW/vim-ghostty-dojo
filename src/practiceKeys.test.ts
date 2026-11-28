import { describe, expect, it } from "vitest";
import { readPracticeKey } from "./practiceKeys";

type KeyEvent = Parameters<typeof readPracticeKey>[0];

function keyEvent(key: string, overrides: Partial<KeyEvent> = {}): KeyEvent {
  return {
    key,
    keyCode: 0,
    isComposing: false,
    metaKey: false,
    ctrlKey: false,
    altKey: false,
    getModifierState: () => false,
    ...overrides,
  };
}

describe("playground keyboard input", () => {
  it.each([
    keyEvent("Enter", { isComposing: true }),
    keyEvent("Escape", { keyCode: 229 }),
    keyEvent("l", { keyCode: 229 }),
    keyEvent("Process"),
  ])("leaves IME keys to the browser (%s)", (event) => {
    expect(readPracticeKey(event, false)).toEqual({ notice: "ime" });
    expect(readPracticeKey(event, true)).toEqual({ notice: "ime" });
  });

  it("does not treat full-width keys as commands but preserves literal text", () => {
    expect(readPracticeKey(keyEvent("ｌ"), false)).toEqual({ notice: "ime" });
    expect(readPracticeKey(keyEvent("　"), false)).toEqual({ notice: "ime" });
    expect(readPracticeKey(keyEvent("ｌ"), true)).toMatchObject({ key: "ｌ" });
  });

  it("warns about Caps Lock without changing case-sensitive Vim keys", () => {
    const capsLock = { getModifierState: (name: string) => name === "CapsLock" };
    expect(readPracticeKey(keyEvent("G", capsLock), false)).toEqual({
      key: "G",
      notice: "caps-lock",
    });
    expect(readPracticeKey(keyEvent("g", capsLock), false)).toEqual({
      key: "g",
      notice: "caps-lock",
    });
    expect(readPracticeKey(keyEvent("G"), false)).toMatchObject({ key: "G" });
    expect(readPracticeKey(keyEvent("CapsLock", capsLock), false)).toEqual({
      notice: "caps-lock",
    });
    expect(readPracticeKey(keyEvent("CapsLock"), false)?.notice).toBeUndefined();
  });

  it("accepts arrows for movement feedback only when enabled and unmodified", () => {
    expect(readPracticeKey(keyEvent("ArrowLeft"), false)).toBeNull();
    expect(readPracticeKey(keyEvent("ArrowLeft"), false, true)).toMatchObject({
      key: "ArrowLeft",
    });
    expect(
      readPracticeKey(keyEvent("ArrowLeft", { altKey: true }), false, true),
    ).toBeNull();
    expect(
      readPracticeKey(keyEvent("ArrowLeft", { isComposing: true }), false, true),
    ).toEqual({ notice: "ime" });
  });

  it.each([
    keyEvent("Tab"),
    keyEvent("Shift"),
    keyEvent("r", { ctrlKey: true }),
    keyEvent("d", { ctrlKey: true }),
    keyEvent("t", { metaKey: true }),
    keyEvent("ArrowLeft", { altKey: true }),
  ])("leaves navigation and shortcuts untouched (%s)", (event) => {
    expect(readPracticeKey(event, false)).toBeNull();
  });
});
