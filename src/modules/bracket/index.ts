import type { PointkuModuleDefinition } from "@/core/types/module";
import type { BracketModuleConfig } from "./types";

export type {
  BracketMatchView,
  BracketModuleConfig,
  BracketParticipantLite,
  BracketSeedMode,
  GeneratedMatchNode,
  MatchStatus,
} from "./types";

export const DEFAULT_BRACKET_CONFIG: BracketModuleConfig = {
  defaultSeedMode: "SEEDED",
};

export const bracketModule: PointkuModuleDefinition<BracketModuleConfig> = {
  slug: "bracket",
  name: "Bagan & Bracket Turnamen",
  description:
    "Bagan sistem gugur otomatis (BYE pintar), input skor wasit, dan auto-maju pemenang.",
  defaultPrice: 10000,
  category: "scoring",
  defaultConfig: DEFAULT_BRACKET_CONFIG,
};
