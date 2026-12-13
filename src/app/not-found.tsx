import Link from "next/link";
import { SearchX } from "lucide-react";

export default function NotFound() {
  return <main className="page-shell state-page"><div className="panel state-card p-8"><SearchX className="state-card__icon" size={30} /><h1>This record could not be found</h1><p>The route may be incorrect, or the investigation may be private to another treasury wallet.</p><div className="state-card__actions"><Link className="button button-primary" href="/treasury">Inspect a treasury</Link><Link className="button button-secondary" href="/">Return to overview</Link></div></div></main>;
}
