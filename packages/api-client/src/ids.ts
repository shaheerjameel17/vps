import { uuidv7 } from "uuidv7";

/** The id of a new record. Made here, so that repeating a create never adds a second one. */
export const newId = (): string => uuidv7();
