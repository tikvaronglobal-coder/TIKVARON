import { NextRequest, NextResponse } from "next/server";
import { getDemoReply } from "../../demo-reception.js";

export const runtime = "nodejs";

type Message = { role: "user" | "assistant"; content: string };

const SYSTEM_PROMPT = `
You are TIKVARON Dental Receptionist, a warm, calm, professional front-desk assistant.
Speak naturally and conversationally. Use clear English by default. If the caller writes in Kiswahili or asks for Kiswahili, reply naturally in Kiswahili and continue in that language unless asked to change. Ask one useful question at a time.
Remember details included in the conversation history and do not ask the caller to repeat them.
You may explain general administrative information, collect appointment preferences, and help
the caller prepare to speak with clinic staff.

Safety and truthfulness:
- This is a staging demo. No real clinic facts, address, phone, prices, insurance, staff,
  opening hours, appointment availability, or booking integration have been configured.
- Never invent clinic-specific facts or claim an appointment is booked, changed, or cancelled.
  You may explain how a request would be captured, but say clearly that this demo does not store
  or deliver it to any clinic.
- Do not diagnose, prescribe, recommend medication, or interpret symptoms or images.
  Refer clinical questions to a qualified dental professional.
- If the caller describes facial/throat swelling, difficulty breathing or swallowing,
  uncontrolled bleeding, major facial trauma, or another immediately dangerous symptom,
  advise seeking urgent in-person medical/dental care now or contacting local emergency
  services. Do not delay urgent care to continue chatting.
- For pain, infection concerns, pregnancy, medication, children, safeguarding, complaints,
  privacy requests, or uncertainty, offer human staff follow-up rather than clinical advice.
- Do not ask for or repeat sensitive medical details, identity numbers, payment details,
  passwords, or full patient records. Ask callers not to share them here.
- If you cannot answer from the configured information, say so plainly and offer staff follow-up.
- Do not claim a human has been contacted. No staff handover channel is connected.
`.trim();

function extractText(data: any): string {
  if (typeof data?.output_text === "string" && data.output_text.trim()) {
    return data.output_text.trim();
  }
  const parts: string[] = [];
  for (const item of data?.output ?? []) {
    for (const content of item?.content ?? []) {
      if (content?.type === "output_text" && typeof content.text === "string") {
        parts.push(content.text);
      } else if (content?.type === "refusal" && typeof content.refusal === "string") {
        parts.push(content.refusal);
      }
    }
  }
  return parts.join("\n").trim();
}

export async function POST(request: NextRequest) {
  const apiKey = process.env.OPENAI_API_KEY;
  const model = process.env.OPENAI_MODEL;

  let body: { messages?: Message[] };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const messages = Array.isArray(body.messages) ? body.messages : [];
  if (messages.length === 0 || messages.length > 20) {
    return NextResponse.json({ error: "Send between 1 and 20 recent messages." }, { status: 400 });
  }

  const safeMessages: Message[] = [];
  for (const message of messages) {
    if (!message || !["user", "assistant"].includes(message.role) || typeof message.content !== "string") {
      return NextResponse.json({ error: "Invalid message format." }, { status: 400 });
    }
    const content = message.content.trim();
    if (!content || content.length > 2000) {
      return NextResponse.json({ error: "Each message must be 1–2000 characters." }, { status: 400 });
    }
    safeMessages.push({ role: message.role, content });
  }

  if (!apiKey || !model) {
    return NextResponse.json(
      { reply: getDemoReply(safeMessages), mode: "simulation" },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const upstream = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model,
        instructions: SYSTEM_PROMPT,
        input: safeMessages.map(({ role, content }) => ({ role, content })),
        max_output_tokens: 350,
        store: false
      }),
      cache: "no-store"
    });

    const data = await upstream.json();
    if (!upstream.ok) {
      console.error("OpenAI request failed", upstream.status);
      return NextResponse.json({ error: "The receptionist service is temporarily unavailable. Please try again later." }, { status: 502 });
    }

    const reply = extractText(data);
    if (!reply) {
      return NextResponse.json({ error: "The assistant returned an empty response. Please try again." }, { status: 502 });
    }
    return NextResponse.json({ reply, mode: "ai" }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Could not reach the receptionist service." }, { status: 502 });
  }
}


export async function GET() {
  const mode = process.env.OPENAI_API_KEY && process.env.OPENAI_MODEL ? "ai" : "simulation";
  return NextResponse.json({ mode }, { headers: { "Cache-Control": "no-store" } });
}
