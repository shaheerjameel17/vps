import { defineStoryTests } from "../story-tests/define-story-tests";
import { browserEnvironment } from "./contrast";

const appearance = { theme: "dark", density: "compact" } as const;
defineStoryTests(appearance, browserEnvironment(appearance));
