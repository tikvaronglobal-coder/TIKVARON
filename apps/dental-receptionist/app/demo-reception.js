const EMERGENCY_PATTERNS = [
  /difficulty breathing|trouble breathing|cannot breathe|can't breathe/i,
  /difficulty swallowing|trouble swallowing/i,
  /uncontrolled bleeding|heavy bleeding|bleeding profusely/i,
  /throat swelling|facial swelling|face is swollen|swollen face|major facial trauma/i,
  /uvimbe wa (uso|koo)|kupumua kwa shida|kupata shida ya kupumua|damu nyingi/i,
];

const CLINICAL_PATTERNS = [
  /toothache|tooth pain|gum pain|swelling|infection|pain|symptom/i,
  /medicine|medication|drug|antibiotic|dosage|treatment|diagnos/i,
  /maumivu|dawa|uvimbe|maambukizi|dalili|matibabu/i,
];

const APPOINTMENT_PATTERNS = [
  /book|booking|appointment|schedule|reschedule|cancel|available slot/i,
  /miadi|kuweka nafasi|nafasi ya miadi|kubadilisha miadi|kufuta miadi/i,
];

const CLINIC_FACT_PATTERNS = [
  /opening hours|what time does the clinic open|what are the clinic hours|when does the clinic open|open\s+(today|tomorrow|now)|close\s+(today|tomorrow)|working hours|address|location|fees?|price|cost|how much|insurance|services offered|what services do you offer/i,
  /saa za kazi|mnafunguwa|mnafungua|ada|gharama|bei|anwani|mahali|bima|huduma gani/i,
];

function latestUserMessage(messages) {
  if (!Array.isArray(messages)) return "";
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message?.role === "user" && typeof message.content === "string") {
      return message.content.trim();
    }
  }
  return "";
}

function wantsKiswahili(text) {
  return /\b(kiswahili|swahili|kwa kiswahili|tafadhali|naweza|miadi|daktari|kliniki|saa za kazi|gharama|maumivu|dawa)\b/i.test(text);
}

export function getDemoReply(messages) {
  const text = latestUserMessage(messages);
  const kiswahili = wantsKiswahili(text);

  if (EMERGENCY_PATTERNS.some((pattern) => pattern.test(text))) {
    return kiswahili
      ? "Ninasikitika kusikia hilo. Ikiwa una shida ya kupumua au kumeza, uvimbe wa uso au koo, au damu isiyokoma, tafuta huduma ya dharura ya matibabu sasa au wasiliana na huduma za dharura za eneo lako. Usisubiri jibu la gumzo hili."
      : "I’m sorry you’re experiencing this. Difficulty breathing or swallowing, swelling of the face or throat, or uncontrolled bleeding needs urgent in-person medical care. Seek emergency care now or contact local emergency services. Do not wait for a chat response.";
  }

  if (CLINICAL_PATTERNS.some((pattern) => pattern.test(text))) {
    return kiswahili
      ? "Siwezi kutambua ugonjwa, kutafsiri dalili, au kupendekeza dawa. Tafadhali wasiliana na daktari wa meno aliyehitimu kwa ushauri. Ikiwa hali ni kali au inazidi kuwa mbaya, tafuta huduma ya haraka."
      : "I can’t diagnose symptoms, interpret a dental condition, or recommend medication. Please contact a qualified dental professional for clinical advice. Seek prompt care if symptoms are severe or worsening.";
  }

  if (APPOINTMENT_PATTERNS.some((pattern) => pattern.test(text))) {
    return kiswahili
      ? "Naweza kukuonyesha jinsi ombi la miadi linavyoandaliwa, lakini hili ni onyesho tu: hakuna kliniki, kalenda, au mhudumu aliyeunganishwa. Ombi halitumwi kwa kliniki na miadi haijahifadhiwa au kuthibitishwa."
      : "I can demonstrate how an appointment request is prepared, but this is a simulation: no clinic, calendar, or staff member is connected. Your request is not sent to a clinic, and no appointment is booked or confirmed.";
  }

  if (CLINIC_FACT_PATTERNS.some((pattern) => pattern.test(text))) {
    return kiswahili
      ? "Sina taarifa zilizothibitishwa kuhusu saa za kazi, anwani, huduma, ada, au bima ya kliniki. Maelezo hayo lazima yatolewe na kuthibitishwa na kliniki husika; sitabuni taarifa hizo."
      : "I don’t have verified clinic information for opening hours, location, services, fees, or insurance. Those details must be supplied and confirmed by the clinic. I won’t guess or invent them.";
  }

  return kiswahili
    ? "Karibu. Hili ni onyesho la TIKVARON Dental AI kwa kutumia majibu ya mfano pekee; hakuna huduma ya kliniki iliyo hai au mhudumu aliyeunganishwa. Naweza kukuonyesha mtiririko wa mazungumzo, maombi ya miadi, na namna maswali ya kitabibu yanavyoelekezwa kwa mtaalamu."
    : "Welcome. This is the TIKVARON Dental AI simulation using sample responses only; no live clinic service or staff member is connected. I can demonstrate the reception conversation, appointment-request flow, and safe routing of clinical questions to a professional.";
}
