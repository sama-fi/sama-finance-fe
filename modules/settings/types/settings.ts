export type Slippage = "0.1" | "0.5" | "1.0" | "auto";
export type TrackMode = "button" | "full";

/** Everything the Settings drawer edits. Theme is kept by the theme provider. */
export type Settings = {
  slip: Slippage;
  track: TrackMode;
  jup: boolean;
  nSwap: boolean;
  nPartial: boolean;
  nRebal: boolean;
  nAgent: boolean;
  nPrice: boolean;
  hide: boolean;
};

export type ToggleKey = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings];
