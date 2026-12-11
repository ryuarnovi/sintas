/**
 * @file Authenticated Web App Entry - Redirects /sintas root to the primary interactive map workspace (/sintas/peta).
 */

import { redirect } from "next/navigation";
import { APP_ROUTES } from "@/constants/routes";

export default function SintasRootPage() {
  redirect(APP_ROUTES.MAP);
}
