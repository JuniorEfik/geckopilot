import { LoaderCircle } from "lucide-react";

export default function Loading() {
  return <main className="page-shell state-page" aria-busy="true"><div className="state-card"><LoaderCircle className="state-card__icon animate-spin" size={30} /><h1>Loading current evidence</h1><p>GeckoPilot is retrieving the treasury record and its latest source observations.</p></div></main>;
}
