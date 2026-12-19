export type ModuleSlug = "rubric" | "leaderboard" | "bracket";

export interface PointkuModuleDefinition<TConfig = Record<string, unknown>> {
  slug: ModuleSlug;
  name: string;
  description: string;
  defaultPrice: number;
  category: "scoring" | "display";
  defaultConfig: TConfig;
}
