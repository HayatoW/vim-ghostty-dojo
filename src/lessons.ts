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
    title: "ホームポジションから、一歩。",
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
      "small steps,",
      "every day.",
      "make it a habit.",
      "you are doing great!",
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
    title: "文字ではなく、単語で進もう。",
    subtitle: "単語・行の移動",
    minutes: 3,
    description:
      "一文字ずつの移動を卒業。word の w、back の b、end の e。意味と一緒に覚えると、指も自然に動きます。",
    keys: [
      { key: "w", label: "次の単語へ" },
      { key: "e", label: "単語の末尾" },
      { key: "b", label: "単語の先頭へ" },
      { key: "0", label: "行頭へ" },
      { key: "$", label: "行末へ" },
    ],
    tip: "w は次の単語の先頭、e は単語の末尾。進みすぎたら w・b で前後に移動するか、0（ゼロ）で行頭に戻れます。",
    lines: ["small steps make strong habits"],
    steps: [
      { text: "w で steps の先頭へ", hint: "w", ...position(0, 6) },
      { text: "e で steps の末尾へ", hint: "e", ...position(0, 10) },
      { text: "b で steps の先頭に戻る", hint: "b", ...position(0, 6) },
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
    title: "モードを切り替えて、書く。",
    subtitle: "入力とモード",
    minutes: 4,
    description:
      "Vim には「操作する時間」と「書く時間」があります。i で INSERT モードへ。書き終わったら Esc で NORMAL に戻りましょう。",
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
    title: "消しても大丈夫。戻せるから。",
    subtitle: "削除と取り消し",
    minutes: 4,
    description:
      "x は一文字削除、dd は一行削除。そして u は取り消し。失敗を恐れず、編集する感覚をつかみましょう。",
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
    title: "数字を添えると、一気に進む。",
    subtitle: "回数とジャンプ",
    minutes: 3,
    description:
      "操作の前に数字を置く。それだけで「3行下へ」「2行上へ」が一度に。gg と G ならファイルの端まで一瞬です。",
    keys: [
      { key: "3j", label: "3行下へ" },
      { key: "2k", label: "2行上へ" },
      { key: "gg", label: "最初の行へ" },
      { key: "G", label: "最後の行へ" },
    ],
    tip: "3j は 3 と j を順番に。数字 × 動作という考え方は、Vim のいろいろな操作で使えます。",
    lines: [
      "one small step",
      "keep showing up",
      "trust the process",
      "find your rhythm",
      "little by little",
      "you have got this",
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
    title: "探すときも、手はそのまま。",
    subtitle: "検索",
    minutes: 3,
    description:
      "/ に続けて探したい言葉を入力し、Enter。次の候補へは n で進めます。長いファイルでも迷子になりません。",
    keys: [
      { key: "/", label: "検索を始める" },
      { key: "Enter", label: "検索を実行" },
      { key: "n", label: "次の候補" },
    ],
    tip: "検索は末尾まで進むと先頭に戻ります。Esc を押せば検索入力をキャンセルできます。",
    lines: [
      "tools for your flow",
      "hello ghostty",
      "stay on the keyboard",
      "learn with ghostty",
      "make yourself at home",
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
    title: "保存して、安心して終了。",
    subtitle: "保存と終了",
    minutes: 3,
    description:
      "「Vim から出られない」をここで卒業。:w は保存、:q は終了。コロンでコマンドを入力し、Enter で実行します。",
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
    title: "画面を分けて、視野を広げる。",
    subtitle: "ペインの分割",
    minutes: 3,
    description:
      "エディタとターミナルを並べたい。そんなときはペイン分割。ひとつのタブの中に、複数の作業スペースを作れます。",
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
    title: "行きたい画面へ、手を離さず。",
    subtitle: "ペインの移動と拡大",
    minutes: 3,
    description:
      "画面を分けたら、次は行き来。フォーカス中のペインが青く光ります。ひとつに集中したいときはズームしてみましょう。",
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
    title: "作業ごとに、居場所をつくる。",
    subtitle: "タブの作成と移動",
    minutes: 3,
    description:
      "開発用、調べもの用、サーバー用。タブで作業のまとまりを分けると、画面も頭の中もすっきりします。",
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
    title: "自分だけの作業場を、つくろう。",
    subtitle: "まとめのチャレンジ",
    minutes: 4,
    description:
      "最後は小さな実践。2つのペインで作業し、新しいタブへ移動。そして不要なペインを閉じて、気持ちよく整えましょう。",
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
