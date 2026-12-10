import { defineStoryTests } from "../story-tests/define-story-tests";
import { browserEnvironment } from "./contrast";

const appearance = { theme: "light", density: "compact" } as const;
defineStoryTests(appearance, browserEnvironment(appearance));
