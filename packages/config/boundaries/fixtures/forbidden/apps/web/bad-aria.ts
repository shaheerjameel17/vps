// Fixture for dependency-cruiser rule `react-aria-ui-only` (PLT-89 A2).
// Deliberately imports React Aria / React Stately outside packages/ui.
import { Button } from "react-aria-components";
import { useFocusRing } from "react-aria";
import { mergeProps } from "@react-aria/utils";
import { useToggleState } from "react-stately";

export { Button, mergeProps, useFocusRing, useToggleState };
