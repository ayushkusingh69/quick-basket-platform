import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, RefreshCw } from "lucide-react";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SuccessBanner,
} from "../components/StatusState";
import { fetchIngestionRuns, triggerIngestionRefresh } from "../services/comparisonService";
import { formatTimestamp } from "../utils/format";

export default function AdminIngestionPage() {
  const [adapter, setAdapter] = useState("fixture_json");
  const [location, setLocation] = useState("Bengaluru-560001");
  const [runs, setRuns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [triggering, setTriggering] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState("");

  const loadRuns = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchIngestionRuns(15);
      setRuns(list);
    } catch (err) {
      setError(err.message || "Failed to load ingestion run history.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRuns();
  }, [loadRuns]);

  const handleRefresh = async (e) => {
    e.preventDefault();
    setTriggering(true);
    setError(null);
    setSuccessMsg("");
    try {
      const run = await triggerIngestionRefresh({ adapter, location });
      setSuccessMsg(
        `Ingestion finished with status "${run.status}": ${run.records_persisted} offers persisted.`
      );
      await loadRuns();
    } catch (err) {
      setError(err.message || "Ingestion refresh failed.");
    } finally {
      setTriggering(false);
    }
  };

  return (
    <div className="space-y-6">
      <Link
        to="/admin"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition-colors hover:text-brand-600"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Admin Console
      </Link>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-subtle">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Admin Price Ingestion Control
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Trigger permitted fixture or credentialed API refreshes. Failed runs preserve prior
          prices and flag stale offers.
        </p>
      </div>

      <SuccessBanner message={successMsg} />
      {error && <ErrorState message={error} onRetry={loadRuns} />}

      <form
        onSubmit={handleRefresh}
        className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-6 shadow-subtle sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <label
            htmlFor="adapter-select"
            className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
          >
            Permitted Provider Adapter
          </label>
          <select
            id="adapter-select"
            value={adapter}
            onChange={(e) => setAdapter(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
          >
            <option value="fixture_json">Fixture JSON (Paginated Sample)</option>
            <option value="fixture_html">Fixture HTML (BeautifulSoup)</option>
            <option value="fixture_playwright">Fixture HTML (Playwright Demo)</option>
            <option value="authorized_api">Authorized API (Requires Env Key)</option>
          </select>
        </div>

        <div className="flex-1">
          <label
            htmlFor="location-select"
            className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
          >
            Target Location
          </label>
          <input
            id="location-select"
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
          />
        </div>

        <button
          type="submit"
          disabled={triggering}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-subtle transition-colors hover:bg-brand-700 disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${triggering ? "animate-spin" : ""}`} />
          {triggering ? "Refreshing..." : "Run Ingestion"}
        </button>
      </form>

      {loading ? (
        <LoadingState message="Loading ingestion runs..." />
      ) : runs.length === 0 ? (
        <EmptyState
          title="No ingestion runs yet"
          description="Trigger a fixture refresh above to record ingestion telemetry."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-subtle">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3">Adapter</th>
                  <th className="px-5 py-3">Location</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Fetched / Persisted</th>
                  <th className="px-5 py-3">Started</th>
                  <th className="px-5 py-3">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {runs.map((r) => (
                  <tr key={r.id} className="transition-colors hover:bg-slate-50/80">
                    <td className="px-5 py-3.5 font-semibold text-slate-900">{r.adapter_name}</td>
                    <td className="px-5 py-3.5 text-slate-600">{r.location}</td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                          r.status === "success"
                            ? "border-brand-200 bg-brand-50 text-brand-700"
                            : r.status === "failed"
                            ? "border-red-200 bg-red-50 text-red-700"
                            : "border-slate-200 bg-slate-100 text-slate-700"
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 font-semibold tabular-nums text-slate-700">
                      {r.records_fetched} / {r.records_persisted}
                    </td>
                    <td className="px-5 py-3.5 text-xs tabular-nums text-slate-500">
                      {formatTimestamp(r.started_at)}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-red-700">{r.error_message || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
