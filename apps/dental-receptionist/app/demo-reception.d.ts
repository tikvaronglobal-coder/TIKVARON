export type DemoReceptionMessage = {
  role: "user" | "assistant";
  content: string;
};

export function getDemoReply(messages: DemoReceptionMessage[]): string;
