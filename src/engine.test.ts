import { describe, expect, it } from "vitest";
import {
  createVim,
  vimKey,
  createTerminal,
  terminalKey,
  paneIds,
} from "./engine";
import { advanceLessonStep, ghosttyLessonKey, lessons } from "./lessons";

const solutions: Record<string, string[][]> = {
  motions: [["l", "l", "l"], ["j", "j"], ["h", "h"], ["k"]],
  words: [["w"], ["e"], ["b"], ["$"], ["0"]],
  insert: [["i"], [..."Hello, Vim!"], ["Escape"]],
  edit: [["x"], ["u"], ["j"], ["d", "d"]],
  counts: [["3", "j"], ["2", "k"], ["G"], ["g", "g"]],
  search: [["/", ..."ghostty", "Enter"], ["n"]],
  save: [
    [":", "w", "Enter"],
    [":", "q", "Enter"],
  ],
  split: [["d"], ["s"]],
  focus: [["d"], ["h"], ["l"], ["z"], ["z"]],
  tabs: [["t"], ["["], ["]"]],
  workflow: [["d"], ["t"], ["["], ["x"]],
};

describe("every published lesson is achievable with its advertised keys", () => {
  for (const lesson of lessons) {
    it(`${lesson.id}: validates each real intermediate goal`, () => {
      let vim = createVim(lesson.lines, lesson.row, lesson.col);
      let terminal = createTerminal();
      let currentStep = 0;
      expect(solutions[lesson.id]).toHaveLength(lesson.steps.length);
      lesson.steps.forEach((step, index) => {
        expect(
          step.check(vim, terminal),
          `goal ${index + 1} must require an action`,
        ).toBe(false);
        const keys = solutions[lesson.id][index];
        for (const [keyIndex, key] of keys.entries()) {
          if (lesson.course === "nvim") vim = vimKey(vim, key);
          else terminal = ghosttyLessonKey(lesson, currentStep, terminal, key);
          currentStep = advanceLessonStep(lesson, currentStep, vim, terminal);
          expect(
            currentStep,
            `goal ${index + 1}: ${step.text} (after key ${keyIndex + 1}: ${key})`,
          ).toBe(keyIndex === keys.length - 1 ? index + 1 : index);
        }
        expect(step.check(vim, terminal), step.text).toBe(true);
      });
    });
  }
});

describe("advanced Neovim missions", () => {
  function practice(id: string) {
    const lesson = lessons.find((lesson) => lesson.id === id)!;
    const terminal = createTerminal();
    let vim = createVim(lesson.lines, lesson.row, lesson.col);
    let step = 0;
    return (...keys: string[]) => {
      for (const key of keys) {
        vim = vimKey(vim, key);
        step = advanceLessonStep(lesson, step, vim, terminal);
      }
      return { step, vim };
    };
  }

  it("requires the counted motions and jumps even when single motions reach the target rows", () => {
    const press = practice("counts");
    expect(press(..."jjj").step).toBe(0);
    expect(press(..."gg3j").step).toBe(1);
    expect(press(..."kk").step).toBe(1);
    expect(press(..."jj2k").step).toBe(2);
    expect(press(..."jjjj").step).toBe(2);
    expect(press("G").step).toBe(3);
    expect(press(..."kkkkk").step).toBe(3);
    expect(press(..."gg").step).toBe(4);
  });

  it("cancels an unsupported g motion without using its count", () => {
    const press = practice("counts");
    expect(press(..."3gj")).toMatchObject({
      step: 0,
      vim: { row: 0, pending: "", lastAction: "" },
    });
    expect(press(..."3j").step).toBe(1);
    expect(press(..."2gk")).toMatchObject({
      step: 1,
      vim: { row: 3, pending: "", lastAction: "" },
    });
    expect(press(..."g2k")).toMatchObject({
      step: 1,
      vim: { row: 2, pending: "", lastAction: "k" },
    });
    expect(press(..."j2k").step).toBe(2);
  });

  it("requires n to reach the second match and still wraps on subsequent n", () => {
    const press = practice("search");
    expect(press(..."/ghostty", "Enter")).toMatchObject({
      step: 1,
      vim: { row: 1, col: 6 },
    });
    expect(press(..."jjlllll")).toMatchObject({
      step: 1,
      vim: { row: 3, col: 11 },
    });
    expect(press("n")).toMatchObject({ step: 1, vim: { row: 1, col: 6 } });
    expect(press("n")).toMatchObject({ step: 2, vim: { row: 3, col: 11 } });
    expect(press("n")).toMatchObject({ step: 2, vim: { row: 1, col: 6 } });
  });

  it("credits both save and quit for :wq, but neither for an early :q", () => {
    expect(practice("save")(...":wq", "Enter")).toMatchObject({
      step: 2,
      vim: { saved: true, exited: true },
    });
    expect(practice("save")(...":q", "Enter")).toMatchObject({
      step: 0,
      vim: { saved: false, exited: true },
    });
  });
});

describe("editing behavior", () => {
  it("continues after the last typed character with a after an early Escape", () => {
    const vim = ["i", ..."Hello", "Escape"].reduce(vimKey, createVim([""]));
    expect(vim.col).toBe(4);

    const suffix = [...", Vim!", "Escape"];
    expect(["a", ...suffix].reduce(vimKey, vim).lines).toEqual(["Hello, Vim!"]);
    expect(["i", ...suffix].reduce(vimKey, vim).lines).toEqual(["Hell, Vim!o"]);
  });

  it("requires the exact insert text on Escape even after it has been entered once", () => {
    const lesson = lessons.find(({ id }) => id === "insert")!;
    const terminal = createTerminal();
    let vim = createVim(lesson.lines);
    let step = 0;
    const press = (...keys: string[]) => {
      for (const key of keys) {
        vim = vimKey(vim, key);
        step = advanceLessonStep(lesson, step, vim, terminal);
      }
    };
    press("i", ..."Hello, Vim!");
    expect(step).toBe(2);
    press("Backspace", "Escape");
    expect(step).toBe(1);
    expect(vim.lines).toEqual(["Hello, Vim"]);
    press("a", "!", "Escape");
    expect(step).toBe(3);
  });

  it("does not accept deleting the target line if another line was also changed", () => {
    const lesson = lessons.find(({ id }) => id === "edit")!;
    const terminal = createTerminal();
    let vim = createVim(lesson.lines, lesson.row, lesson.col);
    let step = 0;
    for (const key of "xuxjdd") {
      vim = vimKey(vim, key);
      step = advanceLessonStep(lesson, step, vim, terminal);
    }
    expect(vim.lines).toEqual(["hello", "keep learning"]);
    expect(step).toBe(3);
    for (const key of "uujdd") {
      vim = vimKey(vim, key);
      step = advanceLessonStep(lesson, step, vim, terminal);
    }
    expect(vim.lines).toEqual(["hello!", "keep learning"]);
    expect(step).toBe(4);
  });

  it("recovers from deleting the third line using advertised edit keys", () => {
    const lesson = lessons.find(({ id }) => id === "edit")!;
    const terminal = createTerminal();
    const keys = lesson.keys.flatMap(({ key }) => key.split(""));
    let vim = createVim(lesson.lines, lesson.row, lesson.col);
    let step = 0;
    const press = (sequence: string) => {
      for (const key of sequence) {
        expect(keys).toContain(key);
        vim = vimKey(vim, key);
        step = advanceLessonStep(lesson, step, vim, terminal);
      }
    };
    press("xujjddu");
    expect(step).toBe(3);
    expect(vim.row).toBe(2);
    press("kdd");
    expect(step).toBe(4);
    expect(vim.lines).toEqual(["hello!", "keep learning"]);
  });

  it("groups an insert session into one undo and keeps the cursor inside the buffer", () => {
    let s = createVim(["hello"]);
    for (const key of ["A", ..." world", "Enter", ..."new line", "Escape"])
      s = vimKey(s, key);
    expect(s.lines).toEqual(["hello world", "new line"]);
    s = vimKey(s, "u");
    expect(s.lines).toEqual(["hello"]);
    expect(s.col).toBe(0);
    s = vimKey(vimKey(s, "9"), "j");
    expect(s.row).toBe(0);
  });
  it("refuses an unsaved quit and supports explicit discard", () => {
    let s = createVim(["hello"]);
    for (const key of ["x", ":", "q", "Enter"]) s = vimKey(s, key);
    expect(s.exited).toBe(false);
    expect(s.message).toContain("未保存");
    for (const key of [":", "q", "!", "Enter"]) s = vimKey(s, key);
    expect(s.exited).toBe(true);
    expect(s.lines).toEqual(["hello"]);
    expect(s.history).toHaveLength(0);
  });
  it("wraps search, supports cancellation and reports missing terms", () => {
    let s = createVim(["ghost ghost"]);
    for (const key of ["/", ..."ghost", "Enter"]) s = vimKey(s, key);
    expect(s.col).toBe(6);
    expect(vimKey(s, "n").col).toBe(0);
    s = vimKey(vimKey(s, ":"), "Escape");
    expect(s.mode).toBe("normal");
    for (const key of ["/", ..."missing", "Enter"]) s = vimKey(s, key);
    expect(s.message).toContain("見つかりません");
  });
  it("compares quit safety with saved contents, not undo history", () => {
    let s = createVim(["hello"]);
    for (const key of ["i", "Escape", ":", "q", "Enter"]) s = vimKey(s, key);
    expect(s.exited).toBe(true);
    s = createVim(["hello"]);
    for (const key of ["x", ":", "w", "Enter", "u", ":", "q", "Enter"])
      s = vimKey(s, key);
    expect(s.exited).toBe(false);
    expect(s.message).toContain("未保存");
    s = createVim(["hello"]);
    for (const key of ["x", "u", ":", "q", "Enter"]) s = vimKey(s, key);
    expect(s.exited).toBe(true);
  });
  it("handles counted line deletion, counted G, and the last empty line", () => {
    let s = createVim(["a", "b", "c", "d"]);
    for (const key of ["3", "G"]) s = vimKey(s, key);
    expect(s.row).toBe(2);
    for (const key of ["2", "d", "d"]) s = vimKey(s, key);
    expect(s.lines).toEqual(["a", "b"]);
    s = createVim(["last"]);
    for (const key of ["d", "d"]) s = vimKey(s, key);
    expect(s.lines).toEqual([""]);
    expect([s.row, s.col]).toEqual([0, 0]);
  });
  it("jumps to counted gg lines and restores the desired column after a short line", () => {
    let s = createVim(["first long line", "short", "third long line"], 0, 8);
    for (const key of "2gg") s = vimKey(s, key);
    expect([s.row, s.col]).toEqual([1, 4]);
    s = vimKey(s, "G");
    expect([s.row, s.col]).toEqual([2, 8]);
    for (const key of "gg") s = vimKey(s, key);
    expect([s.row, s.col]).toEqual([0, 8]);
  });
});

describe("terminal workspace lifecycle", () => {
  it("preserves nested split structure when a pane closes and leaves one final pane", () => {
    let s = createTerminal();
    for (const key of ["d", "s"]) s = terminalKey(s, key);
    expect(paneIds(s.tabs[0])).toEqual([1, 2, 3]);
    s = terminalKey(s, "x");
    expect(paneIds(s.tabs[0])).toEqual([1, 2]);
    for (const key of ["x", "x", "x"]) s = terminalKey(s, key);
    expect(paneIds(s.tabs[0])).toHaveLength(1);
  });
  it("closes a one-pane tab and restores a valid focus", () => {
    let s = createTerminal();
    for (const key of ["d", "t", "x"]) s = terminalKey(s, key);
    expect(s.tabs).toHaveLength(1);
    expect(paneIds(s.tabs[0])).toContain(s.focus);
    expect(s.tab).toBe(0);
  });
});

describe("Ghostty missions require the requested action", () => {
  it.each([
    { id: "focus", setup: "", expected: "d", wrong: "s" },
    { id: "tabs", setup: "t", expected: "[", wrong: "]" },
    { id: "tabs", setup: "t[", expected: "]", wrong: "[" },
    { id: "workflow", setup: "", expected: "d", wrong: "s" },
    { id: "workflow", setup: "dt", expected: "[", wrong: "]" },
  ])("$id: accepts $expected instead of $wrong", ({ id, setup, expected, wrong }) => {
    const lesson = lessons.find((lesson) => lesson.id === id)!;
    const vim = createVim(lesson.lines);
    const terminal = [...setup].reduce(
      (state, key, step) => ghosttyLessonKey(lesson, step, state, key),
      createTerminal(),
    );
    const step = setup.length;
    const mission = lesson.steps[step];

    expect(mission.check(vim, terminalKey(terminal, wrong))).toBe(false);
    expect(ghosttyLessonKey(lesson, step, terminal, wrong)).toBe(terminal);
    expect(
      mission.check(vim, ghosttyLessonKey(lesson, step, terminal, expected)),
    ).toBe(true);
  });

  it("lets Lesson 8 finish after an extra right split key", () => {
    const lesson = lessons.find((lesson) => lesson.id === "split")!;
    const vim = createVim(lesson.lines);
    const split = ghosttyLessonKey(lesson, 0, createTerminal(), "d");
    const extra = ghosttyLessonKey(lesson, 1, split, "d");
    expect(extra).toBe(split);
    const finished = ghosttyLessonKey(lesson, 1, extra, "s");
    expect(paneIds(finished.tabs[0])).toEqual([1, 2, 3]);
    expect(lesson.steps[1].check(vim, finished)).toBe(true);
  });
});
