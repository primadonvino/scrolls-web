"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { BadgeCheck, CheckCircle2, Clock3, ExternalLink, MapPin, RefreshCw, ShieldAlert, Store, UserRound, XCircle } from "lucide-react";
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

  const groupedApplications = useMemo(() => groupApplicationsByLocation(applications), [applications]);

  async function review(application: YokalRestaurantApplication, status: "approved" | "rejected", notes: string) {
    const fresh = await readFreshSession();
    if (!fresh?.token) {
      setError("Log in as the founder to review Yokal applications.");
      return;
    }
    if (application.applicationType === "claim" && status === "rejected" && !notes.trim()) {
      setError("Add a private denial reason before rejecting an ownership claim.");
      return;
    }
    setBusyID(application.id);
    setError(null);
    setMessage(null);
    try {
      const reviewed = await reviewYokalRestaurantApplication(application.id, status, notes, fresh.token);
      const outcome = reviewed.applicationType === "claim"
        ? reviewed.status === "approved" ? "ownership confirmed" : "ownership denied"
        : reviewed.status === "approved" ? "listing approved" : "listing denied";
      setMessage(`${reviewed.restaurantName}: ${outcome}. The backend record has been updated.`);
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
              <div className="space-y-10">
                {groupedApplications.map((stateGroup) => (
                  <section key={stateGroup.state} aria-labelledby={`state-${stateGroup.state}`}>
                    <div className="mb-5 flex items-end justify-between gap-4 border-b border-white/12 pb-3">
                      <div>
                        <p className="text-xs font-black uppercase tracking-[0.18em] text-white/40">State</p>
                        <h2 id={`state-${stateGroup.state}`} className="mt-1 text-2xl font-black">{stateGroup.state}</h2>
                      </div>
                      <span className="text-sm font-bold text-white/45">{stateGroup.count} {stateGroup.count === 1 ? "application" : "applications"}</span>
                    </div>

                    <div className="space-y-8">
                      {stateGroup.cities.map((cityGroup) => (
                        <div key={`${stateGroup.state}-${cityGroup.city}`}>
                          <div className="mb-3 flex items-center gap-2 text-scrolls-gold">
                            <MapPin size={17} />
                            <h3 className="font-black">{cityGroup.city}</h3>
                            <span className="text-xs font-bold text-white/35">{cityGroup.applications.length}</span>
                          </div>
                          <div className="space-y-4">
                            {cityGroup.applications.map((application) => (
                              <ApplicationRow
                                key={application.id}
                                application={application}
                                busy={busyID === application.id}
                                onReview={review}
                              />
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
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
  const isClaim = application.applicationType === "claim";

  return (
    <article className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-3 py-1 text-xs font-black capitalize ${statusClass(application.status)}`}>{application.status}</span>
            <span className={`rounded-full px-3 py-1 text-xs font-black ${isClaim ? "bg-scrolls-gold/15 text-scrolls-gold" : "bg-white/10 text-white/60"}`}>
              {isClaim ? "Ownership claim" : "New listing"}
            </span>
            <span className="text-xs text-white/40">Submitted {new Date(application.submittedAt).toLocaleDateString()}</span>
          </div>
          <h2 className="mt-3 text-2xl font-black">{application.restaurantName}</h2>
          <p className="mt-1 font-bold text-scrolls-gold">{application.cuisine}{application.neighborhood ? ` · ${application.neighborhood}` : ""}</p>
          <p className="mt-3 flex items-start gap-2 text-sm text-white/65"><MapPin size={17} className="mt-0.5 shrink-0" /> {application.address}{application.city ? `, ${application.city}` : ""}</p>
          <p className="mt-2 flex items-center gap-2 text-sm text-white/50"><UserRound size={17} /> {applicantName}{application.applicant?.username ? ` · @${application.applicant.username}` : ""}</p>
          {application.summary ? <p className="mt-4 max-w-3xl text-sm leading-6 text-white/62">{application.summary}</p> : null}
        </div>
      </div>

      {isClaim ? (
        <section className="mt-5 border-t border-white/10 pt-5">
          <h3 className="flex items-center gap-2 text-sm font-black text-white">
            <BadgeCheck size={18} className="text-scrolls-gold" /> Ownership verification
          </h3>
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            <ProofField label="Applicant Scrolls ID" value={application.applicantID} />
            <ProofField label="Role" value={application.proofRole} />
            <ProofField label="Business phone" value={application.proofBusinessPhone} href={application.proofBusinessPhone ? `tel:${application.proofBusinessPhone}` : undefined} />
            <ProofField label="Business email" value={application.proofBusinessEmail} href={application.proofBusinessEmail ? `mailto:${application.proofBusinessEmail}` : undefined} />
            <ProofField label="Official website" value={application.proofWebsiteURL} href={application.proofWebsiteURL ?? undefined} external />
            <ProofField label="Supporting document" value={application.proofDocumentURL} href={application.proofDocumentURL ?? undefined} external />
            <ProofField label="Restaurant page ID" value={application.targetRestaurantID} />
          </dl>
          <div className="mt-3 rounded-xl border border-white/10 bg-black/25 p-4">
            <p className="text-xs font-black uppercase tracking-[0.14em] text-white/40">Ownership details</p>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-white/72">{application.proofDetails || "No additional details supplied."}</p>
          </div>
          <p className="mt-3 text-xs text-white/40">Private founder review information. Approval links this existing Yokal page to the applicant&apos;s Scrolls account.</p>
        </section>
      ) : null}

      {application.status !== "pending" ? (
        <div className={`mt-5 rounded-xl border p-4 ${application.status === "approved" ? "border-emerald-300/20 bg-emerald-300/10" : "border-red-300/20 bg-red-300/10"}`}>
          <p className={`font-black ${application.status === "approved" ? "text-emerald-200" : "text-red-100"}`}>
            {isClaim
              ? application.status === "approved" ? "Ownership confirmed" : "Ownership denied"
              : application.status === "approved" ? "Listing approved" : "Listing denied"}
          </p>
          <p className="mt-1 text-xs text-white/48">
            Persisted {application.reviewedAt ? new Date(application.reviewedAt).toLocaleString() : "on the backend"}
            {application.reviewedBy ? ` by ${application.reviewedBy}` : ""}.
            {application.status === "approved" && application.restaurantID ? ` Linked restaurant ${application.restaurantID}.` : ""}
          </p>
        </div>
      ) : null}

      <label className="mt-5 block text-xs font-black uppercase tracking-[0.16em] text-white/40" htmlFor={`notes-${application.id}`}>
        Private review notes{isClaim && application.status !== "approved" ? " · required for denial" : ""}
      </label>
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
          disabled={busy || application.status === "approved"}
          onClick={() => onReview(application, "approved", notes)}
          className="inline-flex items-center gap-2 rounded-full bg-emerald-400 px-5 py-2.5 text-sm font-black text-black disabled:opacity-40"
        >
          <CheckCircle2 size={17} /> {isClaim ? "Confirm ownership" : "Approve restaurant"}
        </button>
        <button
          type="button"
          disabled={busy || application.status === "rejected"}
          onClick={() => onReview(application, "rejected", notes)}
          className="inline-flex items-center gap-2 rounded-full border border-red-300/30 px-5 py-2.5 text-sm font-black text-red-100 disabled:opacity-40"
        >
          <XCircle size={17} /> {isClaim ? "Deny ownership" : "Reject"}
        </button>
      </div>
    </article>
  );
}

type CityApplicationGroup = {
  city: string;
  applications: YokalRestaurantApplication[];
};

type StateApplicationGroup = {
  state: string;
  count: number;
  cities: CityApplicationGroup[];
};

function groupApplicationsByLocation(applications: YokalRestaurantApplication[]): StateApplicationGroup[] {
  const grouped = new Map<string, Map<string, YokalRestaurantApplication[]>>();

  applications.forEach((application) => {
    const parsed = parseApplicationLocation(application.address);
    const state = application.state?.trim().toUpperCase() || parsed.state || "Unspecified state";
    const city = application.city?.trim() || parsed.city || "Unspecified city";
    const cities = grouped.get(state) ?? new Map<string, YokalRestaurantApplication[]>();
    const cityApplications = cities.get(city) ?? [];
    cityApplications.push(application);
    cities.set(city, cityApplications);
    grouped.set(state, cities);
  });

  return [...grouped.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([state, cities]) => {
      const cityGroups = [...cities.entries()]
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([city, cityApplications]) => ({
          city,
          applications: cityApplications.sort((left, right) => left.restaurantName.localeCompare(right.restaurantName))
        }));
      return {
        state,
        count: cityGroups.reduce((total, group) => total + group.applications.length, 0),
        cities: cityGroups
      };
    });
}

function parseApplicationLocation(address: string): { city: string; state: string } {
  const parts = address.split(",").map((part) => part.trim()).filter(Boolean);
  for (let index = parts.length - 1; index >= 0; index -= 1) {
    const match = parts[index].toUpperCase().match(/^([A-Z]{2})(?:\s+\d{5}(?:-\d{4})?)?$/);
    if (match) {
      return { city: index > 0 ? parts[index - 1] : "", state: match[1] };
    }
  }
  return { city: "", state: "" };
}

function ProofField({
  label,
  value,
  href,
  external = false
}: {
  label: string;
  value?: string | null;
  href?: string;
  external?: boolean;
}) {
  return (
    <div className="min-w-0 rounded-xl border border-white/10 bg-white/[0.03] p-3">
      <dt className="text-xs font-black uppercase tracking-[0.12em] text-white/38">{label}</dt>
      <dd className="mt-1 break-words text-white/75">
        {href && value ? (
          <a href={href} target={external ? "_blank" : undefined} rel={external ? "noreferrer" : undefined} className="inline-flex items-center gap-1.5 text-scrolls-gold hover:underline">
            {value}{external ? <ExternalLink size={14} /> : null}
          </a>
        ) : value || "Not provided"}
      </dd>
    </div>
  );
}

function statusClass(status: YokalRestaurantApplication["status"]) {
  if (status === "approved") return "bg-emerald-300/15 text-emerald-200";
  if (status === "rejected") return "bg-red-300/15 text-red-100";
  return "bg-scrolls-gold/15 text-scrolls-gold";
}
