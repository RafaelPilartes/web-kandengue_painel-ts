import { Button } from "@/components/ui/button";

interface LoadMoreProps {
  hasMore: boolean;
  loading: boolean;
  onClick: () => void;
  className?: string;
}

/** Footer of a cursor-paginated list: the next-page button, or the end marker. */
export function LoadMore({
  hasMore,
  loading,
  onClick,
  className,
}: LoadMoreProps) {
  return (
    <div className={`flex justify-center py-4 ${className ?? ""}`.trim()}>
      {hasMore ? (
        <Button variant="secondary" loading={loading} onClick={onClick}>
          {loading ? "A carregar…" : "Carregar mais"}
        </Button>
      ) : (
        <p className="text-xs text-gray-500 dark:text-gray-400">
          Não há mais resultados
        </p>
      )}
    </div>
  );
}
