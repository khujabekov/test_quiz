import { Circle, Diamond, Square, Triangle, type LucideIcon } from "lucide-react";

/** Full class strings so Tailwind can see them. Red, Blue, Yellow, Green. */
export const OPTION_STYLES: {
  label: string;
  icon: LucideIcon;
  bg: string;
  shadow: string;
  text: string;
}[] = [
  { label: "A", icon: Triangle, bg: "bg-answer-red", shadow: "shadow-[0_5px_0_0_#a80f2b]", text: "text-answer-red" },
  { label: "B", icon: Diamond, bg: "bg-answer-blue", shadow: "shadow-[0_5px_0_0_#0d4c96]", text: "text-answer-blue" },
  { label: "C", icon: Circle, bg: "bg-answer-yellow", shadow: "shadow-[0_5px_0_0_#a07400]", text: "text-answer-yellow" },
  { label: "D", icon: Square, bg: "bg-answer-green", shadow: "shadow-[0_5px_0_0_#1b6008]", text: "text-answer-green" },
];
