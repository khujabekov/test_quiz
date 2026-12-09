import { Circle, Diamond, Square, Triangle, type LucideIcon } from "lucide-react";

/** Host-screen answer styles: Red, Blue, Amber, Emerald with Triangle, Diamond, Circle, Square. */
export const HOST_OPTIONS: { label: string; icon: LucideIcon; bg: string; bar: string; shadow: string }[] = [
  { label: "A", icon: Triangle, bg: "bg-red-500", bar: "bg-red-500", shadow: "shadow-[0_8px_0_0_#b91c1c]" },
  { label: "B", icon: Diamond, bg: "bg-blue-500", bar: "bg-blue-500", shadow: "shadow-[0_8px_0_0_#1d4ed8]" },
  { label: "C", icon: Circle, bg: "bg-amber-500", bar: "bg-amber-500", shadow: "shadow-[0_8px_0_0_#b45309]" },
  { label: "D", icon: Square, bg: "bg-emerald-500", bar: "bg-emerald-500", shadow: "shadow-[0_8px_0_0_#047857]" },
];
