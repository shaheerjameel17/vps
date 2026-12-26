// Components / Avatar (PLT-69; findings PLT-30). The usage page and the specimens the
// stories share.
import {
  Avatar,
  AvatarGroup,
  border,
  color,
  radius,
  space,
  type AvatarSize,
} from "@vps/ui";
import { avatarColor, avatarColorCount, avatarSizes } from "@vps/ui/internal";
import { stylesheetOf } from "./component-data";
import {
  SimpleTable,
  SpecimenRow,
  StateMatrix,
  SurfaceMatrix,
  UsagePage,
} from "./component-page";

/** One name for each of the ten colours, found by the hash, so the page shows all ten. */
export const colourPeople: readonly string[] = [
  "Luca Romano",
  "Grace Hopper",
  "Tomás Silva",
  "Lena Fischer",
  "Mei Tanaka",
  "Wei Ming",
  "William Morris",
  "Marie Curie",
  "Ada Lovelace",
  "Priya Raman",
];

/** The widest capitals in a pair, as the unclipped test needs them (PLT-30). */
export const wideName = "William Morris";

/** A valid image as data, so the page needs no network and the picture never changes. */
export const photo =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect width="8" height="8" fill="slategray"/><circle cx="4" cy="3" r="1.6" fill="white"/><path d="M1 8c0-2 1.4-3 3-3s3 1 3 3z" fill="white"/></svg>',
  );

/** Not an image, so the browser fires an error and the initials stay. */
export const brokenPhoto = "data:image/png;base64,AAAA";

export const people = [
  { name: "Ada Lovelace" },
  { name: "Grace Hopper" },
  { name: "Alan Turing" },
  { name: "Marie Curie" },
  { name: "Priya Raman" },
  { name: "Tomás Silva" },
] as const;

export function AvatarSizesRow({ name = wideName }: { name?: string }) {
  return (
    <>
      {avatarSizes.map((size) => (
        <Avatar key={size} name={name} size={size} />
      ))}
    </>
  );
}

export function AvatarColourGrid() {
  return (
    <SimpleTable
      label="Avatar colours"
      columns={["Colour", "Token", "Example"]}
      rows={colourPeople.map((name) => [
        String(avatarColor(name)),
        `avatar.${avatarColor(name)}`,
        <span
          key={name}
          style={{ display: "inline-flex", alignItems: "center", gap: space["8"] }}
        >
          <Avatar name={name} size="md" />
          {name}
        </span>,
      ])}
    />
  );
}

/** All ten colours in every size, in both themes side by side (§22.4). */
export function AvatarColourSizes() {
  return (
    <div style={{ display: "grid", gap: space["16"] }}>
      {(["light", "dark"] as const).map((theme) => (
        <div
          key={theme}
          role="group"
          aria-label={`${theme} theme`}
          data-theme={theme}
          style={{
            display: "grid",
            justifyItems: "start",
            gap: space["12"],
            padding: space["16"],
            background: color.bg.surface,
            border: `${border.width.default} solid ${color.border.default}`,
            borderRadius: radius.card,
          }}
        >
          {avatarSizes.map((size) => (
            <div key={size} style={{ display: "flex", gap: space["8"] }}>
              {colourPeople.map((name) => (
                <Avatar key={name} name={name} size={size} />
              ))}
              <AvatarGroup
                aria-label={`Overflow, ${size}, ${theme}`}
                people={people}
                max={1}
                size={size}
              />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

const sizeRows = avatarSizes as readonly string[];

export function AvatarSurfaceMatrix() {
  return (
    <SurfaceMatrix
      label="Avatar on each surface"
      rows={sizeRows}
      rowHeading="Size"
      render={(row) => <Avatar name={wideName} size={row as AvatarSize} />}
    />
  );
}

export function AvatarStateMatrix() {
  return (
    <StateMatrix
      label="Avatar states"
      rows={["initials", "image", "image failed", "decorative"]}
      rowHeading="Source"
      states={["default"]}
      render={(row) => (
        <Avatar
          name="Ada Lovelace"
          size="md"
          src={row === "image" ? photo : row === "image failed" ? brokenPhoto : undefined}
          decorative={row === "decorative"}
        />
      )}
    />
  );
}

export function AvatarPage() {
  return (
    <UsagePage
      title="Avatar"
      summary="A person as white initials centred on a solid circle, or a photo when there is one. The colour comes from the name, so a person looks the same everywhere. Avatars stack in a group with a +N for the rest."
      links="Linear ENG-006 §3.3, §5, §6, §8, §13.4, §14.1, §16 item 3, §22.4 · PLT-30 · ADR-013 · PLT-69 · PLT-156"
      purposeNote="Use an avatar for a person: an assignee, an author, a member. Show the name beside it where there is room; an avatar alone is named for assistive technology."
      purpose={
        <>
          <AvatarSizesRow />
          <AvatarGroup aria-label="Assignees" people={people} max={3} size="md" />
        </>
      }
      anatomy={[
        [
          "Circle",
          "A solid circle at the pill radius, with no border and no ring. The colours are the same in Light and Dark (§22.4). Four sizes: xs 16, sm 20 (size.avatar.row), md 24 and lg 32.",
        ],
        [
          "Initials",
          "The first letter of the first and the last word of the name, in capitals; one letter at xs. Centred on both axes, never clipped, in white (avatar.on).",
        ],
        [
          "Image",
          "An optional photo that covers the initials once it has loaded. If it fails to load, the initials stay.",
        ],
        [
          "Colour",
          "One of the ten avatar colours, avatar.1 to avatar.10, from a fixed hash of the name: the same name always has the same colour.",
        ],
        [
          "Avatar group",
          "A row of avatars side by side, 2 px apart (space.2), with no overlap, so every avatar's initials show in full. A group names itself.",
        ],
        [
          "Overflow",
          "A bg.pressed circle with +N in text.secondary, with no border, for the people the group does not show. Its name is the count, such as 2 more, and the hidden names are in its tooltip.",
        ],
      ]}
      variantsNote="Four sizes, initials and image, the ten colours, and a group with an overflow. Every example below uses a wide name, because two wide capitals are what clip."
      variants={
        <>
          {avatarSizes.map((size) => (
            <SpecimenRow key={size} label={`size ${size}`}>
              <Avatar name={wideName} size={size} />
              <Avatar name="Ada Lovelace" size={size} />
              <Avatar name="Ada Lovelace" size={size} src={photo} />
              <Avatar name="Madonna" size={size} />
            </SpecimenRow>
          ))}
          <SpecimenRow label="group of 3">
            <AvatarGroup aria-label="Reviewers" people={people.slice(0, 3)} size="md" />
          </SpecimenRow>
          <SpecimenRow label="group with +N">
            <AvatarGroup aria-label="Assignees" people={people} max={3} size="md" />
            <AvatarGroup
              aria-label="Assignees, small"
              people={people}
              max={2}
              size="sm"
            />
            <AvatarGroup
              aria-label="Assignees, extra small"
              people={people}
              max={4}
              size="xs"
            />
          </SpecimenRow>
          <AvatarColourGrid />
        </>
      }
      statesNote="An avatar is static and has no hover, press or focus state of its own. What changes is the source, which the first table shows, and the surface it sits on, which the second shows at every size."
      states={
        <>
          <AvatarStateMatrix />
          <AvatarSurfaceMatrix />
        </>
      }
      keyboard={[
        [
          "Tab",
          "Skips an avatar and a group. They are not controls; wrap one in a button or link when it should do something.",
        ],
      ]}
      accessibility={[
        "An avatar is an image with the person's name as its name, such as Ada Lovelace. The initials and the photo are hidden from assistive technology, so the name is read once.",
        "Set decorative when the name is written beside the avatar, so it is not read twice.",
        "A group is a group named by its label, such as Assignees. Each avatar in it is named, and the overflow is named by the hidden count, such as 2 more.",
        "The initials are white on a solid colour: 4.5:1 on all ten, and each circle is 3:1 on the sheet in both themes. The person is identified by the name, never by the colour.",
        "The colour is never the only signal: the initials and the name say who it is.",
        "The initials fit at every size, wide capitals such as WM included, and neither a container nor a neighbour in a group covers them.",
        "Initials are the one text smaller than 11 px; the full name is always the accessible name, never the initials.",
      ]}
      doItems={[
        "Pass the full name; the initials and the colour come from it.",
        "Show the name next to the avatar where there is room, and mark the avatar decorative.",
        "Use size sm (20) in rows and md or lg in headers and cards.",
        "Give a group a name that says whose people they are: Assignees, Reviewers.",
      ]}
      dontItems={[
        "Pick a colour by hand; it comes from the name.",
        "Pass initials instead of a name; the accessible name would be wrong.",
        "Put an avatar in a container that clips it, or squeeze it with a fixed width.",
        "Use the group's +N as a button; it is a count, not a control.",
      ]}
      stylesheets={[stylesheetOf("Avatar")]}
    />
  );
}

export { avatarColorCount };
