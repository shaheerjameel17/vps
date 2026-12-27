import { me } from "@vps/api-client";
import {
  messageOf,
  useActiveMembership,
  useApi,
  useApiQuery,
} from "@vps/api-client/react";
import { useRouter } from "@tanstack/react-router";
import {
  Avatar,
  Button,
  InlineAlert,
  Lock,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
  SubmenuItem,
  UserCheck,
} from "@vps/ui";
import { useState } from "react";
import { signOut } from "../signOut";
import { readTheme, saveTheme, themes, type Theme } from "../theme";

const themeLabels: Record<Theme, string> = {
  system: "Same as this computer",
  light: "Light",
  dark: "Dark",
};

/** The signed-in person, at the foot of the sidebar (PRD-008 §3). */
export function AccountMenu() {
  const router = useRouter();
  const { client } = useApi();
  const { user } = useApiQuery(me, {});
  const { personPublicId } = useActiveMembership();
  const [theme, setTheme] = useState(readTheme);
  const [error, setError] = useState<string | null>(null);

  async function choose(key: string): Promise<void> {
    setError(null);
    try {
      if (key === "profile") {
        await router.navigate({
          to: "/m/$publicId",
          params: { publicId: personPublicId },
        });
      } else if (key === "account") await router.navigate({ to: "/account" });
      else if (key === "sign-out") await signOut(client);
    } catch (caught) {
      setError(messageOf(caught));
    }
  }

  return (
    <div className="account-menu">
      <MenuTrigger
        aria-label="Your account"
        placement="top start"
        onAction={(key) => void choose(String(key))}
        trigger={
          <Button variant="ghost">
            <span className="account-menu__person">
              <Avatar name={user.displayName} size="sm" decorative />
              <span className="account-menu__name">{user.displayName}</span>
            </span>
          </Button>
        }
      >
        <MenuItem id="profile" icon={UserCheck}>
          Your profile
        </MenuItem>
        <MenuItem id="account" icon={Lock}>
          Security and sessions
        </MenuItem>
        <SubmenuItem
          id="theme"
          menuLabel="Theme"
          selectionMode="single"
          selectedKey={theme}
          onSelectionChange={(key) => {
            const next = themes.find((entry) => entry === key);
            if (!next) return;
            saveTheme(next);
            setTheme(next);
          }}
          menu={themes.map((entry) => (
            <MenuItem key={entry} id={entry}>
              {themeLabels[entry]}
            </MenuItem>
          ))}
        >
          Theme
        </SubmenuItem>
        <MenuSeparator />
        <MenuItem id="sign-out">Sign out</MenuItem>
      </MenuTrigger>
      {error ? <InlineAlert tone="danger" raisedBy="action" description={error} /> : null}
    </div>
  );
}
