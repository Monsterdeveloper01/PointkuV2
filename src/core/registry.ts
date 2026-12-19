import type { ModuleSlug, PointkuModuleDefinition } from "@/core/types/module";
import { bracketModule } from "@/modules/bracket";
import { leaderboardModule } from "@/modules/leaderboard";
import { rubricModule } from "@/modules/rubric";

export const MODULE_REGISTRY: Record<ModuleSlug, PointkuModuleDefinition<unknown>> = {
  rubric: rubricModule,
  leaderboard: leaderboardModule,
  bracket: bracketModule,
};

export function getModuleDefinition(slug: ModuleSlug): PointkuModuleDefinition<unknown> {
  return MODULE_REGISTRY[slug];
}

export function listModuleDefinitions(): PointkuModuleDefinition<unknown>[] {
  return Object.values(MODULE_REGISTRY);
}
