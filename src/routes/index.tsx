import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  Mic,
  Send,
  Sun,
  Moon,
  Plus,
  Menu,
  X,
  ExternalLink,
  Cpu,
  Lock,
  Sparkles,
  Zap,
  Flame,
  Mail,
  Save,
  Copy,
  User,
  Square,
  Pencil,
  Check,
  Gamepad2,
} from "lucide-react";
import logoAsset from "@/assets/rpbot.jpeg.asset.json";
import { siteContent as T } from "../../config/site-content";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";
import { DinoGame } from "@/components/DinoGame";

export const Route = createFileRoute("/")({
  component: ChatPage,
});

type Msg = {
  role: "user" | "assistant" | "system";
  content: string;
  model?: string;
  streaming?: boolean;
  stopped?: boolean;
};

const FALLBACK_MODEL = "meta/llama-3.3-70b-instruct";
const WHATSAPP_URL = T.whatsappUrl;
const SUPPORT_EMAIL = T.supportEmail;
const FREE_COOLDOWN_S = 30;
const PRO_COOLDOWN_S = 10;

type Tier = "viral" | "fast" | null;
function tierFor(id: string): Tier {
  const s = id.toLowerCase();
  if (
    /(llama-3\.3|nemotron-70b|nemotron-ultra|deepseek|qwen.*(72b|2\.5)|llama.*405b|mixtral-8x22b|gpt-oss|mistral-large)/.test(
      s,
    )
  )
    return "viral";
  if (/(8b|7b|-mini|-small|flash|nano|-3b|-1b|phi-3)/.test(s)) return "fast";
  return null;
}
// Speed-ranked preference list (fastest first). Any model matched here jumps
// to the top in this exact order; unmatched models fall back to tier ordering.
const SPEED_ORDER: RegExp[] = [
  /gpt-oss-120b/i,
  /gpt-oss-20b/i,
  /llama-3\.3-70b/i,
  /llama-3\.1-8b/i,
  /llama-3\.1-70b/i,
  /nemotron-70b/i,
  /mixtral-8x7b/i,
  /mixtral-8x22b/i,
  /qwen.*(2\.5|72b)/i,
  /deepseek/i,
  /mistral-large/i,
  /phi-3/i,
];
function speedIndex(id: string): number {
  const i = SPEED_ORDER.findIndex((r) => r.test(id));
  return i === -1 ? 999 : i;
}
function tierRank(t: Tier): number {
  return t === "viral" ? 0 : t === "fast" ? 1 : 2;
}
function sortModels(list: string[]): string[] {
  return [...list].sort((a, b) => {
    const sa = speedIndex(a);
    const sb = speedIndex(b);
    if (sa !== sb) return sa - sb;
    const r = tierRank(tierFor(a)) - tierRank(tierFor(b));
    return r !== 0 ? r : a.localeCompare(b);
  });
}

function Logo({ className = "" }: { className?: string }) {
  return (
    <img
      src={logoAsset.url}
      alt="Rampremi"
      className={className}
      draggable={false}
    />
  );
}

function useTheme() {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  useEffect(() => {
    const saved =
      (localStorage.getItem("theme") as "light" | "dark" | null) ??
      (window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    setTheme(saved);
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    localStorage.setItem("theme", theme);
  }, [theme]);
  return { theme, toggle: () => setTheme((t) => (t === "dark" ? "light" : "dark")) };
}

function prettyModel(id: string): string {
  const tail = id.includes("/") ? id.split("/").slice(1).join("/") : id;
  return tail
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

// Normalize `<br>` and similar so rehype-raw renders line breaks
// consistently, including inside GFM table cells.
function normalizeBreaks(src: string): string {
  return src.replace(/<\s*br\s*\/?\s*>/gi, "<br />");
}

// Strip common markdown syntax so a copy button yields plain, readable text.
function stripMarkdown(md: string): string {
  let s = md;
  s = s.replace(/```[a-zA-Z0-9_-]*\n?([\s\S]*?)```/g, (_m, c) => c);
  s = s.replace(/`([^`]+)`/g, "$1");
  s = s.replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1");
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1");
  s = s.replace(/^\s{0,3}#{1,6}\s+/gm, "");
  s = s.replace(/^\s{0,3}>\s?/gm, "");
  s = s.replace(/^\s*[-*+]\s+/gm, "");
  s = s.replace(/^\s*\d+\.\s+/gm, "");
  s = s.replace(/\*\*(.+?)\*\*/g, "$1");
  s = s.replace(/__(.+?)__/g, "$1");
  s = s.replace(/\*(.+?)\*/g, "$1");
  s = s.replace(/(^|\W)_([^_\n]+)_(?=\W|$)/g, "$1$2");
  s = s.replace(/~~(.+?)~~/g, "$1");
  s = s.replace(/<br\s*\/?\s*>/gi, "\n");
  s = s.replace(/<\/?[a-zA-Z][^>]*>/g, "");
  s = s.replace(/\|/g, " ");
  s = s.replace(/^\s*[-:]{2,}\s*$/gm, "");
  s = s.replace(/\n{3,}/g, "\n\n");
  return s.trim();
}

function ChatPage() {
  const { theme, toggle } = useTheme();
  const [models, setModels] = useState<string[]>([]);
  const [model, setModel] = useState<string>("");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isPro, setIsPro] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [proPassword, setProPassword] = useState<string | null>(null);
  const [showUnlock, setShowUnlock] = useState(false);
  const [unlockPw, setUnlockPw] = useState("");
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [unlockBusy, setUnlockBusy] = useState(false);
  const [cooldownEnd, setCooldownEnd] = useState(0);
  const [nowTs, setNowTs] = useState(() => Date.now());
  const [showLeave, setShowLeave] = useState(false);
  const [summaryBusy, setSummaryBusy] = useState(false);
  const [summaryOk, setSummaryOk] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const recognitionRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const [transcribing, setTranscribing] = useState(false);
  // Voice recording UX
  const [recordingLevels, setRecordingLevels] = useState<number[]>(() =>
    Array(28).fill(0),
  );
  const [recordSecs, setRecordSecs] = useState(0);
  const cancelRecordingRef = useRef(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const recStartRef = useRef(0);
  const recTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const speechRecogRef = useRef<any>(null);
  const speechFinalRef = useRef<string>("");

  // Streaming/slow-model state
  const abortRef = useRef<AbortController | null>(null);
  const [showSlow, setShowSlow] = useState(false);
  const [slowSwitching, setSlowSwitching] = useState(false);
  const slowTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const userStoppedRef = useRef(false);

  // Dino wait-game state
  const [dinoOffered, setDinoOffered] = useState(false);
  const [dinoOpen, setDinoOpen] = useState(false);
  const dinoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Edit-message state
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  // Restore pro session + show gate on first visit of the session.
  useEffect(() => {
    try {
      const savedPw = sessionStorage.getItem("rampremi:proPassword");
      const savedPro = sessionStorage.getItem("rampremi:isPro") === "1";
      const savedAdmin = sessionStorage.getItem("rampremi:isAdmin") === "1";
      const gateSeen = sessionStorage.getItem("rampremi:gateSeen") === "1";
      if ((savedPro || savedAdmin) && savedPw) {
        setIsPro(true);
        setProPassword(savedPw);
        if (savedAdmin) setIsAdmin(true);
      }
      if (!gateSeen) setShowUnlock(true);
    } catch {
      setShowUnlock(true);
    }
  }, []);

  // Ticking clock for the cooldown countdown.
  useEffect(() => {
    if (cooldownEnd <= Date.now()) return;
    const id = setInterval(() => setNowTs(Date.now()), 500);
    return () => clearInterval(id);
  }, [cooldownEnd]);

  const cooldownRemaining = Math.max(0, Math.ceil((cooldownEnd - nowTs) / 1000));
  const currentCooldownS = isAdmin ? 0 : isPro ? PRO_COOLDOWN_S : FREE_COOLDOWN_S;

  useEffect(() => {
    fetch("/api/models")
      .then((r) => r.json())
      .then((d: { models?: string[] }) => {
        const list = sortModels(d.models ?? []);
        setModels(list);
        const savedModel =
          typeof sessionStorage !== "undefined"
            ? sessionStorage.getItem("rampremi:model")
            : null;
        const pick =
          savedModel && list.includes(savedModel) ? savedModel : list[0] ?? FALLBACK_MODEL;
        setModel(pick);
      })
      .catch(() => {
        setModels([FALLBACK_MODEL]);
        setModel(FALLBACK_MODEL);
      });
  }, []);

  // Persist selected model across refreshes (session-scoped).
  useEffect(() => {
    if (!model) return;
    try {
      sessionStorage.setItem("rampremi:model", model);
    } catch {}
  }, [model]);

  // Warn on tab close / navigation when a conversation exists.
  useEffect(() => {
    if (messages.length === 0) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [messages.length]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    // Only follow the bottom if the user is already near the bottom, so we
    // don't yank them back while they're scrolling to read earlier content.
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 160;
    if (nearBottom) el.scrollTop = el.scrollHeight;
  }, [messages, loading]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 200) + "px";
  }, [input]);

  // Assume supported until hydration confirms otherwise — avoids SSR/client
  // mismatch on the mic button's disabled/title attrs.
  const [micSupported, setMicSupported] = useState(true);
  const [speechRecogSupported, setSpeechRecogSupported] = useState(false);
  useEffect(() => {
    const ok =
      typeof window !== "undefined" &&
      typeof (window as any).MediaRecorder !== "undefined" &&
      !!navigator.mediaDevices?.getUserMedia;
    setMicSupported(ok);
    const SR =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    setSpeechRecogSupported(!!SR);
  }, []);

  const appendTranscript = (text: string) => {
    const t = text.trim();
    if (!t) return;
    setInput((prev) => (prev ? `${prev} ${t}` : t));
  };

  const stopStream = () => {
    mediaStreamRef.current?.getTracks().forEach((tr) => tr.stop());
    mediaStreamRef.current = null;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    try {
      audioCtxRef.current?.close();
    } catch {}
    audioCtxRef.current = null;
    analyserRef.current = null;
    if (recTimerRef.current) clearInterval(recTimerRef.current);
    recTimerRef.current = null;
  };

  const startWaveform = (stream: MediaStream) => {
    try {
      const AC =
        (window as any).AudioContext || (window as any).webkitAudioContext;
      if (!AC) return;
      const ctx: AudioContext = new AC();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.7;
      analyserRef.current = analyser;
      source.connect(analyser);
      const buf = new Uint8Array(analyser.frequencyBinCount);
      const BARS = 28;
      const tick = () => {
        if (!analyserRef.current) return;
        analyser.getByteFrequencyData(buf);
        const step = Math.floor(buf.length / BARS) || 1;
        const levels: number[] = [];
        for (let i = 0; i < BARS; i++) {
          let s = 0;
          for (let j = 0; j < step; j++) s += buf[i * step + j] ?? 0;
          const avg = s / step / 255;
          levels.push(Math.min(1, Math.pow(avg, 0.7) * 1.4));
        }
        setRecordingLevels(levels);
        rafRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch (err) {
      console.warn("[mic] waveform init failed", err);
    }
  };

  const startSpeechRecognition = () => {
    const SR: any =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return;
    try {
      const rec = new SR();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = navigator.language || "en-US";
      speechFinalRef.current = "";
      rec.onresult = (e: any) => {
        let finalText = "";
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const r = e.results[i];
          if (r.isFinal) finalText += r[0].transcript;
        }
        if (finalText) speechFinalRef.current += finalText;
      };
      rec.onerror = (ev: any) => {
        console.warn("[speech]", ev?.error);
      };
      speechRecogRef.current = rec;
      rec.start();
    } catch (err) {
      console.warn("[speech] init failed", err);
    }
  };

  const startMediaRecorder = async () => {
    // getUserMedia MUST be called synchronously inside the click handler on
    // some browsers to preserve the user-gesture context. We're already the
    // first await here (called directly from toggleMic).
    try {
      // Proactively surface a clearer "denied" message on Chromium.
      try {
        if (navigator.permissions && (navigator.permissions as any).query) {
          const st = await (navigator.permissions as any).query({ name: "microphone" });
          if (st.state === "denied") {
            setError("Microphone is blocked. Enable it for this site in your browser settings.");
            return;
          }
        }
      } catch {
        /* permissions API not available — proceed */
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      cancelRecordingRef.current = false;
      startWaveform(stream);
      startSpeechRecognition();
      recStartRef.current = Date.now();
      setRecordSecs(0);
      recTimerRef.current = setInterval(() => {
        setRecordSecs(Math.floor((Date.now() - recStartRef.current) / 1000));
      }, 250);
      const mimeCandidates = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/mp4",
        "audio/mpeg",
        "audio/ogg;codecs=opus",
        "",
      ];
      let chosen = "";
      for (const m of mimeCandidates) {
        if (m === "" || (window as any).MediaRecorder?.isTypeSupported?.(m)) {
          chosen = m;
          break;
        }
      }
      const rec = chosen
        ? new MediaRecorder(stream, { mimeType: chosen })
        : new MediaRecorder(stream);
      audioChunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) audioChunksRef.current.push(e.data);
      };
      rec.onstop = async () => {
        // Stop any parallel speech recognition
        try {
          speechRecogRef.current?.stop();
        } catch {}
        const speechText = speechFinalRef.current.trim();
        speechRecogRef.current = null;
        speechFinalRef.current = "";
        stopStream();
        setListening(false);
        setRecordSecs(0);
        setRecordingLevels(Array(28).fill(0));
        const chunks = audioChunksRef.current;
        audioChunksRef.current = [];
        if (cancelRecordingRef.current) {
          cancelRecordingRef.current = false;
          return;
        }
        // Prefer live Web Speech result — instant, works without a server key.
        if (speechText) {
          appendTranscript(speechText);
          return;
        }
        if (chunks.length === 0) return;
        const type = chunks[0].type || chosen || "audio/webm";
        const blob = new Blob(chunks, { type });
        if (blob.size < 800) {
          setError("That recording was too short. Please try again.");
          return;
        }
        setTranscribing(true);
        try {
          const fd = new FormData();
          const extGuess = type.includes("mp4")
            ? "mp4"
            : type.includes("mpeg") || type.includes("mp3")
              ? "mp3"
              : type.includes("ogg")
                ? "ogg"
                : type.includes("wav")
                  ? "wav"
                  : "webm";
          fd.append("file", blob, `recording.${extGuess}`);
          const res = await fetch("/api/transcribe", { method: "POST", body: fd });
          const data = (await res.json().catch(() => ({}))) as {
            text?: string;
            error?: string;
          };
          if (!res.ok) {
            setError(data.error || "Something went wrong. Please try again later.");
          } else {
            appendTranscript(data.text ?? "");
          }
        } catch (err) {
          console.error("[mic] transcribe failed", err);
          setError("Something went wrong. Please try again later.");
        } finally {
          setTranscribing(false);
        }
      };
      mediaRecorderRef.current = rec;
      rec.start();
      setListening(true);
    } catch (err: any) {
      console.error("[mic] getUserMedia failed", err);
      stopStream();
      setListening(false);
      const name = err?.name || "";
      if (name === "NotAllowedError" || name === "SecurityError") {
        setError("Microphone permission was denied. Allow it for this site and try again.");
      } else if (name === "NotFoundError" || name === "OverconstrainedError") {
        setError("No microphone was found on this device.");
      } else if (name === "NotReadableError") {
        setError("Your microphone is being used by another app. Close it and try again.");
      } else if (window.isSecureContext === false) {
        setError("Voice input needs a secure (https) connection.");
      } else {
        setError("Couldn't access the microphone. Please try again.");
      }
    }
  };

  const toggleMic = () => {
    if (transcribing) return;
    if (listening) {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      } else {
        setListening(false);
      }
      return;
    }
    if (
      typeof (window as any).MediaRecorder === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setError("Voice input isn't supported on this browser.");
      return;
    }
    setError(null);
    void startMediaRecorder();
  };

  const cancelRecording = () => {
    if (!listening) return;
    cancelRecordingRef.current = true;
    try {
      speechRecogRef.current?.abort?.();
    } catch {}
    speechRecogRef.current = null;
    speechFinalRef.current = "";
    try {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
    } catch {}
  };

  // Streams a completion for the given conversation and appends tokens into
  // the last assistant slot. Returns the finish_reason (or null on error).
  const streamOnce = useCallback(
    async (
      convo: Msg[],
      forModel: string,
      onFirstToken: () => void,
    ): Promise<{ finish: string | null; model: string; text: string }> => {
      const controller = new AbortController();
      abortRef.current = controller;
      let usedModel = forModel;
      let finish: string | null = null;
      let fullText = "";
      let firstSeen = false;
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: forModel,
          messages: convo
            .filter((m) => m.role !== "system")
            .map((m) => ({ role: m.role, content: m.content })),
          proPassword: proPassword ?? undefined,
          stream: true,
        }),
        signal: controller.signal,
      });
      const cdHeader = res.headers.get("X-Rampremi-Cooldown-Ms");
      const modelHeader = res.headers.get("X-Rampremi-Model");
      if (modelHeader) usedModel = modelHeader;
      if (!res.ok || !res.body) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || "chat-failed");
      }
      if (cdHeader) {
        const ms = Number(cdHeader);
        if (Number.isFinite(ms) && ms > 0) {
          setCooldownEnd(Date.now() + ms);
          setNowTs(Date.now());
        }
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        let idx: number;
        while ((idx = buf.indexOf("\n")) !== -1) {
          const raw = buf.slice(0, idx).trim();
          buf = buf.slice(idx + 1);
          if (!raw.startsWith("data:")) continue;
          const payload = raw.slice(5).trim();
          if (!payload || payload === "[DONE]") continue;
          try {
            const j = JSON.parse(payload) as {
              choices?: Array<{
                delta?: { content?: string };
                finish_reason?: string | null;
              }>;
            };
            const ch = j.choices?.[0];
            const delta = ch?.delta?.content;
            if (delta) {
              if (!firstSeen) {
                firstSeen = true;
                onFirstToken();
              }
              fullText += delta;
              setMessages((prev) => {
                const copy = prev.slice();
                for (let i = copy.length - 1; i >= 0; i--) {
                  if (copy[i].role === "assistant" && copy[i].streaming) {
                    copy[i] = {
                      ...copy[i],
                      content: copy[i].content + delta,
                      model: usedModel,
                    };
                    break;
                  }
                }
                return copy;
              });
            }
            if (ch?.finish_reason) finish = ch.finish_reason;
          } catch {
            /* ignore malformed line */
          }
        }
      }
      abortRef.current = null;
      return { finish, model: usedModel, text: fullText };
    },
    [proPassword],
  );

  const clearSlowTimer = () => {
    if (slowTimerRef.current) clearTimeout(slowTimerRef.current);
    slowTimerRef.current = null;
  };

  const clearDinoTimer = () => {
    if (dinoTimerRef.current) clearTimeout(dinoTimerRef.current);
    dinoTimerRef.current = null;
  };

  const startDinoWatch = () => {
    clearDinoTimer();
    dinoTimerRef.current = setTimeout(() => {
      setDinoOffered(true);
    }, 15000);
  };

  const runGeneration = async (baseConvo: Msg[], originalUserText: string) => {
    setError(null);
    const placeholder: Msg = {
      role: "assistant",
      content: "",
      model,
      streaming: true,
    };
    setMessages([...baseConvo, placeholder]);
    setLoading(true);
    userStoppedRef.current = false;

    clearSlowTimer();
    slowTimerRef.current = setTimeout(() => {
      if (models.length > 0 && models[0] !== model) setShowSlow(true);
    }, 15000);
    startDinoWatch();

    let usedModel = model;
    let assistantText = "";
    try {
      let convo = baseConvo;
      let result = await streamOnce(convo, model, () => clearSlowTimer());
      usedModel = result.model;
      assistantText = result.text;
      let attempts = 0;
      while (!userStoppedRef.current && result.finish === "length" && attempts < 3) {
        attempts += 1;
        convo = [
          ...baseConvo,
          { role: "assistant", content: assistantText },
          {
            role: "user",
            content:
              "Continue exactly where you left off. Do not repeat any words. Do not restart or re-introduce.",
          },
        ];
        result = await streamOnce(convo, usedModel, () => {});
        assistantText += result.text;
        usedModel = result.model;
      }
      setMessages((prev) => {
        const copy = prev.slice();
        for (let i = copy.length - 1; i >= 0; i--) {
          if (copy[i].role === "assistant" && copy[i].streaming) {
            copy[i] = { ...copy[i], streaming: false, model: usedModel };
            break;
          }
        }
        return copy;
      });
      if (cooldownEnd <= Date.now() && !isAdmin) {
        setCooldownEnd(Date.now() + currentCooldownS * 1000);
        setNowTs(Date.now());
      }
    } catch (err: any) {
      const aborted = err?.name === "AbortError" || userStoppedRef.current;
      if (aborted) {
        setMessages((prev) => {
          const copy = prev.slice();
          for (let i = copy.length - 1; i >= 0; i--) {
            if (copy[i].role === "assistant" && copy[i].streaming) {
              copy[i] = {
                ...copy[i],
                streaming: false,
                stopped: true,
                model: usedModel,
              };
              break;
            }
          }
          return copy;
        });
      } else {
        console.error("[chat] stream error:", err);
        setError(T.errorGeneric);
        // Roll back the placeholder + user message so retry is clean.
        setMessages(baseConvo.slice(0, -1));
        setInput(originalUserText);
      }
    } finally {
      clearSlowTimer();
      clearDinoTimer();
      setDinoOffered(false);
      setDinoOpen(false);
      setLoading(false);
      abortRef.current = null;
    }
  };

  const send = async (e: FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || loading || !model) return;
    if (cooldownEnd > Date.now()) return;
    const userMsg: Msg = { role: "user", content: text };
    setInput("");
    await runGeneration([...messages, userMsg], text);
  };

  const stopGeneration = () => {
    userStoppedRef.current = true;
    try {
      abortRef.current?.abort();
    } catch {}
  };

  const startEditUser = (i: number) => {
    if (loading) return;
    setEditingIdx(i);
    setEditDraft(messages[i]?.content ?? "");
  };

  const submitEditRegenerate = async () => {
    const text = editDraft.trim();
    if (!text || loading) return;
    setEditingIdx(null);
    const newUser: Msg = { role: "user", content: text };
    await runGeneration([...messages, newUser], text);
  };

  const copyClean = async (idx: number, content: string) => {
    try {
      await navigator.clipboard.writeText(stripMarkdown(content));
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx((v) => (v === idx ? null : v)), 1500);
    } catch {
      setError(T.errorGeneric);
    }
  };

  const switchToFastest = async () => {
    if (slowSwitching) return;
    const fastest = models[0];
    if (!fastest || fastest === model) {
      setShowSlow(false);
      return;
    }
    setSlowSwitching(true);
    // Abort in-flight stream, then retry the same last user turn on the fastest model.
    try {
      abortRef.current?.abort();
    } catch {}
    // Drop any streaming placeholder that's still empty.
    setMessages((prev) => {
      const copy = prev.slice();
      const last = copy[copy.length - 1];
      if (last && last.role === "assistant" && last.streaming && !last.content) {
        copy.pop();
      }
      return copy;
    });
    // Record the model switch as a system chip.
    setMessages((prev) => [
      ...prev,
      { role: "system", content: `__model_switch__:${fastest}` },
    ]);
    setModel(fastest);
    setShowSlow(false);
    setSlowSwitching(false);

    // Find the last user message and re-send it.
    const lastUser = [...messages].reverse().find((m) => m.role === "user");
    if (lastUser) {
      setInput(lastUser.content);
      // Give React a tick so `model` state settles, then submit.
      setTimeout(() => {
        const fakeEvent = { preventDefault: () => {} } as FormEvent;
        void send(fakeEvent);
      }, 40);
    }
  };

  const submitUnlock = async (e: FormEvent) => {
    e.preventDefault();
    if (unlockBusy) return;
    setUnlockBusy(true);
    setUnlockError(null);
    try {
      const res = await fetch("/api/pro-unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: unlockPw }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (res.ok && data.ok) {
        const tier = (data as { tier?: string }).tier;
        const admin = tier === "admin";
        setIsPro(true);
        setIsAdmin(admin);
        setProPassword(unlockPw);
        try {
          sessionStorage.setItem("rampremi:isPro", "1");
          if (admin) sessionStorage.setItem("rampremi:isAdmin", "1");
          sessionStorage.setItem("rampremi:proPassword", unlockPw);
          sessionStorage.setItem("rampremi:gateSeen", "1");
        } catch {}
        setShowUnlock(false);
        setUnlockPw("");
      } else {
        setUnlockError(data.error || "Incorrect password.");
      }
    } catch {
      setUnlockError("Couldn't verify password. Please try again.");
    } finally {
      setUnlockBusy(false);
    }
  };

  const skipUnlock = () => {
    try {
      sessionStorage.setItem("rampremi:gateSeen", "1");
    } catch {}
    setShowUnlock(false);
  };

  const supportMailto = () => {
    const subject = encodeURIComponent("Rampremi — Chat error report");
    const body = encodeURIComponent(
      `Hi Rampremi team,%0D%0A%0D%0AI ran into an error while chatting.%0D%0A%0D%0AModel: ${model}%0D%0AError: ${
        error ?? ""
      }%0D%0A%0D%0ADetails:%0D%0A`,
    );
    window.location.href = `mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`;
  };

  const newChat = () => {
    setMessages([]);
    setInput("");
    setError(null);
    setSidebarOpen(false);
  };

  const copySummary = async () => {
    if (summaryBusy || messages.length === 0) return;
    setSummaryBusy(true);
    setSummaryError(null);
    setSummaryOk(false);
    startDinoWatch();
    try {
      const summaryPrompt =
        "Summarize this conversation in <=180 words as compact plain text: goals, key facts, decisions, pending questions. No markdown. Output only the summary.";
      const fastest = models[0] || model;
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: fastest,
          messages: [
            ...messages.filter((m) => m.role !== "system"),
            { role: "user", content: summaryPrompt },
          ],
          proPassword: proPassword ?? undefined,
          stream: false,
        }),
      });
      const data = (await res.json()) as { content?: string; error?: string };
      if (!res.ok || !data.content) {
        console.error("[summary] error:", data.error);
        setSummaryError(T.errorGeneric);
        return;
      }
      await navigator.clipboard.writeText(stripMarkdown(data.content));
      setSummaryOk(true);
    } catch (err) {
      console.error("[summary] error:", err);
      setSummaryError(T.errorGeneric);
    } finally {
      clearDinoTimer();
      setDinoOffered(false);
      setDinoOpen(false);
      setSummaryBusy(false);
    }
  };

  return (
    <div className="relative flex h-[100dvh] w-full overflow-hidden bg-background text-foreground">
      {/* Ambient background glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 opacity-60"
        style={{
          background:
            "radial-gradient(60% 40% at 15% 10%, oklch(0.88 0.19 118 / 0.10), transparent 60%), radial-gradient(50% 40% at 90% 90%, oklch(0.7 0.15 200 / 0.08), transparent 60%)",
        }}
      />

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-border bg-[var(--sidebar)] text-[var(--sidebar-foreground)] transition-transform duration-200 md:static md:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between px-5 pt-5 pb-3">
          <div className="flex items-center gap-2">
            <div className="grid h-8 w-8 place-items-center overflow-hidden rounded-lg bg-black shadow-glow">
              <Logo className="h-8 w-8 object-cover" />
            </div>
            <div className="leading-tight">
              <div className="text-display text-sm font-semibold">Rampremi</div>
              <div className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground">
                by @nowAradhya
              </div>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-[var(--sidebar-accent)] md:hidden"
            aria-label="Close menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-4 pb-4">
          <button
            onClick={newChat}
            className="group flex w-full items-center justify-between rounded-xl border border-border bg-[var(--surface-elevated)] px-3.5 py-2.5 text-sm font-medium shadow-elegant transition hover:border-ring"
          >
            <span className="flex items-center gap-2">
              <Plus className="h-4 w-4" />
              New chat
            </span>
            <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
              N
            </kbd>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 scrollbar-thin">
          <div className="mb-2 px-1 text-[10px] font-medium uppercase tracking-[0.15em] text-muted-foreground">
            Model
          </div>
          <div className="rounded-xl border border-border bg-[var(--surface-elevated)] p-2">
            <div className="flex items-center gap-2 px-2 pb-2 text-xs text-muted-foreground">
              <Cpu className="h-3.5 w-3.5" />
              <span>{models.length} available</span>
            </div>
            <select
              value={model}
              onChange={(e) => {
                const nextModel = e.target.value;
                if (nextModel && nextModel !== model && messages.length > 0) {
                  setMessages((prev) => [
                    ...prev,
                    {
                      role: "system",
                      content: `__model_switch__:${nextModel}`,
                    },
                  ]);
                }
                setModel(nextModel);
              }}
              className="w-full cursor-pointer appearance-none rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/40"
            >
              {models.length === 0 && <option value="">Loading…</option>}
              {models.map((m) => (
              <option key={m} value={m}>
                {tierFor(m) === "viral" ? "🔥 " : tierFor(m) === "fast" ? "⚡ " : ""}
                {prettyModel(m)}
              </option>
              ))}
            </select>
            {model && (
              <div className="mt-2 px-2 text-[10px] text-muted-foreground/80 truncate" title={model}>
                {model}
              </div>
            )}
          </div>

          <div className="mt-4 rounded-xl border border-border bg-[var(--surface-elevated)] p-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-medium">
                <Sparkles className="h-3.5 w-3.5 text-accent" />
                <span>{isPro ? T.proLabel : T.freeLabel}</span>
              </div>
              <span className="rounded-md border border-border bg-background px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                {isPro ? `${PRO_COOLDOWN_S}s` : `${FREE_COOLDOWN_S}s`} cooldown
              </span>
            </div>
            {!isPro && (
              <button
                onClick={() => {
                  setShowUnlock(true);
                  setUnlockError(null);
                }}
                className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-2 py-1.5 text-[11px] font-medium hover:border-ring"
              >
                <Lock className="h-3 w-3" />
                Unlock Pro
              </button>
            )}
          </div>

          <div className="mt-6 rounded-xl border border-border bg-[var(--surface-sunken)] p-3 text-xs text-muted-foreground">
            <p className="text-foreground/90 font-medium mb-1">Privacy first</p>
            <p className="leading-relaxed">
              No login. No history. Every visit starts fresh.
            </p>
          </div>
        </div>

        <div className="border-t border-border p-4">
          <div className="flex items-center justify-between">
            <button
              onClick={toggle}
              className="flex items-center gap-2 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--sidebar-accent)]"
              aria-label="Toggle theme"
            >
              {theme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              {theme === "dark" ? "Light" : "Dark"}
            </button>
            <a
              href="https://nowaradhya.vercel.app/"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              Developer
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </aside>

      {/* Backdrop for mobile sidebar */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-black/40 backdrop-blur-sm md:hidden"
        />
      )}

      {/* Main */}
      <main className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="flex items-center justify-between border-b border-border/60 px-4 py-3 md:px-8">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-md p-1.5 text-muted-foreground hover:bg-muted md:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2">
              <span className="inline-flex h-1.5 w-1.5 rounded-full bg-accent shadow-[0_0_8px_currentColor]" />
              <span className="text-xs font-medium tracking-wide text-muted-foreground">
                Free for Everyone
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {messages.length > 0 && (
              <button
                onClick={() => {
                  setShowLeave(true);
                  setSummaryOk(false);
                  setSummaryError(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-[var(--surface-elevated)] px-2.5 py-1.5 text-xs font-medium hover:border-ring"
                title={T.saveChat}
                aria-label={T.saveChat}
              >
                <Save className="h-3 w-3" />
                <span className="hidden sm:inline">{T.saveChat}</span>
              </button>
            )}
            <a
              href="https://nowaradhya.vercel.app/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-[var(--surface-elevated)] px-2.5 py-1.5 text-xs font-medium hover:border-ring"
              aria-label={T.aboutDeveloper}
            >
              <span className="hidden sm:inline">{T.aboutDeveloper}</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </header>

        {/* Conversation */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto scrollbar-thin">
          <div className="mx-auto w-full max-w-3xl px-3 py-4 md:px-8 md:py-8">
            {messages.length === 0 ? (
              <div className="flex flex-col items-center pt-2 text-center md:pt-16">
                <div className="mb-3 grid h-14 w-14 place-items-center overflow-hidden rounded-2xl bg-black shadow-glow md:mb-5 md:h-16 md:w-16">
                  <Logo className="h-full w-full object-cover" />
                </div>
                <h1 className="text-display text-2xl font-semibold md:text-4xl">
                  {T.heroTitle}
                </h1>
                <p className="mt-2 max-w-md text-sm text-muted-foreground">
                  {T.heroSubtitle}
                </p>

                <div className="mt-5 grid w-full gap-2 sm:grid-cols-2 md:mt-8">
                  {T.suggestions.map((s) => (
                    <button
                      key={s}
                      onClick={() => setInput(s)}
                      className="group rounded-xl border border-border bg-[var(--surface-elevated)] p-3.5 text-left text-sm text-foreground/90 shadow-elegant transition hover:border-ring hover:text-foreground"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-6 pb-4">
                {messages.map((m, i) =>
                  m.role === "system" ? (
                    (() => {
                      const switched = m.content.startsWith("__model_switch__:")
                        ? m.content.slice("__model_switch__:".length)
                        : null;
                      return (
                        <div key={i} className="flex justify-center rp-model-chip">
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-[var(--surface-elevated)] px-3 py-1 text-[11px] text-muted-foreground shadow-elegant">
                            <Cpu className="h-3 w-3 text-accent" />
                            {switched ? (
                              <>
                                Switched to{" "}
                                <span className="font-medium text-foreground">
                                  {tierFor(switched) === "viral"
                                    ? "🔥 "
                                    : tierFor(switched) === "fast"
                                      ? "⚡ "
                                      : ""}
                                  {prettyModel(switched)}
                                </span>
                              </>
                            ) : (
                              m.content
                            )}
                          </span>
                        </div>
                      );
                    })()
                  ) : m.role === "user" ? (
                    <div key={i} className="group flex items-start justify-end gap-3">
                      <div className="flex max-w-[85%] flex-col items-end">
                        {editingIdx === i ? (
                          <div className="w-full rounded-2xl border border-ring bg-[var(--surface-elevated)] p-2 shadow-glow">
                            <textarea
                              value={editDraft}
                              onChange={(e) => setEditDraft(e.target.value)}
                              rows={3}
                              className="w-full resize-none bg-transparent px-2 py-1 text-sm focus:outline-none"
                              autoFocus
                            />
                            <div className="mt-1 flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingIdx(null)}
                                className="rounded-md border border-border bg-background px-2 py-1 text-xs hover:border-ring"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={submitEditRegenerate}
                                disabled={!editDraft.trim() || loading}
                                className="rounded-md bg-gradient-accent px-2 py-1 text-xs font-medium text-primary-foreground shadow-glow disabled:opacity-50"
                              >
                                Save &amp; regenerate
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="rounded-2xl rounded-tr-md bg-primary px-4 py-2.5 text-sm text-primary-foreground shadow-elegant">
                              {m.content}
                            </div>
                            {!loading && (
                              <button
                                type="button"
                                onClick={() => startEditUser(i)}
                                className="mt-1 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-muted-foreground/70 opacity-0 transition group-hover:opacity-100 focus:opacity-100 hover:text-foreground"
                                aria-label="Edit message"
                                title="Edit &amp; regenerate"
                              >
                                <Pencil className="h-3 w-3" /> Edit
                              </button>
                            )}
                          </>
                        )}
                      </div>
                      <div className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-border bg-[var(--surface-elevated)] text-muted-foreground">
                        <User className="h-4 w-4" />
                      </div>
                    </div>
                  ) : (
                    <div key={i} className="flex items-start gap-3">
                      <div className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center overflow-hidden rounded-lg bg-black">
                        <Logo className="h-7 w-7 object-cover" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="markdown text-[15px] leading-relaxed text-foreground">
                          {m.content ? (
                            <ReactMarkdown
                              remarkPlugins={[remarkGfm]}
                              rehypePlugins={[rehypeRaw]}
                            >
                              {normalizeBreaks(m.content)}
                            </ReactMarkdown>
                          ) : m.streaming ? (
                            <span
                              className="inline-flex items-center gap-1.5 py-1"
                              aria-label="Thinking"
                            >
                              <span className="rp-dot-bounce h-1.5 w-1.5 rounded-full bg-foreground/60" />
                              <span className="rp-dot-bounce d2 h-1.5 w-1.5 rounded-full bg-foreground/60" />
                              <span className="rp-dot-bounce d3 h-1.5 w-1.5 rounded-full bg-foreground/60" />
                            </span>
                          ) : null}
                          {m.streaming && m.content && (
                            <span className="ml-0.5 inline-block h-4 w-[2px] translate-y-0.5 animate-pulse bg-foreground/60 align-middle" />
                          )}
                        </div>
                        {!m.streaming && m.content && (
                          <div className="mt-1.5 flex flex-wrap items-center gap-2">
                            {m.model && (
                              <span
                                className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground/70"
                                title={m.model}
                              >
                                {tierFor(m.model) === "viral"
                                  ? "🔥 "
                                  : tierFor(m.model) === "fast"
                                    ? "⚡ "
                                    : ""}
                                {prettyModel(m.model)}
                              </span>
                            )}
                            {m.stopped && (
                              <span className="rounded-full border border-border px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-muted-foreground/70">
                                Stopped
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => copyClean(i, m.content)}
                              className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground hover:border-ring hover:text-foreground"
                              title="Copy clean text"
                              aria-label="Copy clean text"
                            >
                              {copiedIdx === i ? (
                                <>
                                  <Check className="h-3 w-3" /> Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" /> Copy clean text
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ),
                )}
              </div>
            )}
          </div>
        </div>

        {/* Composer */}
        <div className="border-t border-border/60 bg-background/80 backdrop-blur">
          <div className="mx-auto w-full max-w-3xl px-3 py-3 md:px-8 md:py-4">
            {error && (
              <div className="mb-3 flex flex-col gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive sm:flex-row sm:items-center sm:justify-between">
                <span className="flex-1">{error}</span>
                <button
                  type="button"
                  onClick={supportMailto}
                  className="inline-flex items-center justify-center gap-1.5 rounded-md border border-destructive/40 bg-background/40 px-2.5 py-1 text-xs font-medium text-destructive hover:bg-background/60"
                >
                  <Mail className="h-3 w-3" />
                  {T.contactSupport}
                </button>
              </div>
            )}
            {cooldownRemaining > 0 && (
              <div className="mb-2 flex justify-center">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-[var(--surface-elevated)] px-2.5 py-1 text-[11px] font-medium text-foreground/80">
                  <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
                  {T.cooldownPrefix} {cooldownRemaining}s
                </span>
              </div>
            )}
            {(loading || summaryBusy) && dinoOffered && !dinoOpen && (
              <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-border bg-[var(--surface-elevated)] px-3 py-2 shadow-elegant">
                <div className="flex min-w-0 items-center gap-2 text-xs">
                  <Gamepad2 className="h-3.5 w-3.5 shrink-0 text-accent" />
                  <span className="truncate text-muted-foreground">
                    Taking a moment — play Dino while you wait?
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setDinoOffered(false)}
                    className="rounded-md px-2 py-1 text-[11px] text-muted-foreground hover:text-foreground"
                  >
                    Dismiss
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDinoOffered(false);
                      setDinoOpen(true);
                    }}
                    className="rounded-md bg-gradient-accent px-2.5 py-1 text-[11px] font-medium text-primary-foreground shadow-glow hover:brightness-110"
                  >
                    Play
                  </button>
                </div>
              </div>
            )}
            {dinoOpen && (
              <div className="mb-2">
                <DinoGame onClose={() => setDinoOpen(false)} />
              </div>
            )}
            {listening ? (
              <div className="flex items-center gap-2 rounded-2xl border border-destructive/50 bg-[var(--surface-elevated)] p-2 pl-3 shadow-glow">
                <button
                  type="button"
                  onClick={cancelRecording}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-border bg-background text-muted-foreground transition hover:text-foreground"
                  aria-label={T.voiceCancel}
                  title={T.voiceCancel}
                >
                  <X className="h-4 w-4" />
                </button>
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div
                    className="flex h-9 flex-1 items-center gap-[3px]"
                    aria-hidden
                  >
                    {recordingLevels.map((v, idx) => (
                      <span
                        key={idx}
                        className="inline-block w-[3px] rounded-full bg-destructive/70 transition-[height] duration-75"
                        style={{
                          height: `${Math.max(6, Math.round(v * 32))}px`,
                          opacity: 0.5 + v * 0.5,
                        }}
                      />
                    ))}
                  </div>
                  <span className="shrink-0 tabular-nums text-xs font-medium text-muted-foreground">
                    {Math.floor(recordSecs / 60)}:{String(recordSecs % 60).padStart(2, "0")}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={toggleMic}
                  className="grid h-11 w-11 shrink-0 animate-pulse place-items-center rounded-full bg-destructive text-destructive-foreground shadow-glow"
                  aria-label={T.voiceStop}
                  title={T.voiceStop}
                >
                  <Square className="h-4 w-4 fill-current" />
                </button>
              </div>
            ) : (
              <form
                onSubmit={send}
                className="group relative flex items-end gap-2 rounded-2xl border border-border bg-[var(--surface-elevated)] p-2 shadow-elegant transition focus-within:border-ring focus-within:shadow-glow"
              >
                <textarea
                  ref={textareaRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      send(e as unknown as FormEvent);
                    }
                  }}
                  rows={1}
                  placeholder={transcribing ? "Transcribing…" : T.inputPlaceholder}
                  disabled={transcribing}
                  className="max-h-[200px] min-h-[40px] flex-1 resize-none bg-transparent px-3 py-2 text-[15px] placeholder:text-muted-foreground/70 focus:outline-none disabled:opacity-70"
                />
                <div className="flex items-center gap-1.5 pr-1 pb-1">
                  <button
                    type="button"
                    onClick={toggleMic}
                    disabled={!micSupported || transcribing}
                    className="grid h-9 w-9 place-items-center rounded-full border border-border bg-background text-foreground transition hover:border-ring disabled:opacity-40"
                    aria-label="Voice input"
                    title={
                      !micSupported
                        ? "Not supported in this browser"
                        : transcribing
                          ? "Transcribing…"
                          : "Voice input"
                    }
                  >
                    <Mic className="h-4 w-4" />
                  </button>
                  {loading ? (
                    <button
                      type="button"
                      onClick={stopGeneration}
                      className="grid h-9 w-9 place-items-center rounded-xl bg-destructive text-destructive-foreground shadow-glow transition hover:brightness-110"
                      aria-label="Stop generating"
                      title="Stop generating"
                    >
                      <Square className="h-4 w-4 fill-current" />
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={!input.trim() || !model || cooldownRemaining > 0}
                      className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-accent text-primary-foreground shadow-glow transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
                      aria-label="Send message"
                    >
                      <Send className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </form>
            )}
            <p className="mt-2 text-center text-[11px] text-muted-foreground">
              Made with ❤️ by{" "}
              <a
                href={T.footerAuthorUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-2 hover:text-foreground"
              >
                {T.footerAuthorLabel}
              </a>
            </p>
          </div>
        </div>
      </main>

      {showUnlock && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-border bg-[var(--surface-elevated)] p-6 shadow-glow">
            <div className="mb-4 flex items-center gap-3">
              <div className="grid h-11 w-11 place-items-center overflow-hidden rounded-xl bg-black">
                <Logo className="h-11 w-11 object-cover" />
              </div>
              <div>
                <h2 className="text-display text-lg font-semibold">Unlock Rampremi Pro</h2>
                <p className="text-xs text-muted-foreground">Enter today's Pro password</p>
              </div>
            </div>

            <div className="mb-4 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg border border-border bg-background p-2.5">
                <div className="mb-1 flex items-center gap-1.5 font-medium">
                  <Sparkles className="h-3 w-3" /> Free
                </div>
                <p className="text-muted-foreground">1 message every {FREE_COOLDOWN_S}s</p>
              </div>
              <div className="rounded-lg border border-accent/40 bg-accent/5 p-2.5">
                <div className="mb-1 flex items-center gap-1.5 font-medium text-accent">
                  <Flame className="h-3 w-3" /> Pro
                </div>
                <p className="text-muted-foreground">1 message every {PRO_COOLDOWN_S}s</p>
              </div>
            </div>

            <form onSubmit={submitUnlock} className="space-y-2">
              <input
                type="password"
                autoFocus
                value={unlockPw}
                onChange={(e) => setUnlockPw(e.target.value)}
                placeholder="Pro password"
                className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/40"
              />
              {unlockError && (
                <p className="text-xs text-destructive">{unlockError}</p>
              )}
              <button
                type="submit"
                disabled={unlockBusy || !unlockPw.trim()}
                className="w-full rounded-lg bg-gradient-accent px-3 py-2.5 text-sm font-medium text-primary-foreground shadow-glow transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
              >
                {unlockBusy ? "Verifying…" : "Unlock Pro"}
              </button>
            </form>

            <div className="my-4 flex items-center gap-2 text-[10px] uppercase tracking-widest text-muted-foreground">
              <div className="h-px flex-1 bg-border" />
              or
              <div className="h-px flex-1 bg-border" />
            </div>

            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-border bg-background px-3 py-2.5 text-sm font-medium hover:border-ring"
            >
              <Zap className="h-4 w-4 text-accent" />
              Upgrade for Free
              <ExternalLink className="h-3 w-3 text-muted-foreground" />
            </a>
            <p className="mt-2 text-center text-[11px] text-muted-foreground">
              Join our WhatsApp channel to get today's Pro password.
            </p>

            <button
              onClick={skipUnlock}
              className="mt-4 block w-full text-center text-xs text-muted-foreground hover:text-foreground"
            >
              Continue with Free ({FREE_COOLDOWN_S}s cooldown)
            </button>
          </div>
        </div>
      )}

      {showLeave && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-border bg-[var(--surface-elevated)] p-6 shadow-glow">
            <div className="mb-3 flex items-center gap-3">
              <div className="grid h-11 w-11 place-items-center overflow-hidden rounded-xl bg-black">
                <Logo className="h-11 w-11 object-cover" />
              </div>
              <div>
                <h2 className="text-display text-lg font-semibold">{T.leaveTitle}</h2>
                <p className="text-xs text-muted-foreground">
                  Save a summary before you go
                </p>
              </div>
            </div>
            <p className="mb-4 text-sm text-muted-foreground">{T.leaveBody}</p>
            <button
              onClick={copySummary}
              disabled={summaryBusy || messages.length === 0}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-accent px-3 py-2.5 text-sm font-medium text-primary-foreground shadow-glow transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
            >
              <Copy className="h-4 w-4" />
              {summaryBusy
                ? "Summarizing…"
                : summaryOk
                  ? "Copied! Paste it into a future chat to continue"
                  : T.leaveCopy}
            </button>
            {summaryError && (
              <p className="mt-2 text-xs text-destructive">{summaryError}</p>
            )}
            {summaryOk && (
              <p className="mt-2 text-center text-[11px] text-muted-foreground">
                Save this anywhere (Notes, Docs). Paste it at the start of a new chat to resume.
              </p>
            )}
            <div className="mt-4 flex gap-2">
              <button
                onClick={() => setShowLeave(false)}
                className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium hover:border-ring"
              >
                {T.leaveStay}
              </button>
            </div>
            <p className="mt-3 text-center text-[10px] text-muted-foreground">
              Rampremi never stores chats. Your summary is generated by the selected model on demand.
            </p>
          </div>
        </div>
      )}

      {showSlow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl border border-border bg-[var(--surface-elevated)] p-5 shadow-glow">
            <div className="mb-2 flex items-center gap-2">
              <Zap className="h-4 w-4 text-accent" />
              <h2 className="text-display text-base font-semibold">{T.slowModelTitle}</h2>
            </div>
            <p className="mb-4 text-sm text-muted-foreground">{T.slowModelBody}</p>
            <div className="flex gap-2">
              <button
                onClick={() => setShowSlow(false)}
                className="flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium hover:border-ring"
              >
                {T.slowModelCancel}
              </button>
              <button
                onClick={switchToFastest}
                disabled={slowSwitching}
                className="flex-1 rounded-lg bg-gradient-accent px-3 py-2 text-sm font-medium text-primary-foreground shadow-glow hover:brightness-110 disabled:opacity-60"
              >
                {T.slowModelConfirm}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
