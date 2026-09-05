"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, Clock3, MapPin, RefreshCw, ShieldAlert, Store, UserRound, XCircle } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { fetchYokalRestaurantApplications, reviewYokalRestaurantApplication } from "@/lib/api/scrolls";
import { readFreshSession } from "@/lib/auth/session";
import type { AuthSession, YokalRestaurantApplication } from "@/lib/types/scrolls";

type ApplicationFilter = "pending" | "approved" | "rejected" | "all";
const filters: ApplicationFilter[] = ["pending", "approved", "rejected", "all"];

export default function FounderYokalPage() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [applications, setApplications] = useState<YokalRestaurantApplication[]>([]);
  const [filter, setFilter] = useState<ApplicationFilter>("pending");
  const [loading, setLoading] = useState(true);
  const [busyID, setBusyID] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isFounder = Boolean(session?.user?.isFounder ?? session?.user?.is_founder);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const fresh = await readFreshSession();
      setSession(fresh);
      if (!fresh?.token) {
        setApplications([]);
        return;
      }
      setApplications(await fetchYokalRestaurantApplications(fresh.token, filter));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load Yokal restaurant applications.");
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(() => {
    return applications.reduce<Record<string, number>>((result, application) => {
      result[application.status] = (result[application.status] ?? 0) + 1;
      return result;
    }, {});
  }, [applications]);

  async function review(application: YokalRestaurantApplication, status: "approved" | "rejected", notes: string) {
    const fresh = await readFreshSession();
    if (!fresh?.token) {
      setError("Log in as the founder to review Yokal applications.");
      return;
    }
    setBusyID(application.id);
    setError(null);
    setMessage(null);
    try {
      await reviewYokalRestaurantApplication(application.id, status, notes, fresh.token);
      setMessage(`${application.restaurantName} ${status}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save this review.");
    } finally {
      setBusyID(null);
    }
  }

  return (
    <div>
      <SiteHeader />
      <section className="mx-auto max-w-5xl px-5 pb-16">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-2 text-sm font-bold uppercase tracking-[0.22em] text-scrolls-gold">
              <Store size={16} /> Founder
            </p>
            <h1 className="mt-2 text-4xl font-black">Yokal restaurant portal</h1>
            <p className="mt-2 max-w-2xl text-white/55">Review local restaurant applications before they can publish or appear on Yokal.</p>
          </div>
          <button
            type="button"
            onClick={load}
            disabled={loading}
            aria-label="Refresh applications"
            title="Refresh applications"
            className="grid h-11 w-11 place-items-center rounded-full border border-white/15 text-white/80 transition hover:bg-white/10 disabled:opacity-40"
          >
            <RefreshCw size={19} className={loading ? "animate-spin" : ""} />
          </button>
        </div>

        {!session?.token || !isFounder ? (
          <AccessDenied signedIn={Boolean(session?.token)} />
        ) : (
          <>
            <div className="mb-5 flex overflow-x-auto rounded-2xl border border-white/10 bg-white/[0.04] p-1">
              {filters.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setFilter(item)}
                  className={`min-w-[110px] flex-1 rounded-xl px-4 py-2.5 text-sm font-black capitalize transition ${filter === item ? "bg-white text-black" : "text-white/55 hover:text-white"}`}
                >
                  {item}{item !== "all" && counts[item] ? ` ${counts[item]}` : ""}
                </button>
              ))}
            </div>

            {message ? <p className="mb-4 rounded-2xl border border-emerald-300/20 bg-emerald-300/10 p-4 text-sm font-bold text-emerald-200">{message}</p> : null}
            {error ? <p className="mb-4 rounded-2xl border border-red-300/20 bg-red-300/10 p-4 text-sm font-bold text-red-100">{error}</p> : null}

            {loading ? (
              <div className="py-16 text-center text-white/45">Loading applications...</div>
            ) : applications.length === 0 ? (
              <div className="scrolls-glass rounded-[1.8rem] p-8 text-center">
                <Clock3 className="mx-auto text-scrolls-gold" size={30} />
                <h2 className="mt-3 text-xl font-black">No {filter === "all" ? "" : filter} applications</h2>
              </div>
            ) : (
              <div className="space-y-4">
                {applications.map((application) => (
                  <ApplicationRow
                    key={application.id}
                    application={application}
                    busy={busyID === application.id}
                    onReview={review}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}

function AccessDenied({ signedIn }: { signedIn: boolean }) {
  return (
    <div className="scrolls-glass rounded-[1.8rem] p-6">
      <ShieldAlert className="text-scrolls-gold" size={30} />
      <h2 className="mt-3 text-xl font-black">Founder access required</h2>
      <p className="mt-2 text-white/55">{signedIn ? "This portal is private to the Scrolls founder account." : "Log in with the Scrolls founder account to continue."}</p>
    </div>
  );
}

function ApplicationRow({
  application,
  busy,
  onReview
}: {
  application: YokalRestaurantApplication;
  busy: boolean;
  onReview: (application: YokalRestaurantApplication, status: "approved" | "rejected", notes: string) => void;
}) {
  const [notes, setNotes] = useState(application.reviewerNotes ?? "");
  const applicantName = application.applicant?.display_name || application.applicant?.username || application.applicantID;

  return (
    <article className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-3 py-1 text-xs font-black capitalize ${statusClass(application.status)}`}>{application.status}</span>
            <span className="text-xs text-white/40">Submitted {new Date(application.submittedAt).toLocaleDateString()}</span>
          </div>
          <h2 className="mt-3 text-2xl font-black">{application.restaurantName}</h2>
          <p className="mt-1 font-bold text-scrolls-gold">{application.cuisine}{application.neighborhood ? ` · ${application.neighborhood}` : ""}</p>
          <p className="mt-3 flex items-start gap-2 text-sm text-white/65"><MapPin size={17} className="mt-0.5 shrink-0" /> {application.address}{application.city ? `, ${application.city}` : ""}</p>
          <p className="mt-2 flex items-center gap-2 text-sm text-white/50"><UserRound size={17} /> {applicantName}{application.applicant?.username ? ` · @${application.applicant.username}` : ""}</p>
          {application.summary ? <p className="mt-4 max-w-3xl text-sm leading-6 text-white/62">{application.summary}</p> : null}
        </div>
      </div>

      <label className="mt-5 block text-xs font-black uppercase tracking-[0.16em] text-white/40" htmlFor={`notes-${application.id}`}>Private review notes</label>
      <textarea
        id={`notes-${application.id}`}
        value={notes}
        onChange={(event) => setNotes(event.target.value)}
        maxLength={800}
        rows={3}
        className="mt-2 w-full resize-y rounded-xl border border-white/12 bg-black/30 px-4 py-3 text-sm text-white outline-none transition focus:border-scrolls-gold/60"
      />

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => onReview(application, "approved", notes)}
          className="inline-flex items-center gap-2 rounded-full bg-emerald-400 px-5 py-2.5 text-sm font-black text-black disabled:opacity-40"
        >
          <CheckCircle2 size={17} /> Approve restaurant
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => onReview(application, "rejected", notes)}
          className="inline-flex items-center gap-2 rounded-full border border-red-300/30 px-5 py-2.5 text-sm font-black text-red-100 disabled:opacity-40"
        >
          <XCircle size={17} /> Reject
        </button>
      </div>
    </article>
  );
}

function statusClass(status: YokalRestaurantApplication["status"]) {
  if (status === "approved") return "bg-emerald-300/15 text-emerald-200";
  if (status === "rejected") return "bg-red-300/15 text-red-100";
  return "bg-scrolls-gold/15 text-scrolls-gold";
}
