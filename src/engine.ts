export type Mode = "normal" | "insert" | "command" | "search";
export type Snapshot = { lines: string[]; row: number; col: number };
export type VimState = Snapshot & {
  mode: Mode;
  curswant: number;
  pending: string;
  lastAction: string;
  input: string;
  search: string;
  history: Snapshot[];
  saved: boolean;
  savedText: string;
  exited: boolean;
  message: string;
};

/** Small, deterministic teaching simulator. It intentionally isn't a full Vim emulator. */
export function createVim(lines: string[], row = 0, col = 0): VimState {
  return {
    lines: [...lines],
    row,
    col,
    mode: "normal",
    curswant: col,
    pending: "",
    lastAction: "",
    input: "",
    search: "",
    history: [],
    saved: false,
    savedText: lines.join("\n"),
    exited: false,
    message: "",
  };
}

function clamp(s: VimState): VimState {
  s.row = Math.max(0, Math.min(s.row, s.lines.length - 1));
  s.col = Math.max(
    0,
    Math.min(
      s.col,
      Math.max(0, s.lines[s.row].length - (s.mode === "insert" ? 0 : 1)),
    ),
  );
  return s;
}

function remember(s: VimState) {
  s.history = [...s.history, { lines: [...s.lines], row: s.row, col: s.col }];
  s.saved = false;
}

function find(s: VimState, query: string) {
  const matches: { row: number; col: number }[] = [];
  if (!query) return;
  s.lines.forEach((line, row) => {
    let col = line.indexOf(query);
    while (col !== -1) {
      matches.push({ row, col });
      col = line.indexOf(query, col + Math.max(1, query.length));
    }
  });
  const hit =
    matches.find((m) => m.row > s.row || (m.row === s.row && m.col > s.col)) ||
    matches[0];
  if (hit) Object.assign(s, hit, { curswant: hit.col });
  else s.message = `見つかりません: ${query}`;
  return hit;
}

/** Apply one browser-independent key, preserving snapshots for undo. */
export function vimKey(previous: VimState, key: string): VimState {
  const s: VimState = {
    ...previous,
    lines: [...previous.lines],
    lastAction: "",
    message: "",
  };
  if (s.exited) return s;
  if (key === "Escape") {
    if (s.mode === "insert") {
      s.col = Math.max(0, s.col - 1);
      s.curswant = s.col;
    }
    s.mode = "normal";
    s.pending = "";
    s.input = "";
    return clamp(s);
  }
  if (s.mode === "command" || s.mode === "search") {
    if (key === "Backspace") s.input = s.input.slice(0, -1);
    else if (key === "Enter") {
      if (s.mode === "search") {
        s.search = s.input;
        find(s, s.search);
      } else if (["w", "q", "q!", "wq", "x"].includes(s.input)) {
        if (["w", "wq", "x"].includes(s.input)) {
          s.saved = true;
          s.savedText = s.lines.join("\n");
          s.message = '"practice.txt" 保存しました';
        }
        if (["q", "q!", "wq", "x"].includes(s.input)) {
          if (s.input === "q" && s.lines.join("\n") !== s.savedText)
            s.message = "未保存です。:w で保存するか :q! で破棄します。";
          else {
            if (s.input === "q!") {
              s.lines = s.savedText.split("\n");
              s.history = [];
            }
            s.exited = true;
          }
        }
      } else s.message = "練習で使えるコマンド: :w / :q / :q! / :wq";
      s.mode = "normal";
      s.input = "";
    } else if (key.length === 1) s.input += key;
    return clamp(s);
  }
  if (s.mode === "insert") {
    const line = s.lines[s.row];
    if (key === "Backspace") {
      if (s.col > 0) {
        s.lines[s.row] = line.slice(0, s.col - 1) + line.slice(s.col);
        s.col--;
      } else if (s.row > 0) {
        s.col = s.lines[s.row - 1].length;
        s.lines[s.row - 1] += line;
        s.lines.splice(s.row, 1);
        s.row--;
      }
    } else if (key === "Enter") {
      s.lines.splice(s.row, 1, line.slice(0, s.col), line.slice(s.col));
      s.row++;
      s.col = 0;
    } else if (key.length === 1) {
      s.lines[s.row] = line.slice(0, s.col) + key + line.slice(s.col);
      s.col++;
    }
    return s;
  }
  if (s.pending.endsWith("g") && key !== "g") {
    s.pending = "";
    return s;
  }
  if (/^[1-9]$/.test(key) || (key === "0" && /^\d+$/.test(s.pending))) {
    s.pending = (s.pending + key).slice(0, 3);
    return s;
  }
  const hadCount = /^\d/.test(s.pending);
  const requestedCount = parseInt(s.pending) || 1;
  const count = Math.min(99, requestedCount);
  const countPrefix = hadCount ? String(requestedCount) : "";
  const prefix = s.pending.replace(/^\d+/, "");
  s.pending = "";
  if (key === "d" && prefix !== "d") {
    s.pending = `${count === 1 ? "" : count}d`;
    return s;
  }
  if (key === "g" && prefix !== "g") {
    s.pending = `${countPrefix}g`;
    return s;
  }
  switch (key) {
    case "h":
      s.col -= count;
      break;
    case "l":
      s.col += count;
      break;
    case "j":
    case "k":
      s.row += key === "j" ? count : -count;
      s.col = s.curswant;
      s.lastAction = countPrefix + key;
      break;
    case "0":
      s.col = 0;
      break;
    case "$":
      s.col = s.lines[s.row].length - 1;
      s.curswant = Infinity;
      break;
    case "g":
      if (prefix === "g") {
        s.row = requestedCount - 1;
        s.col = s.curswant;
        s.lastAction = countPrefix + "gg";
      }
      break;
    case "G":
      s.row = hadCount ? requestedCount - 1 : s.lines.length - 1;
      s.col = s.curswant;
      s.lastAction = countPrefix + key;
      break;
    case "w":
    case "b":
    case "e": {
      for (let n = 0; n < count; n++) {
        const text = s.lines.join("\n");
        let offset =
          s.lines.slice(0, s.row).reduce((a, b) => a + b.length + 1, 0) + s.col;
        const words = [...text.matchAll(/\w+|[^\w\s]+/g)].map((m) => ({
          start: m.index!,
          end: m.index! + m[0].length - 1,
        }));
        if (key === "w")
          offset =
            words.find((w) => w.start > offset)?.start ??
            Math.max(0, text.length - 1);
        if (key === "b")
          offset =
            [...words].reverse().find((w) => w.start < offset)?.start ?? 0;
        if (key === "e")
          offset =
            words.find((w) => w.end > offset)?.end ??
            Math.max(0, text.length - 1);
        const before = text.slice(0, offset).split("\n");
        s.row = before.length - 1;
        s.col = before.at(-1)!.length;
      }
      break;
    }
    case "i":
      remember(s);
      s.mode = "insert";
      break;
    case "a":
      remember(s);
      s.mode = "insert";
      s.col += s.lines[s.row].length ? 1 : 0;
      break;
    case "A":
      remember(s);
      s.mode = "insert";
      s.col = s.lines[s.row].length;
      break;
    case "o":
      remember(s);
      s.lines.splice(s.row + 1, 0, "");
      s.row++;
      s.col = 0;
      s.mode = "insert";
      break;
    case "x":
      remember(s);
      s.lines[s.row] =
        s.lines[s.row].slice(0, s.col) + s.lines[s.row].slice(s.col + count);
      break;
    case "d":
      if (prefix === "d") {
        remember(s);
        s.lines.splice(s.row, count);
        if (!s.lines.length) s.lines = [""];
      }
      break;
    case "u": {
      const snapshot = s.history.at(-1);
      if (snapshot) {
        Object.assign(s, snapshot, { lines: [...snapshot.lines] });
        s.history = s.history.slice(0, -1);
        s.saved = false;
      }
      break;
    }
    case "/":
      s.mode = "search";
      s.input = "";
      break;
    case "n":
      if (find(s, s.search)) s.lastAction = countPrefix + key;
      break;
    case ":":
      s.mode = "command";
      s.input = "";
      break;
    default:
      s.message = "ヒントのキーを試してみよう。失敗しても大丈夫。";
  }
  clamp(s);
  if (
    ["h", "l", "0", "w", "b", "e"].includes(key) ||
    (!s.lastAction &&
      key !== "$" &&
      (s.row !== previous.row || s.col !== previous.col))
  ) {
    s.curswant = s.col;
  }
  return s;
}

export type Pane =
  | { id: number }
  | { direction: "row" | "column"; children: [Pane, Pane] };
export type TerminalState = {
  tabs: Pane[];
  tab: number;
  focus: number;
  nextId: number;
  zoom: boolean;
  lastAction: string;
};
export const createTerminal = (): TerminalState => ({
  tabs: [{ id: 1 }],
  tab: 0,
  focus: 1,
  nextId: 2,
  zoom: false,
  lastAction: "",
});
export const paneIds = (pane: Pane): number[] =>
  "id" in pane ? [pane.id] : pane.children.flatMap(paneIds);

function splitPane(
  pane: Pane,
  id: number,
  next: number,
  direction: "row" | "column",
): Pane {
  if ("id" in pane)
    return pane.id === id
      ? { direction, children: [pane, { id: next }] }
      : pane;
  return {
    ...pane,
    children: pane.children.map((p) => splitPane(p, id, next, direction)) as [
      Pane,
      Pane,
    ],
  };
}
function removePane(pane: Pane, id: number): Pane | null {
  if ("id" in pane) return pane.id === id ? null : pane;
  const a = removePane(pane.children[0], id),
    b = removePane(pane.children[1], id);
  return a && b ? { ...pane, children: [a, b] } : a || b;
}

/** Safe practice keys avoid reserved browser shortcuts such as Cmd+T and Cmd+W. */
export function terminalKey(
  previous: TerminalState,
  key: string,
): TerminalState {
  const s = { ...previous, tabs: [...previous.tabs], lastAction: key };
  if (key === "d" || key === "s") {
    if (paneIds(s.tabs[s.tab]).length >= 6) return previous;
    s.tabs[s.tab] = splitPane(
      s.tabs[s.tab],
      s.focus,
      s.nextId,
      key === "d" ? "row" : "column",
    );
    s.focus = s.nextId++;
    s.zoom = false;
  } else if (key === "h" || key === "l") {
    const ids = paneIds(s.tabs[s.tab]);
    s.focus =
      ids[
        (ids.indexOf(s.focus) + (key === "l" ? 1 : ids.length - 1)) % ids.length
      ];
  } else if (key === "t" && s.tabs.length < 5) {
    s.tabs.push({ id: s.nextId });
    s.focus = s.nextId++;
    s.tab = s.tabs.length - 1;
    s.zoom = false;
  } else if (key === "[" || key === "]") {
    s.tab = (s.tab + (key === "]" ? 1 : s.tabs.length - 1)) % s.tabs.length;
    s.focus = paneIds(s.tabs[s.tab])[0];
    s.zoom = false;
  } else if (key === "z") s.zoom = !s.zoom;
  else if (key === "x") {
    const pane = removePane(s.tabs[s.tab], s.focus);
    if (pane) {
      s.tabs[s.tab] = pane;
      s.focus = paneIds(pane)[0];
    } else if (s.tabs.length > 1) {
      s.tabs.splice(s.tab, 1);
      s.tab = Math.max(0, s.tab - 1);
      s.focus = paneIds(s.tabs[s.tab])[0];
    }
    s.zoom = false;
  }
  return s;
}
