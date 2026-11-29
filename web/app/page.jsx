const API_URL = process.env.JOBRADAR_API_URL || "http://127.0.0.1:8765";
const SOURCES = [
  ["", "All sources"],
  ["findjobs_ge", "findjobs.ge"],
  ["jobs_ge", "Jobs.ge"],
];

async function findJobs(query, source) {
  const url = new URL("/api/jobs", API_URL);
  if (query) url.searchParams.set("q", query);
  if (source) url.searchParams.set("source", source);
  url.searchParams.set("limit", "200");

  const response = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error("Local API returned " + response.status);
  return response.json();
}

function formatDate(value) {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export default async function Home({ searchParams }) {
  const parameters = await searchParams;
  const query = typeof parameters.q === "string" ? parameters.q : "";
  const source = typeof parameters.source === "string" ? parameters.source : "";
  let result = { count: 0, jobs: [] };
  let error = "";

  try {
    result = await findJobs(query, source);
  } catch {
    error = "Start the local JobRadar API to browse saved vacancies.";
  }

  return (
    <main className="page-shell">
      <header className="topbar">
        <a className="brand" href="/">
          <span className="brand-mark" aria-hidden="true">J</span>
          <span>JobRadar</span>
        </a>
        <span className="local-badge"><span /> Local search</span>
      </header>

      <section className="hero">
        <p className="eyebrow">YOUR NEXT CHAPTER STARTS HERE</p>
        <h1>Find work that<br /><em>moves you forward.</em></h1>
        <p className="hero-copy">
          Search vacancies gathered from Georgian job sources, all in one place.
        </p>

        <form className="search-panel" action="/" method="get">
          <label className="search-field">
            <span className="field-label">What are you looking for?</span>
            <input
              type="search"
              name="q"
              placeholder="Role, company, or keyword"
              defaultValue={query}
            />
          </label>
          <label className="source-field">
            <span className="field-label">Source</span>
            <select name="source" defaultValue={source}>
              {SOURCES.map(([value, label]) => (
                <option key={value || "all"} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <button type="submit">Search jobs <span aria-hidden="true">→</span></button>
        </form>
        <p className="search-note">Your searches stay on this computer.</p>
      </section>

      <section className="results-section" aria-labelledby="results-title">
        <div className="results-heading">
          <div>
            <p className="eyebrow">THE OPPORTUNITIES</p>
            <h2 id="results-title">Open positions</h2>
          </div>
          {!error && <span className="result-count">{result.count} found</span>}
        </div>

        {error ? (
          <div className="notice">
            <span className="notice-icon" aria-hidden="true">i</span>
            <div>
              <strong>Local API is not running</strong>
              <p>{error}</p>
            </div>
          </div>
        ) : result.jobs.length === 0 ? (
          <div className="empty-state">
            <span aria-hidden="true">⌕</span>
            <h3>No matching vacancies yet</h3>
            <p>Try a broader search or choose all sources.</p>
          </div>
        ) : (
          <div className="job-list">
            {result.jobs.map((job) => (
              <article className="job-card" key={job.source + ":" + job.source_id}>
                <div className="job-main">
                  <div className="job-meta">
                    <span className="source-tag">{job.source.replaceAll("_", ".")}</span>
                    <span>{formatDate(job.discovered_at)}</span>
                  </div>
                  <h3>{job.source_title}</h3>
                  <p className="company-line">
                    <span>{job.company || "Employer not listed"}</span>
                    <span className="dot" aria-hidden="true">·</span>
                    <span>{job.location || "Location not listed"}</span>
                  </p>
                  <div className="job-tags">
                    <span>{job.category || "Unclassified"}</span>
                    {job.it_specialty && <span>{job.it_specialty.replaceAll("_", " ")}</span>}
                    {job.technologies.slice(0, 3).map((technology) => (
                      <span key={technology}>{technology}</span>
                    ))}
                  </div>
                </div>
                {job.source_url && (
                  <a
                    className="open-link"
                    href={job.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={"Open original listing: " + job.source_title}
                  >
                    View listing <span aria-hidden="true">↗</span>
                  </a>
                )}
              </article>
            ))}
          </div>
        )}
        {!error && result.count === 200 && (
          <p className="limit-note">Showing up to 200 matches. Narrow your search for more relevant results.</p>
        )}
      </section>

      <footer className="footer">
        <span>JobRadar</span>
        <span>Vacancies stay linked to their original source.</span>
      </footer>
    </main>
  );
}
