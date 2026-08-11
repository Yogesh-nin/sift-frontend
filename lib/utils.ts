import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Merge Tailwind classes so a caller's override actually wins.
 *
 * Plain concatenation loses: `"px-4" + "px-6"` leaves both in the class list and
 * CSS source order decides, which is not what the caller meant. `twMerge` resolves
 * conflicts by keeping the last of each utility group.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
