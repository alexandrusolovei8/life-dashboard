import { notFound } from "next/navigation";

/** Any other address under /es or /en shows the translated "not found" page. */
export default function UnknownPage(): never {
  notFound();
}
