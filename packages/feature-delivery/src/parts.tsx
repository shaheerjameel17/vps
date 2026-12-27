import { daysText } from "@vps/api-client/format";
import { Button } from "@vps/ui";

/** The next hundred rows of a list. */
export function More({
  hasMore,
  isLoadingMore,
  loadMore,
}: {
  hasMore: boolean;
  isLoadingMore: boolean;
  loadMore: () => void;
}) {
  if (!hasMore) return null;
  return (
    <div>
      <Button onPress={loadMore} isPending={isLoadingMore}>
        Show more
      </Button>
    </div>
  );
}

/** Work that a change left as it was, or ended: what it is and when. */
export function WorkList({
  items,
}: {
  items: readonly {
    id: string;
    label: string;
    startDate: string | null;
    endDate: string | null;
  }[];
}) {
  return (
    <ul className="rows">
      {items.map(({ id, label, startDate, endDate }) => (
        <li key={id} className="row">
          <span>{label}</span>
          <span className="quiet">
            {startDate && endDate ? daysText(startDate, endDate) : null}
          </span>
        </li>
      ))}
    </ul>
  );
}
