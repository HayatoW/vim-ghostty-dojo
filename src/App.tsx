import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Clock3,
  Command,
  ExternalLink,
  Flame,
  Github,
  Keyboard,
  Lightbulb,
  Menu,
  Play,
  RotateCcw,
  Sparkles,
  Target,
  Terminal,
  Trophy,
  X,
} from "lucide-react";
import {
  createTerminal,
  createVim,
  paneIds,
  vimKey,
} from "./engine";
import type { Pane } from "./engine";
import {
  advanceLessonStep,
  ghosttyLessonKey,
  ghosttyReference,
  lessons,
} from "./lessons";
import { readPracticeKey } from "./practiceKeys";
import type { KeyboardNotice } from "./practiceKeys";
import {
  matchesCheatSheetQuery,
  mergeProgress,
  nextIncompleteLessonIndex,
  normalizeProgress,
  parsePageHash,
} from "./progress";
import type { OsPreference, PageId, Progress } from "./progress";

const storageKey = "vim-ghostty-dojo:v1";
const osStorageKey = "vim-ghostty-dojo:os";
const lessonIds = lessons.map((l) => l.id);
const freshProgress = (): Progress => ({
  completed: [],
  current: lessons[0].id,
  keys: 0,
  days: [],
});

/** Storage is optional: private browsing or a damaged value must never break learning. */
function loadProgress(): Progress {
  try {
    return normalizeProgress(
      JSON.parse(localStorage.getItem(storageKey) || "null"),
      lessonIds,
      lessons[0].id,
    );
  } catch {
    return freshProgress();
  }
}

function loadOs(): OsPreference {
  const fallback: OsPreference =
    typeof navigator !== "undefined" && navigator.platform.startsWith("Linux")
      ? "linux"
      : "mac";
  try {
    const saved = localStorage.getItem(osStorageKey);
    return saved === "mac" || saved === "linux" ? saved : fallback;
  } catch {
    return fallback;
  }
}

function Ghost({ small = false }: { small?: boolean }) {
  return (
    <svg
      className={small ? "ghost small" : "ghost"}
      viewBox="0 0 80 88"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M12 72V37C12 20 23 9 40 9s28 11 28 28v35L57 65 46 74 35 65 24 74 12 72Z"
        fill="currentColor"
      />
      <rect
        x="27"
        y="30"
        width="7"
        height="12"
        rx="3.5"
        className="ghost-eye"
      />
      <rect
        x="46"
        y="30"
        width="7"
        height="12"
        rx="3.5"
        className="ghost-eye"
      />
      <path
        d="m34 52 6 5 6-5"
        className="ghost-mouth"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function TerminalPane({
  pane,
  focus,
  zoom,
}: {
  pane: Pane;
  focus: number;
  zoom: boolean;
}) {
  if (!("id" in pane))
    return (
      <div className={`split split-${pane.direction}`}>
        {pane.children
          .filter((p) => !zoom || paneIds(p).includes(focus))
          .map((p, i) => (
            <TerminalPane key={i} pane={p} focus={focus} zoom={zoom} />
          ))}
      </div>
    );
  return (
    <div className={`terminal-pane ${pane.id === focus ? "pane-active" : ""}`}>
      <span className="pane-label">
        ペイン {pane.id}
        {pane.id === focus ? " · フォーカス中" : ""}
      </span>
      <div>
        <span className="prompt">➜</span>{" "}
        <span className="folder">~/workspace</span>
      </div>
      <div className="terminal-note">
        {pane.id === 1 ? "$ nvim hello.txt" : "$ ready for your next idea"}
      </div>
      <span className="terminal-caret" />
    </div>
  );
}

function GhosttyRealKey({
  binding,
  os,
}: {
  binding: (typeof ghosttyReference)[number];
  os: "mac" | "linux";
}) {
  if (os !== "linux" || !binding.linuxBinding) return <kbd>{binding[os]}</kbd>;
  return (
    <span className="ghostty-key-config">
      <span>{binding.linux}（任意の設定例）</span>
      <code>{binding.linuxBinding}</code>
    </span>
  );
}

export default function App() {
  const [progress, setProgress] = useState<Progress>(loadProgress);
  const [page, setPage] = useState<PageId>(() =>
    parsePageHash(window.location.hash),
  );
  const [index, setIndex] = useState(() =>
    Math.max(
      0,
      lessons.findIndex((l) => l.id === progress.current),
    ),
  );
  const lesson = lessons[index];
  const [vim, setVim] = useState(() =>
    createVim(lesson.lines, lesson.row, lesson.col),
  );
  const [terminal, setTerminal] = useState(createTerminal);
  const [step, setStep] = useState(0);
  const [running, setRunning] = useState(false);
  const [focused, setFocused] = useState(false);
  const [keyboardNotice, setKeyboardNotice] = useState<KeyboardNotice>();
  const [hint, setHint] = useState(false);
  const [history, setHistory] = useState<string[]>([]);
  const [mobileNav, setMobileNav] = useState(false);
  const [os, setOs] = useState<OsPreference>(loadOs);
  const [saveError, setSaveError] = useState(false);
  const [resetConfirm, setResetConfirm] = useState(false);
  const [resetNotice, setResetNotice] = useState(false);
  const [query, setQuery] = useState("");
  const trainer = useRef<HTMLDivElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const complete = step >= lesson.steps.length;
  const acceptsPracticeInput = !complete || lesson.id === "search";
  const activeStep = lesson.steps[step];
  const target = activeStep?.target;
  const insertRecovery = lesson.id === "insert" && step === 1 && vim.mode === "normal";
  const lessonPrompt = insertRecovery
    ? "a を押して、カーソルの文字の後ろから入力を続けてください。"
    : activeStep?.text;
  const percent = Math.round(
    (progress.completed.length / lessons.length) * 100,
  );
  const nextIncomplete = nextIncompleteLessonIndex(
    lessonIds,
    progress.completed,
    index,
  );
  const hasProgress =
    progress.completed.length > 0 ||
    progress.keys > 0 ||
    progress.days.length > 0 ||
    progress.current !== lessons[0].id;
  const trimmedQuery = query.trim();
  const matchedNvimLessons = lessons
    .filter((l) => l.course === "nvim")
    .filter((l) =>
      matchesCheatSheetQuery(
        `${l.subtitle} ${l.title} ${l.keys.map((k) => `${k.key} ${k.label}`).join(" ")}`,
        query,
      ),
    );
  const matchedGhosttyRefs = ghosttyReference.filter((r) =>
    matchesCheatSheetQuery(
      `${r.label} ${r.key} ${r.action} ${r[os]} ${os === "linux" && r.linuxBinding ? r.linuxBinding : ""}`,
      query,
    ),
  );

  useEffect(() => {
    const syncStorage = (event: StorageEvent) => {
      if (event.key === storageKey || event.key === null)
        setProgress(loadProgress());
      if (event.key === osStorageKey || event.key === null) setOs(loadOs());
    };
    const syncHash = () => {
      if (window.location.hash === "#main") return;
      setPage(parsePageHash(window.location.hash));
      setResetConfirm(false);
      setResetNotice(false);
    };
    window.addEventListener("storage", syncStorage);
    window.addEventListener("hashchange", syncHash);
    window.addEventListener("popstate", syncHash);
    return () => {
      window.removeEventListener("storage", syncStorage);
      window.removeEventListener("hashchange", syncHash);
      window.removeEventListener("popstate", syncHash);
    };
  }, []);

  useEffect(() => {
    const onWindowBlur = () => {
      setFocused(false);
      setKeyboardNotice(undefined);
    };
    const onWindowFocus = () => {
      setFocused(document.activeElement === trainer.current);
    };
    window.addEventListener("blur", onWindowBlur);
    window.addEventListener("focus", onWindowFocus);
    return () => {
      window.removeEventListener("blur", onWindowBlur);
      window.removeEventListener("focus", onWindowFocus);
    };
  }, []);

  function navigate(nextPage: PageId) {
    if (nextPage !== page) window.scrollTo({ top: 0 });
    setPage(nextPage);
    setMobileNav(false);
    setResetConfirm(false);
    setResetNotice(false);
    const targetHash = nextPage === "learn" ? "" : `#${nextPage}`;
    if (window.location.hash !== targetHash) {
      window.history.pushState(
        null,
        "",
        targetHash || window.location.pathname + window.location.search,
      );
    }
  }

  function changeOs(nextOs: OsPreference) {
    setOs(nextOs);
    try {
      localStorage.setItem(osStorageKey, nextOs);
    } catch {
      // Ignore storage errors for optional UI preference.
    }
  }
  function persist(next: Progress, replace = false): boolean {
    const merged = replace
      ? next
      : mergeProgress(progress, loadProgress(), next);
    setProgress(merged);
    try {
      localStorage.setItem(storageKey, JSON.stringify(merged));
      setSaveError(false);
      return true;
    } catch {
      setSaveError(true);
      return false;
    }
  }

  function resetAllProgress() {
    const first = lessons[0];
    setIndex(0);
    setVim(createVim(first.lines, first.row, first.col));
    setTerminal(createTerminal());
    setStep(0);
    setRunning(false);
    setHint(false);
    setKeyboardNotice(undefined);
    setHistory([]);
    setResetConfirm(false);
    const saved = persist(freshProgress(), true);
    setResetNotice(saved);
    window.scrollTo({ top: 0 });
  }

  function selectLesson(next: number) {
    const selected = lessons[next];
    setIndex(next);
    setVim(createVim(selected.lines, selected.row, selected.col));
    setTerminal(createTerminal());
    setStep(0);
    setRunning(false);
    setHint(false);
    setKeyboardNotice(undefined);
    setHistory([]);
    navigate("learn");
    persist({ ...progress, current: selected.id });
  }

  function input(key: string) {
    if (!acceptsPracticeInput) return;
    setRunning(true);
    const nextVim = lesson.course === "nvim" ? vimKey(vim, key) : vim;
    const nextTerminal =
      lesson.course === "ghostty"
        ? ghosttyLessonKey(lesson, step, terminal, key)
        : terminal;
    setVim(nextVim);
    setTerminal(nextTerminal);
    setHistory((h) => [...h.slice(-7), key]);
    const nextStep = advanceLessonStep(lesson, step, nextVim, nextTerminal);
    if (nextStep !== step) {
      setStep(nextStep);
      setHint(false);
    } else if (lesson.id === "counts" && /^[0-9]*[jk]$/.test(nextVim.lastAction)) {
      setHint(true);
    }
    const today = new Date().toLocaleDateString("sv-SE");
    persist({
      ...progress,
      keys: progress.keys + 1,
      days: [...new Set([...progress.days, today])],
      completed:
        !complete && nextStep === lesson.steps.length
          ? [...new Set([...progress.completed, lesson.id])]
          : progress.completed,
    });
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget || !acceptsPracticeInput) return;
    const acceptsText =
      lesson.course === "nvim" &&
      (vim.mode === "insert" || vim.mode === "search");
    const result = readPracticeKey(
      event.nativeEvent,
      acceptsText,
      lesson.id === "motions",
    );
    if (!result) return;
    setKeyboardNotice(result.notice);
    if (result.key !== undefined) {
      event.preventDefault();
      if (result.key.startsWith("Arrow")) {
        setVim({
          ...vim,
          message: "ここでは矢印キーの代わりに h・j・k・l を使います。",
        });
      } else {
        input(result.key);
      }
    }
  }

  function tap(key: string, pointerActivation: boolean) {
    input(key === "Esc" ? "Escape" : key === "Space" ? " " : key);
    if (pointerActivation) trainer.current?.focus({ preventScroll: true });
  }

  const modeName = {
    normal: lesson.id === "insert" ? "NORMAL（操作）" : "NORMAL",
    insert: lesson.id === "insert" ? "INSERT（入力）" : "INSERT",
    command: "COMMAND",
    search: "SEARCH",
  }[vim.mode];
  const virtualKeys =
    lesson.course === "ghostty"
      ? lesson.keys.map((k) => k.key)
      : lesson.id === "insert"
        ? [
            ...(insertRecovery ? [] : ["i"]),
            "a",
            "H",
            "e",
            "l",
            "o",
            ",",
            "Space",
            "V",
            "m",
            "!",
            "Backspace",
            "Esc",
          ]
        : [
            ...new Set(
              lesson.keys
                .flatMap((k) =>
                  k.key === "Esc" || k.key === "Enter"
                    ? [k.key]
                    : k.key.split(""),
                )
                .concat(
                  lesson.id === "search"
                    ? [
                        "g",
                        "h",
                        "o",
                        "s",
                        "t",
                        "y",
                        "Enter",
                        "Backspace",
                        "Esc",
                      ]
                    : lesson.id === "save"
                      ? ["Enter", "Backspace", "Esc"]
                      : [],
                ),
            ),
          ];

  return (
    <div className="app-shell">
      <a
        href="#main"
        className="skip-link"
        onClick={(e) => {
          e.preventDefault();
          const main = document.getElementById("main");
          main?.focus();
          main?.scrollIntoView();
        }}
      >
        メインへスキップ
      </a>
      {mobileNav && (
        <button
          className="nav-backdrop"
          aria-label="メニューを閉じる"
          onClick={() => setMobileNav(false)}
        />
      )}
      <aside className={`sidebar ${mobileNav ? "sidebar-open" : ""}`}>
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            navigate("learn");
          }}
        >
          <span className="brand-mark">
            <Terminal size={24} />
          </span>
          <span>
            Vim <span className="brand-amp">&</span> Ghostty
            <span className="brand-subtitle">D O J O</span>
          </span>
        </a>
        <div className="sidebar-caption">YOUR KEYBOARD JOURNEY</div>
        <nav aria-label="メインナビゲーション" className="main-nav">
          <button
            className={page === "learn" ? "nav-active" : ""}
            onClick={() => navigate("learn")}
          >
            <BookOpen size={18} />
            学習コース
            <ChevronRight size={15} />
          </button>
          <button
            className={page === "reference" ? "nav-active" : ""}
            onClick={() => navigate("reference")}
          >
            <Keyboard size={18} />
            チートシート
          </button>
          <button
            className={page === "progress" ? "nav-active" : ""}
            onClick={() => navigate("progress")}
          >
            <Target size={18} />
            学習の記録
          </button>
        </nav>
        <div className="course-navigation">
          {(["nvim", "ghostty"] as const).map((course) => (
            <section key={course} className="course-group">
              <h2>
                {course === "nvim" ? <Command size={15} /> : <Ghost small />}
                {course === "nvim" ? "Neovim のきほん" : "Ghostty のきほん"}
                <span>
                  {
                    progress.completed.filter(
                      (id) =>
                        lessons.find((l) => l.id === id)?.course === course,
                    ).length
                  }
                  /{lessons.filter((l) => l.course === course).length}
                </span>
              </h2>
              {lessons.map(
                (l, i) =>
                  l.course === course && (
                    <button
                      key={l.id}
                      className={`lesson-nav ${index === i && page === "learn" ? "lesson-selected" : ""}`}
                      onClick={() => selectLesson(i)}
                      aria-current={
                        index === i && page === "learn" ? "step" : undefined
                      }
                    >
                      <span
                        className={`lesson-number ${progress.completed.includes(l.id) ? "is-done" : ""}`}
                      >
                        {progress.completed.includes(l.id) ? (
                          <Check size={12} />
                        ) : (
                          String(i + 1).padStart(2, "0")
                        )}
                      </span>
                      <span>{l.subtitle}</span>
                      {index === i && page === "learn" && (
                        <span className="selected-dot" />
                      )}
                    </button>
                  ),
              )}
            </section>
          ))}
        </div>
        <div className="sidebar-bottom">
          <div className="progress-label">
            <span>あなたの一歩</span>
            <strong>{percent}%</strong>
          </div>
          <div className="progress-track">
            <span style={{ width: `${percent}%` }} />
          </div>
          <p>
            {progress.completed.length} / {lessons.length} レッスン完了
          </p>
          <a
            href="https://app.devin.ai/sessions/fd2052018f3d4b239092459500cacbed"
            target="_blank"
            rel="noreferrer"
          >
            <CircleHelp size={14} />
            改善をリクエスト
            <ExternalLink size={12} />
          </a>
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="icon-button mobile-menu"
              aria-label="メニューを開く"
              onClick={() => setMobileNav(true)}
            >
              <Menu size={21} />
            </button>
            <span>道場</span>
            <ChevronRight size={13} />
            <strong>
              {page === "learn"
                ? "学習コース"
                : page === "reference"
                  ? "チートシート"
                  : "学習の記録"}
            </strong>
          </div>
          <div className="topbar-right">
            <span className="beginner-label">
              <span />
              はじめてでも、大丈夫。
            </span>
            <a
              className="icon-button"
              href="https://github.com/HayatoW/vim-ghostty-dojo"
              target="_blank"
              rel="noreferrer"
              aria-label="GitHub リポジトリ"
            >
              <Github size={19} />
            </a>
            <span className="profile-avatar">H</span>
          </div>
        </header>
        <main id="main" tabIndex={-1}>
          {saveError && (
            <div className="storage-warning" role="status">
              このブラウザでは進捗を保存できません。この画面を開いている間は練習できます。
            </div>
          )}
          {page === "learn" ? (
            <>
              <section className="hero">
                <div className="hero-copy">
                  <p className="eyebrow">
                    <span />
                    LESS KEYS. MORE FLOW.
                  </p>
                  <h1>
                    指先から、
                    <br className="mobile-break" />
                    使いこなそう。
                  </h1>
                  <p>
                    読むより、打って覚える。
                    <br className="mobile-break" />
                    Neovim と Ghostty の小さな道場。
                  </p>
                  <div className="hero-meta">
                    <span>
                      <Keyboard size={14} />
                      インストール不要
                    </span>
                    <span>
                      <Clock3 size={14} />
                      1レッスン 3〜4分
                    </span>
                  </div>
                </div>
                <div className="hero-art" aria-hidden="true">
                  <div className="art-terminal">
                    <div className="art-dots">
                      <i />
                      <i />
                      <i />
                      <span>your next flow</span>
                    </div>
                    <div className="art-code">
                      <span>~</span> $ nvim hello.txt
                      <br />
                      <span className="art-comment">
                        # make yourself at home
                      </span>
                      <br />
                      <span className="art-cursor" />
                    </div>
                    <Ghost />
                  </div>
                  <div className="art-keyboard">
                    <span>
                      h<ArrowLeft />
                    </span>
                    <span>
                      j<ArrowDown />
                    </span>
                    <span>
                      k<ArrowUp />
                    </span>
                    <span>
                      l<ArrowRight />
                    </span>
                  </div>
                  <div className="art-spark">
                    <Sparkles size={24} />
                  </div>
                </div>
              </section>
              <div
                className="course-switch"
                role="group"
                aria-label="コースを選択"
              >
                <button
                  className={lesson.course === "nvim" ? "switch-active" : ""}
                  onClick={() => selectLesson(0)}
                >
                  <Command size={17} />
                  Neovim<span>7 LESSONS</span>
                </button>
                <button
                  className={lesson.course === "ghostty" ? "switch-active" : ""}
                  onClick={() => selectLesson(7)}
                >
                  <Ghost small />
                  Ghostty<span>4 LESSONS</span>
                </button>
                <span className="course-switch-note">
                  焦らず、自分のペースで。
                </span>
              </div>
              <div className="lesson-heading">
                <div>
                  <div className="lesson-kicker">
                    LESSON {String(index + 1).padStart(2, "0")}{" "}
                    <span>/ {String(lessons.length).padStart(2, "0")}</span>
                    <i />
                    {lesson.subtitle}
                  </div>
                  <h2>{lesson.title}</h2>
                  <p>{lesson.description}</p>
                </div>
                <span className="duration">
                  <Clock3 size={14} />約{lesson.minutes}分
                </span>
              </div>

              <div className="practice-layout">
                <section className="practice-card" aria-label="キー操作の練習">
                  <div className="practice-toolbar">
                    <div>
                      <span className="live-dot" />
                      <strong>プレイグラウンド</strong>
                      <span className="simulation-label">
                        {lesson.course === "nvim"
                          ? "Neovim シミュレーター"
                          : "Ghostty シミュレーター"}
                      </span>
                    </div>
                    <button
                      className={lesson.beginner ? "practice-reset" : "icon-button"}
                      title="このレッスンをやり直す"
                      aria-label="このレッスンをやり直す"
                      onClick={() => selectLesson(index)}
                    >
                      <RotateCcw size={16} />
                      {lesson.beginner && "最初から"}
                    </button>
                  </div>
                  {lesson.beginner && !complete && (
                    <div className="practice-instruction" role="status">
                      <span>手順 {step + 1}/{lesson.steps.length}</span>
                      {lessonPrompt}
                    </div>
                  )}
                  <div
                    className={`trainer ${focused ? "trainer-focused" : ""} ${complete ? "trainer-complete" : ""}`}
                    ref={trainer}
                    tabIndex={0}
                    onKeyDown={onKeyDown}
                    onKeyUp={(e) => {
                      if (
                        acceptsPracticeInput &&
                        e.target === e.currentTarget &&
                        e.key === "CapsLock"
                      )
                        setKeyboardNotice(
                          e.getModifierState("CapsLock") ? "caps-lock" : undefined,
                        );
                    }}
                    onFocus={(e) => {
                      if (e.target === e.currentTarget) {
                        setFocused(true);
                        setRunning(true);
                      }
                    }}
                    onBlur={() => {
                      setFocused(false);
                      setKeyboardNotice(undefined);
                    }}
                    aria-label={
                      lesson.course === "nvim"
                        ? "Neovim 練習エリア。クリックして英数キーで操作。Tab で移動できます。"
                        : "Ghostty 練習エリア。安全な練習キーで操作。Tab で移動できます。"
                    }
                  >
                    {lesson.course === "nvim" ? (
                      <>
                        <div className="editor-tab">
                          <span className="file-symbol">N</span>practice.txt
                          <span>×</span>
                          <span className="editor-file-note">
                            {vim.saved ? "保存済み" : "練習用ファイル"}
                          </span>
                        </div>
                        <div className="editor-content">
                          {vim.exited ? (
                            <div className="exit-message">
                              <CheckCheck size={25} />
                              <strong>おかえりなさい。</strong>
                              <span>Neovim を終了しました。</span>
                              <span className="exit-prompt">
                                ➜ ~/dojo <i />
                              </span>
                              {acceptsPracticeInput && (
                                <button
                                  className="resume-button"
                                  onClick={() => {
                                    setVim({ ...vim, exited: false });
                                    trainer.current?.focus();
                                  }}
                                >
                                  練習に戻る
                                </button>
                              )}
                            </div>
                          ) : (
                            <>
                              {vim.lines.map((line, row) => (
                                <div
                                  className={`editor-line ${row === vim.row ? "current-line" : ""}`}
                                  key={row}
                                >
                                  <span className="line-number">{row + 1}</span>
                                  <span className="line-text">
                                    {Array.from(
                                      {
                                        length: Math.max(
                                          1,
                                          line.length +
                                            (vim.mode === "insert" &&
                                            row === vim.row &&
                                            vim.col === line.length
                                              ? 1
                                              : 0),
                                        ),
                                      },
                                      (_, col) => (
                                        <span
                                          key={col}
                                          className={`${row === vim.row && col === vim.col ? `cursor cursor-${vim.mode}` : ""} ${
                                            target?.row === row && target.col === col
                                              ? "target-cell"
                                              : ""
                                          }`}
                                        >
                                          {line[col] || " "}
                                        </span>
                                      ),
                                    )}
                                  </span>
                                </div>
                              ))}
                              {Array.from(
                                { length: Math.max(0, 7 - vim.lines.length) },
                                (_, i) => (
                                  <div className="empty-line" key={i}>
                                    ~
                                  </div>
                                ),
                              )}
                            </>
                          )}
                        </div>
                        <div className="vim-status">
                          <span className={`mode mode-${vim.mode}`}>
                            {modeName}
                          </span>
                          <span>practice.txt</span>
                          <span className="vim-pending">{vim.pending}</span>
                          <span>utf-8</span>
                          <span>
                            {vim.row + 1}:{vim.col + 1}
                          </span>
                        </div>
                        <div className="command-line">
                          {vim.mode === "command"
                            ? ":"
                            : vim.mode === "search"
                              ? "/"
                              : ""}
                          {["command", "search"].includes(vim.mode) ? (
                            <>
                              {vim.input}
                              <i />
                            </>
                          ) : (
                            vim.message ||
                            (complete
                              ? "よくできました！"
                              : lesson.id === "edit" && vim.pending === "d"
                                ? "d をもう一度押すと、この行を削除します。Esc でキャンセルできます。"
                              : "Tab で練習エリアから移動できます")
                          )}
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="ghostty-tabs">
                          {terminal.tabs.map((_, i) => (
                            <span
                              key={i}
                              className={i === terminal.tab ? "tab-active" : ""}
                            >
                              <Terminal size={12} />
                              workspace {i + 1}
                            </span>
                          ))}
                          <span className="tab-plus">+</span>
                        </div>
                        <div className="terminal-content">
                          <TerminalPane
                            pane={terminal.tabs[terminal.tab]}
                            focus={terminal.focus}
                            zoom={terminal.zoom}
                          />
                        </div>
                        <div className="ghostty-status">
                          <span>
                            <span className="live-dot" />
                            練習モード
                          </span>
                          <span>
                            {terminal.tabs.length} タブ ·{" "}
                            {paneIds(terminal.tabs[terminal.tab]).length} ペイン
                            {terminal.zoom ? " · ズーム中" : ""}
                          </span>
                        </div>
                      </>
                    )}
                    {!running && !complete && (
                      <div className="start-overlay">
                        <button
                          className="primary-button"
                          onClick={() => {
                            setRunning(true);
                            trainer.current?.focus();
                          }}
                        >
                          <Play size={15} fill="currentColor" />
                          練習をはじめる
                        </button>
                        <span>キーボードでも、下のキーをタップしても OK</span>
                      </div>
                    )}
                  </div>
                  <div className="keyboard-area">
                    <div className="keyboard-area-label">
                      <span>
                        <Keyboard size={14} />
                        {lesson.course === "ghostty"
                          ? "ブラウザ用の練習キー"
                          : "このレッスンのキー"}
                      </span>
                      <span>
                        {focused
                          ? "キー入力を受付中"
                          : "練習エリアをクリックして入力"}
                      </span>
                    </div>
                    <div className="virtual-keys">
                      {virtualKeys.map((key) => (
                        <button
                          key={key}
                          onClick={(e) => tap(key, e.detail > 0)}
                          aria-label={`${key === "Space" ? "空白（Space）" : key} を入力`}
                        >
                          <kbd>{key}</kbd>
                        </button>
                      ))}
                    </div>
                    <p className="keyboard-notice" role="status">
                      {keyboardNotice === "ime"
                        ? "日本語入力をオフにして、半角英数キーで練習してください。"
                        : keyboardNotice === "caps-lock"
                          ? "Caps Lock がオンです。練習キーは大文字と小文字を区別します。"
                          : null}
                    </p>
                    <div className="key-history">
                      <span>入力ログ</span>
                      {history.length ? (
                        history.map((key, i) => (
                          <kbd key={i}>
                            {key === "Escape" ? "Esc" : key === " " ? "␣" : key}
                          </kbd>
                        ))
                      ) : (
                        <span className="history-placeholder">
                          あなたの最初の一打を待っています。
                        </span>
                      )}
                    </div>
                  </div>
                </section>

                <aside className="lesson-guide">
                  <section
                    className={`mission-card ${complete ? "mission-complete" : ""}`}
                  >
                    <div className="section-label">
                      <Target size={16} />
                      今回のミッション
                      <span>
                        {Math.min(step, lesson.steps.length)}/
                        {lesson.steps.length}
                      </span>
                    </div>
                    <div className="mission-progress">
                      <span
                        style={{
                          width: `${(step / lesson.steps.length) * 100}%`,
                        }}
                      />
                    </div>
                    {complete ? (
                      <div className="completion" role="status">
                        <span className="completion-icon">
                          <CheckCheck size={30} />
                        </span>
                        <h3>
                          {progress.completed.length === lessons.length
                            ? "全レッスン、完走！"
                            : "いい感じ。その調子！"}
                        </h3>
                        <p>
                          {progress.completed.length === lessons.length
                            ? "ここからは、実機でも少しずつ。何度でも復習しに戻ってこよう。"
                            : "またひとつ、指が覚えました。小さな一歩が大きな力に。"}
                        </p>
                        <button
                          className="primary-button"
                          onClick={() =>
                            nextIncomplete === -1
                              ? navigate("progress")
                              : selectLesson(nextIncomplete)
                          }
                        >
                          {nextIncomplete === -1
                            ? "学習の記録を見る"
                            : nextIncomplete === index + 1
                              ? "次のレッスンへ"
                              : "未完了のレッスンへ"}
                          <ArrowRight size={16} />
                        </button>
                        <button
                          className="text-button"
                          onClick={() => selectLesson(index)}
                        >
                          もう一度練習する
                        </button>
                      </div>
                    ) : (
                      <>
                        <ol className="mission-list">
                          {lesson.steps.map((s, i) => (
                            <li
                              key={s.text}
                              aria-current={i === step ? "step" : undefined}
                              className={
                                i < step
                                  ? "step-done"
                                  : i === step
                                    ? "step-current"
                                    : ""
                              }
                            >
                              <span className="step-number">
                                {i < step ? <Check size={13} /> : i + 1}
                              </span>
                              <span>{s.text}</span>
                            </li>
                          ))}
                        </ol>
                        <button
                          className="hint-button"
                          onClick={() => setHint(!hint)}
                          onMouseDown={(event) => {
                            if (lesson.beginner && focused) event.preventDefault();
                          }}
                          aria-expanded={hint}
                        >
                          <Lightbulb size={15} />
                          {hint ? "ヒントを閉じる" : "ヒントを見てみる"}
                          <ChevronDown size={14} />
                        </button>
                        {hint && (
                          <p className="hint-text" role="status">
                            {lesson.steps[step].hint}
                          </p>
                        )}
                      </>
                    )}
                  </section>
                  <section className="tip-card">
                    <div>
                      <Lightbulb size={17} />
                      <h3>ひとくちメモ</h3>
                    </div>
                    <p>{lesson.tip}</p>
                  </section>
                  {lesson.course === "ghostty" ? (
                    <section className="real-keys">
                      <div className="section-label">
                        実機ではこのキー
                        <select
                          aria-label="Ghostty の OS"
                          value={os}
                          onChange={(e) =>
                            changeOs(e.target.value as OsPreference)
                          }
                        >
                          <option value="mac">macOS</option>
                          <option value="linux">Linux</option>
                        </select>
                      </div>
                      {ghosttyReference
                        .filter((r) => lesson.keys.some((k) => k.key === r.key))
                        .map((r) => (
                          <div key={r.key}>
                            <span className="ghostty-practice-key">
                              <kbd>{r.key}</kbd> {r.label}
                            </span>
                            <GhosttyRealKey binding={r} os={os} />
                          </div>
                        ))}
                      <p>
                        左はブラウザ用、右は実機用。ここでは練習キーをミッションの順番に押そう。実機ではお使いの設定が優先です。
                      </p>
                    </section>
                  ) : (
                    <section className="key-legend">
                      {lesson.keys.map((k) => (
                        <div key={k.key}>
                          <kbd>{k.key}</kbd>
                          <span>{k.label}</span>
                        </div>
                      ))}
                    </section>
                  )}
                </aside>
              </div>
              <div className="lesson-footer">
                <button
                  disabled={index === 0}
                  onClick={() => selectLesson(index - 1)}
                >
                  <ArrowLeft size={15} />
                  前のレッスン
                </button>
                <span>
                  <span />
                  進捗はこのブラウザに自動保存
                </span>
                <button
                  disabled={index === lessons.length - 1}
                  onClick={() => selectLesson(index + 1)}
                >
                  次のレッスン
                  <ArrowRight size={15} />
                </button>
              </div>
            </>
          ) : page === "reference" ? (
            <section className="secondary-page">
              <div className="eyebrow">KEEP IT CLOSE</div>
              <h1>指が迷ったら、ここへ。</h1>
              <p>よく使うキーをひと目で。思い出せなくても、大丈夫。</p>
              <div className="reference-controls">
                <label>
                  <Keyboard size={17} />
                  <input
                    ref={searchInput}
                    placeholder="操作やキーを検索…"
                    aria-label="チートシートを検索"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                  {query && (
                    <button
                      type="button"
                      className="search-clear"
                      aria-label="検索をクリア"
                      onClick={() => {
                        setQuery("");
                        searchInput.current?.focus();
                      }}
                    >
                      <X size={14} />
                    </button>
                  )}
                </label>
                <select
                  aria-label="実機の OS"
                  value={os}
                  onChange={(e) => changeOs(e.target.value as OsPreference)}
                >
                  <option value="mac">macOS</option>
                  <option value="linux">Linux</option>
                </select>
              </div>
              {matchedNvimLessons.length === 0 &&
              matchedGhosttyRefs.length === 0 ? (
                <div className="reference-empty" role="status">
                  <p>
                    「{trimmedQuery}」に一致する操作は見つかりませんでした。
                  </p>
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => {
                      setQuery("");
                      searchInput.current?.focus();
                    }}
                  >
                    検索をクリア
                  </button>
                </div>
              ) : (
                <>
                  {matchedNvimLessons.length > 0 && (
                    <>
                      <h2>
                        <Command size={22} />
                        Neovim
                      </h2>
                      <div className="reference-grid">
                        {matchedNvimLessons.map((l) => (
                          <section className="reference-card" key={l.id}>
                            <h3>
                              {l.subtitle}
                              <button
                                onClick={() => selectLesson(lessons.indexOf(l))}
                                aria-label={`${l.subtitle}を練習`}
                              >
                                <ArrowRight size={16} />
                              </button>
                            </h3>
                            {l.keys.map((k) => (
                              <div key={k.key}>
                                <span>{k.label}</span>
                                <kbd>{k.key}</kbd>
                              </div>
                            ))}
                          </section>
                        ))}
                      </div>
                    </>
                  )}
                  {matchedGhosttyRefs.length > 0 && (
                    <>
                      <h2>
                        <Ghost small />
                        Ghostty
                      </h2>
                      <p className="reference-note">
                        実機の標準キーと、この道場の練習キーは異なります。実際の設定は{" "}
                        <code>ghostty +list-keybinds</code> で確認できます。
                      </p>
                      <div className="table-wrap">
                        <table>
                          <thead>
                            <tr>
                              <th>操作</th>
                              <th>実機（{os === "mac" ? "macOS" : "Linux"}）</th>
                              <th>練習キー</th>
                            </tr>
                          </thead>
                          <tbody>
                            {matchedGhosttyRefs.map((r) => (
                              <tr key={r.key}>
                                <td>
                                  {r.label}
                                  <code>{r.action}</code>
                                </td>
                                <td>
                                  <GhosttyRealKey binding={r} os={os} />
                                </td>
                                <td>
                                  <kbd>{r.key}</kbd>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </>
              )}
              <p className="source-links">
                公式ドキュメント：
                <a
                  href="https://neovim.io/doc/user/quickref.html"
                  target="_blank"
                  rel="noreferrer"
                >
                  Neovim <ExternalLink size={12} />
                </a>
                <a
                  href="https://ghostty.org/docs/config/keybind/reference"
                  target="_blank"
                  rel="noreferrer"
                >
                  Ghostty <ExternalLink size={12} />
                </a>
              </p>
            </section>
          ) : (
            <section className="secondary-page">
              <div className="eyebrow">SMALL STEPS, REAL PROGRESS</div>
              <h1>積み重ねた、小さな一歩。</h1>
              <p>誰かと比べなくていい。昨日の自分より、ひとつできれば。</p>
              {resetNotice && (
                <div className="reset-notice" role="status">
                  学習記録をリセットしました。ここからまた始められます。
                </div>
              )}
              <div className="stats-grid">
                <section>
                  <Trophy size={24} />
                  <strong>
                    {progress.completed.length}
                    <small> / {lessons.length}</small>
                  </strong>
                  <span>完了したレッスン</span>
                </section>
                <section>
                  <Keyboard size={24} />
                  <strong>{progress.keys.toLocaleString()}</strong>
                  <span>練習したキー入力</span>
                </section>
                <section>
                  <Flame size={24} />
                  <strong>
                    {progress.days.length}
                    <small> 日</small>
                  </strong>
                  <span>練習した日数</span>
                </section>
              </div>
              <div className="journey-card">
                <h2>
                  あなたの学習マップ<span>{percent}%</span>
                </h2>
                <div className="progress-track">
                  <span style={{ width: `${percent}%` }} />
                </div>
                {lessons.map((l, i) => (
                  <button
                    className="journey-row"
                    key={l.id}
                    onClick={() => selectLesson(i)}
                  >
                    <span
                      className={`lesson-number ${progress.completed.includes(l.id) ? "is-done" : ""}`}
                    >
                      {progress.completed.includes(l.id) ? (
                        <Check size={14} />
                      ) : (
                        String(i + 1).padStart(2, "0")
                      )}
                    </span>
                    <span>
                      {l.subtitle}
                      <small>
                        {l.course === "nvim" ? "Neovim" : "Ghostty"}
                        {hasProgress &&
                          l.id === progress.current &&
                          !progress.completed.includes(l.id) && (
                            <span className="current-badge">前回の続き</span>
                          )}
                      </small>
                    </span>
                    <span>
                      {progress.completed.includes(l.id)
                        ? "完了・復習する"
                        : "練習する"}
                      <ArrowRight size={15} />
                    </span>
                  </button>
                ))}
              </div>
              <p className="local-note">
                学習データはこのブラウザだけに保存されます。別の端末とは同期されません。
              </p>
              {resetConfirm ? (
                <div className="reset-confirm">
                  <p>
                    すべての学習記録を削除しますか？この操作は取り消せません。
                  </p>
                  <button
                    className="danger-button"
                    onClick={resetAllProgress}
                  >
                    記録を削除する
                  </button>
                  <button
                    className="text-button"
                    onClick={() => setResetConfirm(false)}
                  >
                    キャンセル
                  </button>
                </div>
              ) : (
                <button
                  className="text-button reset-button"
                  disabled={!hasProgress}
                  onClick={() => setResetConfirm(true)}
                >
                  <RotateCcw size={14} />
                  学習記録をリセット
                </button>
              )}
            </section>
          )}
          <footer className="site-footer">
            <span>
              <Terminal size={13} />
              Vim & Ghostty Dojo
            </span>
            <span>すこしずつ、手になじむ。</span>
            <a
              href="https://github.com/HayatoW/vim-ghostty-dojo"
              target="_blank"
              rel="noreferrer"
            >
              Built by Devin
              <ExternalLink size={11} />
            </a>
          </footer>
        </main>
      </div>
      {mobileNav && (
        <button
          className="mobile-close icon-button"
          aria-label="メニューを閉じる"
          onClick={() => setMobileNav(false)}
        >
          <X size={20} />
        </button>
      )}
    </div>
  );
}
