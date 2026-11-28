import type { VimState, TerminalState } from "./engine";
import { paneIds, terminalKey } from "./engine";

type Step = {
  text: string;
  hint: string;
  check: (vim: VimState, terminal: TerminalState) => boolean;
  target?: { row: number; col: number };
  practiceKey?: string;
};
export type Lesson = {
  id: string;
  course: "nvim" | "ghostty";
  title: string;
  subtitle: string;
  minutes: number;
  description: string;
  keys: { key: string; label: string }[];
  tip: string;
  beginner?: true;
  lines: string[];
  row?: number;
  col?: number;
  steps: Step[];
};
const position = (row: number, col: number) => ({
  target: { row, col },
  check: (v: VimState) => v.row === row && v.col === col,
});
const insertText = "Hello, Vim!";
const hasInsertText = (v: VimState) => v.lines.join("\n") === insertText;

export function advanceLessonStep(
  lesson: Lesson,
  step: number,
  vim: VimState,
  terminal: TerminalState,
) {
  if (lesson.id === "insert" && step === 2 && !hasInsertText(vim)) return 1;
  while (lesson.steps[step]?.check(vim, terminal)) {
    step++;
    if (lesson.id !== "save") break;
  }
  return step;
}

function ghosttyStep(
  practiceKey: string,
  text: string,
  check: (terminal: TerminalState) => boolean,
): Step {
  return {
    text,
    hint: `練習キー ${practiceKey}`,
    practiceKey,
    check: (_v, terminal) =>
      terminal.lastAction === practiceKey && check(terminal),
  };
}

export function ghosttyLessonKey(
  lesson: Lesson,
  step: number,
  terminal: TerminalState,
  key: string,
): TerminalState {
  return lesson.steps[step]?.practiceKey === key
    ? terminalKey(terminal, key)
    : terminal;
}

export const lessons: Lesson[] = [
  {
    id: "motions",
    course: "nvim",
    beginner: true,
    title: "カーソル移動",
    subtitle: "カーソル移動",
    minutes: 3,
    description:
      "光っている文字がカーソル、黄色い枠が移動先です。この練習では矢印キーの代わりに h・j・k・l を使います。",
    keys: [
      { key: "h", label: "左へ" },
      { key: "j", label: "下へ" },
      { key: "k", label: "上へ" },
      { key: "l", label: "右へ" },
    ],
    tip: "j は下に伸びる形。だから「下」。k はその隣で「上」と覚えよう。",
    lines: [
      "first line,",
      "line two.",
      "third line.",
      "fourth line.",
    ],
    steps: [
      {
        text: "小文字の l（エル）を3回押して、右の目印へ",
        hint: "l → l → l（数字の 1 ではなく、アルファベットの小文字のエル）",
        ...position(0, 3),
      },
      {
        text: "j を2回押して、2行下へ移動",
        hint: "j → j",
        ...position(2, 3),
      },
      { text: "h を2回押して、左へ移動", hint: "h → h", ...position(2, 1) },
      { text: "k を1回押して、上へ移動", hint: "k", ...position(1, 1) },
    ],
  },
  {
    id: "words",
    course: "nvim",
    beginner: true,
    title: "単語・行の移動",
    subtitle: "単語・行の移動",
    minutes: 3,
    description:
      "w で次の単語の先頭、e で単語の末尾、b で単語の先頭へ移動します。0 と $ で行頭・行末へ移動します。",
    keys: [
      { key: "w", label: "次の単語へ" },
      { key: "e", label: "単語の末尾" },
      { key: "b", label: "単語の先頭へ" },
      { key: "0", label: "行頭へ" },
      { key: "$", label: "行末へ" },
    ],
    tip: "w は次の単語の先頭、e は単語の末尾。進みすぎたら w・b で前後に移動するか、0（ゼロ）で行頭に戻れます。",
    lines: ["first field with sample values"],
    steps: [
      { text: "w で field の先頭へ", hint: "w", ...position(0, 6) },
      { text: "e で field の末尾へ", hint: "e", ...position(0, 10) },
      { text: "b で field の先頭に戻る", hint: "b", ...position(0, 6) },
      {
        text: "Shift + 4（$）で行末へ。画面の $ キーでも OK",
        hint: "Shift を押したまま 4 を押します。$ の位置が違う配列なら、$ を入力できるキーを使ってください。",
        ...position(0, 29),
      },
      {
        text: "0 で行頭に戻る",
        hint: "0（数字のゼロ）",
        ...position(0, 0),
      },
    ],
  },
  {
    id: "insert",
    course: "nvim",
    beginner: true,
    title: "入力とモード",
    subtitle: "入力とモード",
    minutes: 4,
    description:
      "i で文字を入力する INSERT モードに切り替えます。Esc でカーソル移動や編集操作を行う NORMAL モードに戻ります。",
    keys: [
      { key: "i", label: "入力を始める" },
      { key: "Esc", label: "操作モードへ" },
      { key: "a", label: "カーソルの後へ入力" },
    ],
    tip: "半角英数で入力します。入力を間違えたら Backspace で消せます。文の途中で Esc を押したら、a でカーソルの文字の後ろから入力を続けられます。",
    lines: [""],
    steps: [
      {
        text: "小文字の i を押して INSERT（入力）モードへ",
        hint: "i",
        check: (v) => v.mode === "insert",
      },
      {
        text: `${insertText} と入力する（半角英数）`,
        hint: "H と V は大文字。カンマの後に半角スペースを1つ入れ、最後は ! です。",
        check: (v) => v.mode === "insert" && hasInsertText(v),
      },
      {
        text: "Esc で NORMAL（操作）モードへ戻る",
        hint: "Esc",
        check: (v) => v.mode === "normal" && hasInsertText(v),
      },
    ],
  },
  {
    id: "edit",
    course: "nvim",
    beginner: true,
    title: "削除と取り消し",
    subtitle: "削除と取り消し",
    minutes: 4,
    description:
      "x で一文字、dd で一行を削除します。u で直前の編集を取り消します。",
    keys: [
      { key: "x", label: "一文字削除" },
      { key: "u", label: "取り消し" },
      { key: "j", label: "下へ移動" },
      { key: "k", label: "上へ移動" },
      { key: "dd", label: "一行削除" },
    ],
    tip: "dd のようにキーを2回押す操作は、同時押しではなく「順番に」押します。",
    lines: ["hello!", "delete me", "keep learning"],
    col: 5,
    steps: [
      {
        text: "x で ! を削除する",
        hint: "x",
        check: (v) => v.lines[0] === "hello",
      },
      {
        text: "u で削除を取り消す",
        hint: "u",
        check: (v) => v.lines[0] === "hello!",
      },
      { text: "j で2行目に移動する", hint: "j", check: (v) => v.row === 1 },
      {
        text: "d を2回押して delete me の行を削除",
        hint: "違う行を消したら u で元に戻し、j（下）か k（上）で2行目に移動してから d → d。",
        check: (v) => v.lines.join("\n") === "hello!\nkeep learning",
      },
    ],
  },
  {
    id: "counts",
    course: "nvim",
    title: "回数とジャンプ",
    subtitle: "回数とジャンプ",
    minutes: 3,
    description:
      "数字を付けると操作を指定回数繰り返します。3j は3行下、2k は2行上へ移動します。gg は先頭行、G は最終行へ移動します。",
    keys: [
      { key: "3j", label: "3行下へ" },
      { key: "2k", label: "2行上へ" },
      { key: "gg", label: "最初の行へ" },
      { key: "G", label: "最後の行へ" },
    ],
    tip: "3j は 3 と j を順番に。数字 × 動作という考え方は、Vim のいろいろな操作で使えます。",
    lines: [
      "first line",
      "second line",
      "third line",
      "fourth line",
      "fifth line",
      "sixth line",
    ],
    steps: [
      {
        text: "3j で3行下へ移動",
        hint: "1行目から 3 → j。j を3回ではなく、数字を先に入力します。",
        check: (v) => v.lastAction === "3j" && v.row === 3,
      },
      {
        text: "2k で2行上へ戻る",
        hint: "4行目から 2 → k。k を2回ではなく、数字を先に入力します。",
        check: (v) => v.lastAction === "2k" && v.row === 1,
      },
      {
        text: "G で最終行へ",
        hint: "G（Shift + g）",
        check: (v) => v.lastAction === "G" && v.row === 5,
      },
      {
        text: "gg で最初の行へ",
        hint: "g → g",
        check: (v) => v.lastAction === "gg" && v.row === 0,
      },
    ],
  },
  {
    id: "search",
    course: "nvim",
    title: "検索",
    subtitle: "検索",
    minutes: 3,
    description:
      "/ に続けて検索語を入力し、Enter で検索します。n で次の一致箇所へ移動します。",
    keys: [
      { key: "/", label: "検索を始める" },
      { key: "Enter", label: "検索を実行" },
      { key: "n", label: "次の候補" },
    ],
    tip: "検索は末尾まで進むと先頭に戻ります。Esc を押せば検索入力をキャンセルできます。",
    lines: [
      "search example",
      "hello ghostty",
      "another example",
      "learn with ghostty",
      "end of file",
    ],
    steps: [
      {
        text: "/ghostty と入力して Enter",
        hint: "/ → ghostty → Enter",
        check: (v) =>
          v.search === "ghostty" && position(1, 6).check(v) && v.mode === "normal",
      },
      {
        text: "n で次の ghostty を探す",
        hint: "n",
        check: (v) =>
          v.lastAction === "n" && v.search === "ghostty" && position(3, 11).check(v),
      },
    ],
  },
  {
    id: "save",
    course: "nvim",
    title: "保存と終了",
    subtitle: "保存と終了",
    minutes: 3,
    description:
      ":w は保存、:q は終了です。: に続けてコマンドを入力し、Enter で実行します。",
    keys: [
      { key: ":w", label: "保存" },
      { key: ":q", label: "終了" },
      { key: ":wq", label: "保存して終了" },
      { key: ":q!", label: "変更を捨てて終了" },
    ],
    tip: "この練習では本物のファイルやブラウザは閉じません。実機で :q! を使うと変更は失われるので気をつけて。",
    lines: ["I can use Neovim."],
    steps: [
      {
        text: ":w を入力して Enter で保存",
        hint: ": → w → Enter",
        check: (v) => v.saved,
      },
      {
        text: ":q を入力して Enter で終了",
        hint: ": → q → Enter",
        check: (v) => v.exited,
      },
    ],
  },
  {
    id: "split",
    course: "ghostty",
    title: "ペインの分割",
    subtitle: "ペインの分割",
    minutes: 3,
    description:
      "ペイン分割で、ひとつのタブに複数のターミナル画面を表示します。右方向と下方向への分割を練習します。",
    keys: [
      { key: "d", label: "右に分割（練習）" },
      { key: "s", label: "下に分割（練習）" },
    ],
    tip: "新しいペインにフォーカスが移ります。「タブ」は作業のまとまり、「ペイン」は同時に見たい画面、と使い分けよう。",
    lines: [""],
    steps: [
      ghosttyStep("d", "d で右にペインを分割", (t) =>
        paneIds(t.tabs[t.tab]).length === 2,
      ),
      ghosttyStep("s", "s で今のペインを下に分割", (t) =>
        paneIds(t.tabs[t.tab]).length === 3,
      ),
    ],
  },
  {
    id: "focus",
    course: "ghostty",
    title: "ペインの移動と拡大",
    subtitle: "ペインの移動と拡大",
    minutes: 3,
    description:
      "ペイン間のフォーカス移動とズームを練習します。フォーカス中のペインは青枠で表示され、ズームするとそのペインだけを表示します。",
    keys: [
      { key: "d", label: "右に分割" },
      { key: "h", label: "前のペイン" },
      { key: "l", label: "次のペイン" },
      { key: "z", label: "ズーム切替" },
    ],
    tip: "ズームはペインを閉じる操作ではありません。もう一度切り替えると、元の分割に戻れます。",
    lines: [""],
    steps: [
      ghosttyStep("d", "d で右に分割してペインを2つにする", (t) =>
        paneIds(t.tabs[t.tab]).length === 2,
      ),
      ghosttyStep("h", "h で前のペインへ移動", (t) => t.focus === 1),
      ghosttyStep("l", "l で次のペインへ移動", (t) => t.focus === 2),
      ghosttyStep("z", "z でペインを拡大", (t) => t.zoom),
      ghosttyStep("z", "もう一度 z で分割に戻る", (t) => !t.zoom),
    ],
  },
  {
    id: "tabs",
    course: "ghostty",
    title: "タブの作成と移動",
    subtitle: "タブの作成と移動",
    minutes: 3,
    description:
      "タブの作成と切り替えを練習します。タブごとにペインの構成を分けられます。",
    keys: [
      { key: "t", label: "新しいタブ" },
      { key: "[", label: "前のタブ" },
      { key: "]", label: "次のタブ" },
    ],
    tip: "実機の ⌘ T / Ctrl + Shift + T はブラウザの操作と競合します。ここでは安全な練習キーで構造を覚えます。",
    lines: [""],
    steps: [
      ghosttyStep("t", "t で新しいタブを作る", (t) => t.tabs.length === 2),
      ghosttyStep("[", "[ で前のタブへ戻る", (t) => t.tab === 0),
      ghosttyStep("]", "] で次のタブに移動", (t) => t.tab === 1),
    ],
  },
  {
    id: "workflow",
    course: "ghostty",
    title: "ペイン・タブの操作",
    subtitle: "ペイン・タブの操作",
    minutes: 4,
    description:
      "ペインの分割、タブの作成と切り替え、ペインを閉じる操作を順に練習します。",
    keys: [
      { key: "d", label: "右に分割" },
      { key: "t", label: "新しいタブ" },
      { key: "[", label: "前のタブ" },
      { key: "x", label: "ペインを閉じる" },
    ],
    tip: "Linux の標準設定では Ctrl + Shift + W でタブ全体（中のすべてのペイン）が閉じます。実機でペインやタブを閉じる前に作業内容を保存しよう。",
    lines: [""],
    steps: [
      ghosttyStep("d", "d で右に分割してペインを2つにする", (t) =>
        paneIds(t.tabs[0]).length === 2,
      ),
      ghosttyStep("t", "t で別の作業用タブを作成", (t) => t.tabs.length === 2),
      ghosttyStep("[", "[ で最初のタブに戻る", (t) => t.tab === 0),
      ghosttyStep("x", "x でフォーカス中のペインを閉じる", (t) =>
        paneIds(t.tabs[0]).length === 1,
      ),
    ],
  },
];

/** Real Ghostty actions are shown separately from deliberately safe practice keys. */
export const ghosttyReference = [
  {
    key: "d",
    label: "右に分割",
    mac: "⌘ D",
    linux: "Ctrl + Shift + O",
    action: "new_split:right",
  },
  {
    key: "s",
    label: "下に分割",
    mac: "⌘ ⇧ D",
    linux: "Ctrl + Shift + E",
    action: "new_split:down",
  },
  {
    key: "h",
    label: "前のペイン",
    mac: "⌘ [",
    linux: "Ctrl + Super + [",
    action: "goto_split:previous",
  },
  {
    key: "l",
    label: "次のペイン",
    mac: "⌘ ]",
    linux: "Ctrl + Super + ]",
    action: "goto_split:next",
  },
  {
    key: "z",
    label: "ズーム切替",
    mac: "⌘ ⇧ Enter",
    linux: "Ctrl + Shift + Enter",
    action: "toggle_split_zoom",
  },
  {
    key: "t",
    label: "新しいタブ",
    mac: "⌘ T",
    linux: "Ctrl + Shift + T",
    action: "new_tab",
  },
  {
    key: "[",
    label: "前のタブ",
    mac: "⌘ ⇧ [",
    linux: "Ctrl + Shift + Tab",
    action: "previous_tab",
  },
  {
    key: "]",
    label: "次のタブ",
    mac: "⌘ ⇧ ]",
    linux: "Ctrl + Tab",
    action: "next_tab",
  },
  {
    key: "x",
    label: "ペインを閉じる",
    mac: "⌘ W",
    linux: "標準キーなし",
    linuxBinding: "keybind = ctrl+alt+shift+w=close_surface",
    action: "close_surface",
  },
];
