import { useState } from "react";
import { SEARCH_MIN_LENGTH } from "@rafaelpilartes/kandengue-shared/functions";
import { useDebouncedValue } from "./useDebouncedValue";

/**
 * State of a list's search box: the raw text for the input, the debounced
 * term for queries, and whether the term is long enough to search at all.
 */
export function useSearchTerm(delayMs = 300) {
  const [term, setTerm] = useState("");
  const debounced = useDebouncedValue(term.trim(), delayMs);
  return {
    term,
    setTerm,
    debounced,
    active: debounced.length >= SEARCH_MIN_LENGTH,
  };
}
