# Design tokens

How-to only. The rules for names, values and use are in Linear ENG-006.

## Files

| File | Layer | Shape of one entry |
| -- | -- | -- |
| `primitives.json` | Primitives (colour) | `"name": "#RRGGBB"` or `"#RRGGBB@N"` (N percent opacity) |
| `semantic.json` | Semantic colour roles | `"name": { "light": …, "dark": … }` |
| `product.json` | Product (accent family) | `"name": …` |
| `scale.json` | Scale | `"name": { "type": …, "value": … }` |
| `density.json` | Density | `"name": { "compact": …, "comfortable": … }` (pixels) |
| `type.json` | Type styles | `family`, `size`, `lineHeight`, `weight`, `tabularFigures` |
| `composites.json` | Elevation and focus ring | built from references to the tokens above |

## Reading a token

- A name is slash-separated, as in ENG-006 §2: `color/bg/surface`.
- A reference is the name in braces with dots: `{neutral.100}` points at `neutral/100`.
- Scale `type` is one of `dimension` (px), `number` (unitless), `duration` (ms),
  `easing`, `fontFamily`.
- `defaultMode` in `density.json` names the density applied on `:root`.

## Adding a token

1. Check that ENG-006 defines it. If it does not, stop: the document changes first.
2. Add it to the file for its layer. A semantic entry needs both `light` and `dark`.
3. Run `mise exec -- pnpm --filter @vps/ui tokens:build`.
4. Run `mise exec -- pnpm check && mise exec -- pnpm test`, and commit the JSON with the generated files.

Never edit anything in `src/tokens/generated/`.

A test compares the output with the frozen export in `design-reference/figma/`. A token
that the export does not have, or a value that differs from it, must be added to the list
of intentional differences in `tests/fidelity.test.ts`.
