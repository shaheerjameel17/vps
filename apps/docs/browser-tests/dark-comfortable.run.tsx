import { defineStoryTests } from "../story-tests/define-story-tests";
import { browserEnvironment } from "./contrast";

const appearance = { theme: "dark", density: "comfortable" } as const;
defineStoryTests(appearance, browserEnvironment(appearance));
