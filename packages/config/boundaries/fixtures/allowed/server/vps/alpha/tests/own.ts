// Tests of a server module may use contracts and test-kit.
import { value as contracts } from "../../../../packages/contracts";
import { value as testKit } from "../../../../packages/test-kit";
import { own } from "../internal/own";

export const used = [contracts, testKit, own];
