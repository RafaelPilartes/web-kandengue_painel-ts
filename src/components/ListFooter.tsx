import { LoadMore } from "@/components/LoadMore";
import { formatAmount } from "@/utils/number";

interface ListFooterProps {
  /** Total matching the filters (from the count query); undefined while loading. */
  count: number | undefined;
  /** A search term is active: results are capped, with no next page. */
  searching: boolean;
  /** Number of search results shown. */
  searchResults?: number;
  hasMore: boolean;
  loadingMore: boolean;
  /** The last request failed while rows were already on screen: say so, keep the rows. */
  loadError?: boolean;
  onLoadMore: () => void;
}

const SEARCH_CAP = 10;

/** Footer of a people list: the total (or the search caption) plus LoadMore. */
export function ListFooter({
  count,
  searching,
  searchResults = 0,
  hasMore,
  loadingMore,
  loadError = false,
  onLoadMore,
}: ListFooterProps) {
  const totalLabel =
    count === undefined ? "A contar…" : `${formatAmount(count, { decimals: 0 })} resultados`;

  return (
    <div className="pt-4 flex flex-col items-center max-w-s-960:items-start gap-1">
      <p className="text-xs">
        {searching
          ? searchResults >= SEARCH_CAP
            ? "Mostrando os 10 primeiros resultados da pesquisa"
            : `${searchResults} resultados da pesquisa`
          : totalLabel}
      </p>
      {!searching && loadError && (
        <p role="alert" className="text-xs text-red-600 dark:text-red-400">
          Não foi possível carregar mais resultados. Tente de novo.
        </p>
      )}
      {!searching && (
        <LoadMore
          hasMore={hasMore}
          loading={loadingMore}
          onClick={onLoadMore}
        />
      )}
    </div>
  );
}
