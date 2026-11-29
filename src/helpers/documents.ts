import type { DocumentEntity } from "@/core/entities/Document";

/** Documents whose `key` field equals `prop`. */
export function filterDocsBy(
  documents: DocumentEntity[],
  key: keyof DocumentEntity,
  prop: string,
): DocumentEntity[] {
  return documents.filter((document) => document?.[key] === prop);
}
