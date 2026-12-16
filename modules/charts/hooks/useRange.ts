import { useState } from "react";
import type { RangeDays } from "../utils/series";

export const useRange = (initial: RangeDays = "1") => useState<RangeDays>(initial);
