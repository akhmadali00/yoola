export const GOAL_CATEGORIES = ["Shaxsiy", "Oilaviy", "Kasbiy", "Moliyaviy"] as const;
export type GoalCategory = (typeof GOAL_CATEGORIES)[number];
