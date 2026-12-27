import { auth } from "@vps/contracts";
import { messageOf, useAuthAction, useAuthQuery } from "@vps/api-client/react";
import { Button, InlineAlert, StatusLabel } from "@vps/ui";
import { useState } from "react";
import { dayText } from "./dayText";
import { deviceName } from "./deviceName";
import { Section } from "./Section";

export function Sessions() {
  const sessions = useAuthQuery(auth.listSessions);
  const revoke = useAuthAction(auth.revokeSession);
  const revokeOthers = useAuthAction(auth.revokeOtherSessions);
  const [error, setError] = useState<string | null>(null);
  const run = (work: Promise<unknown>) => {
    setError(null);
    work.catch((caught: unknown) => setError(messageOf(caught)));
  };
  return (
    <Section title="Sessions" description="Where you are signed in now.">
      {error ? <InlineAlert tone="danger" raisedBy="action" description={error} /> : null}
      <ul className="rows" aria-label="Sessions">
        {sessions.map(({ id, userAgent, createdAt, isCurrent }) => (
          <li key={id} className="row">
            <span id={`session-${id}`}>{deviceName(userAgent)}</span>
            <span className="quiet">Since {dayText(createdAt)}</span>
            {isCurrent ? (
              <StatusLabel tone="info">This one</StatusLabel>
            ) : (
              <Button
                size="sm"
                aria-describedby={`session-${id}`}
                onPress={() => run(revoke({ id }))}
              >
                Sign out
              </Button>
            )}
          </li>
        ))}
      </ul>
      {sessions.length > 1 ? (
        <div>
          <Button onPress={() => run(revokeOthers({}))}>Sign out everywhere else</Button>
        </div>
      ) : null}
    </Section>
  );
}
