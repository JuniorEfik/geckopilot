"use client";

import { FormEvent, useId, useState } from "react";
import { ArrowUp, Code2, FileText, LoaderCircle } from "lucide-react";
import { MarkdownContent } from "@/components/markdown-content";

interface Answer { answer: string; mode: "ai" | "deterministic"; sources: string[]; notice?: string }

export function AgentAsk({ walletAddress }: { walletAddress: string }) {
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [error, setError] = useState("");
  const inputId = useId();
  const prompts = ["Why is my treasury risk level high?", "Which asset contributes most to my portfolio risk?", "Compare the liquidity of my three largest holdings."];

  async function ask(event?: FormEvent, suggested?: string) {
    event?.preventDefault();
    const value = suggested ?? question;
    if (value.trim().length < 3) {
      setError("Enter a question with at least three characters.");
      return;
    }
    if (busy) return;
    setBusy(true);
    setError("");
    setQuestion(value);
    try {
      const response = await fetch("/api/agent", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ walletAddress, question: value }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message ?? "Assistant failed");
      setAnswer(data);
      setQuestion("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Assistant failed");
    } finally {
      setBusy(false);
    }
  }

  return <section className="panel"><div className="panel-header section-heading !mb-0"><div><h2 className="section-title">Ask the evidence desk</h2><p className="section-description">Answers use read-only treasury tools and retain their source references.</p></div><span className="status status-neutral">Read-only tools</span></div><div className="panel-body">
    {answer && <article className="answer-record"><div className="answer-record__origin">{answer.mode === "ai" ? <FileText size={15} /> : <Code2 size={15} />}<span>{answer.mode === "ai" ? "AI answer" : "Deterministic tool answer"}</span></div><MarkdownContent className="answer-record__text" content={answer.answer} />{answer.notice && <p className="notice notice--warning mt-4">{answer.notice}</p>}<details><summary>Evidence sources ({answer.sources.length})</summary><ul className="clean-list mt-2">{answer.sources.map((source) => <li key={source} className="address">{source}</li>)}</ul></details></article>}
    {error && <p className="field-error mb-4" role="alert">{error}</p>}
    <form onSubmit={(event) => void ask(event)} className="field" noValidate><label className="field-label" htmlFor={inputId}>Question for the evidence desk</label><textarea id={inputId} className="input textarea" value={question} onChange={(event) => { setQuestion(event.target.value); if (error) setError(""); }} onBlur={() => { if (question && question.trim().length < 3) setError("Enter a question with at least three characters."); }} placeholder="For example: Which asset contributes most to portfolio risk?" rows={3} aria-invalid={Boolean(error)} disabled={busy} /><button className="button button-primary w-fit" disabled={busy || question.trim().length < 3} aria-label="Ask treasury assistant">{busy ? <LoaderCircle size={16} className="animate-spin" /> : <ArrowUp size={16} />}{busy ? "Reviewing evidence…" : "Ask evidence desk"}</button></form>
    <div className="prompt-list" aria-label="Suggested questions">{prompts.map((prompt) => <button type="button" key={prompt} onClick={() => void ask(undefined, prompt)} disabled={busy}>{prompt}</button>)}</div>
  </div></section>;
}
