import { useState, useRef, useEffect, useCallback } from "react";
import { Link, useLocation, useParams } from "wouter";
import { useGetMediaDetails, useGetDownloadLinks, getGetDownloadLinksQueryKey, getGetMediaDetailsQueryKey } from "@workspace/api-client-react";
import { Upload, ChevronLeft, Calendar, Star, Clock, RefreshCw, Download, ExternalLink, ArrowDownToLine, X, Smartphone, Loader2, CheckCircle, ChevronRight, Keyboard } from "lucide-react";
import { addToWatchHistory } from "@/hooks/use-watch-history";

const PROVIDERS = [
  {
    id: "vidsrcme",
    label: "Source 1",
    buildUrl: (imdbId: string, type: string, season: string, episode: string, subUrl?: string | null) => {
      const endpoint = type === "series" ? "tv" : "movie";
      let url = `https://vidsrcme.ru/embed/${endpoint}?imdb=${imdbId}`;
      if (type === "series") url += `&season=${season}&episode=${episode}`;
      if (subUrl) url += `&sub_url=${encodeURIComponent(subUrl)}`;
      return url;
    },
  },
  {
    id: "vidsrc-to",
    label: "Source 2",
    buildUrl: (imdbId: string, type: string, season: string, episode: string) => {
      if (type === "series") return `https://vidsrc.to/embed/tv/${imdbId}/${season}/${episode}`;
      return `https://vidsrc.to/embed/movie/${imdbId}`;
    },
  },
  {
    id: "vsembed",
    label: "Source 3",
    buildUrl: (imdbId: string, type: string, season: string, episode: string) => {
      if (type === "series") return `https://vsembed.ru/embed/tv?imdb=${imdbId}&season=${season}&episode=${episode}`;
      return `https://vsembed.ru/embed/movie?imdb=${imdbId}`;
    },
  },
  {
    id: "2embed",
    label: "Source 4",
    buildUrl: (imdbId: string, type: string, season: string, episode: string) => {
      if (type === "series") return `https://www.2embed.cc/embedtv/${imdbId}&s=${season}&e=${episode}`;
      return `https://www.2embed.cc/embed/${imdbId}`;
    },
  },
];

export default function Watch() {
  const params = useParams();
  const imdbId = params.imdbId as string;
  const [, setLocation] = useLocation();

  const [season, setSeason] = useState("1");
  const [episode, setEpisode] = useState("1");
  const [providerId, setProviderId] = useState(PROVIDERS[0].id);
  const [clickGuardActive, setClickGuardActive] = useState(true);
  const [showShortcuts, setShowShortcuts] = useState(false);

  const [subtitleUrl, setSubtitleUrl] = useState<string | null>(null);
  const [subtitleFileName, setSubtitleFileName] = useState("");
  const [subtitleLoading, setSubtitleLoading] = useState(false);
  const [subtitleError, setSubtitleError] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const episodeListRef = useRef<HTMLDivElement>(null);

  // Block popups and reclaim focus from popunders
  useEffect(() => {
    const originalOpen = window.open.bind(window);
    window.open = function (url?: string | URL, target?: string, features?: string) {
      if (target && target !== "_blank") return originalOpen(url, target, features);
      return null;
    };
    const reclaim = () => { setTimeout(() => { try { window.focus(); } catch { /* ignore */ } }, 50); };
    window.addEventListener("blur", reclaim);
    return () => {
      window.open = originalOpen;
      window.removeEventListener("blur", reclaim);
    };
  }, []);

  const { data: media, isLoading } = useGetMediaDetails(imdbId, {
    query: { enabled: !!imdbId, queryKey: getGetMediaDetailsQueryKey(imdbId) },
  });

  // Save to watch history when media loads
  useEffect(() => {
    if (!media) return;
    addToWatchHistory({
      imdbId: media.imdbId,
      title: media.title,
      poster: media.poster ?? null,
      type: media.type,
      year: media.year ?? null,
      season: media.type === "series" ? season : undefined,
      episode: media.type === "series" ? episode : undefined,
    });
  }, [media, season, episode]);

  const downloadParams = {
    type: media?.type as "movie" | "series" | undefined,
    season: media?.type === "series" ? season : undefined,
    episode: media?.type === "series" ? episode : undefined,
    title: media?.title,
  };
  const { data: downloads, isLoading: downloadsLoading } = useGetDownloadLinks(
    imdbId, downloadParams,
    { query: { enabled: !!media, queryKey: getGetDownloadLinksQueryKey(imdbId, downloadParams) } }
  );

  const isSeries = media?.type === "series";
  const totalSeasons = media?.totalSeasons ? parseInt(media.totalSeasons, 10) : 1;
  const episodeCount = 50;

  const activeProvider = PROVIDERS.find((p) => p.id === providerId) ?? PROVIDERS[0];
  const embedUrl = activeProvider.buildUrl(imdbId, media?.type ?? "movie", season, episode,
    providerId === "vidsrcme" ? subtitleUrl : null
  );

  useEffect(() => { setClickGuardActive(true); }, [embedUrl]);

  // Keyboard shortcuts for episode navigation
  const prevEpisode = useCallback(() => {
    const ep = parseInt(episode, 10);
    if (ep > 1) { setEpisode(String(ep - 1)); return; }
    const s = parseInt(season, 10);
    if (s > 1) { setSeason(String(s - 1)); setEpisode("50"); }
  }, [episode, season]);

  const nextEpisode = useCallback(() => {
    const ep = parseInt(episode, 10);
    if (ep < episodeCount) { setEpisode(String(ep + 1)); return; }
    const s = parseInt(season, 10);
    if (s < totalSeasons) { setSeason(String(s + 1)); setEpisode("1"); }
  }, [episode, season, totalSeasons]);

  useEffect(() => {
    if (!isSeries) return;
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "ArrowLeft") { e.preventDefault(); prevEpisode(); }
      if (e.key === "ArrowRight") { e.preventDefault(); nextEpisode(); }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [isSeries, prevEpisode, nextEpisode]);

  // Scroll selected episode button into view
  useEffect(() => {
    if (!episodeListRef.current) return;
    const active = episodeListRef.current.querySelector("[data-active='true']");
    active?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  }, [episode, season]);

  const directDownloadUrl = isSeries
    ? `https://dl.vidsrc.vip/tv/${imdbId}/${season}/${episode}`
    : `https://dl.vidsrc.vip/movie/${imdbId}`;

  const handleSubtitleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSubtitleError("");
    setSubtitleLoading(true);
    setSubtitleFileName(file.name);
    try {
      const text = await file.text();
      const res = await fetch("/api/subtitles", {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: text,
      });
      if (!res.ok) throw new Error("Upload failed");
      const { id } = await res.json() as { id: string };
      const url = `${window.location.origin}/api/subtitles/${id}.srt`;
      setSubtitleUrl(url);
      setProviderId("vidsrcme");
    } catch {
      setSubtitleError("Could not upload subtitle. Try again.");
      setSubtitleFileName("");
    } finally {
      setSubtitleLoading(false);
    }
  };

  const clearSubtitle = () => {
    setSubtitleUrl(null);
    setSubtitleFileName("");
    setSubtitleError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  if (isLoading) {
    return (
      <div className="flex-1 flex flex-col pt-24 px-4 md:px-8 max-w-7xl mx-auto w-full animate-pulse">
        <div className="w-full aspect-video bg-white/5 rounded-2xl mb-8" />
        <div className="h-10 bg-white/5 rounded w-1/3 mb-4" />
        <div className="h-4 bg-white/5 rounded w-2/3 mb-2" />
        <div className="h-4 bg-white/5 rounded w-1/2 mb-8" />
      </div>
    );
  }

  if (!media) {
    return (
      <div className="flex-1 flex items-center justify-center pt-24">
        <div className="text-center">
          <h2 className="text-2xl font-serif mb-2">Media not found</h2>
          <p className="text-muted-foreground mb-6">The requested title could not be located.</p>
          <button onClick={() => setLocation("/")} className="px-6 py-2 bg-primary text-primary-foreground rounded-full hover:bg-primary/90 transition-colors">
            Return Home
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col pt-20 md:pt-24 pb-8 md:pb-12 px-4 md:px-8 max-w-7xl mx-auto w-full">
      <button
        onClick={() => window.history.back()}
        className="inline-flex items-center gap-2 text-muted-foreground hover:text-white transition-colors mb-6 self-start group"
      >
        <div className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center group-hover:bg-white/10 transition-colors">
          <ChevronLeft size={16} />
        </div>
        <span className="text-sm font-medium">Back</span>
      </button>

      {/* Provider Switcher */}
      <div className="flex items-center gap-2 mb-3 overflow-x-auto scrollbar-hide pb-1 -mx-4 px-4 md:mx-0 md:px-0">
        <span className="text-xs text-muted-foreground uppercase tracking-widest font-semibold mr-1 shrink-0">Source:</span>
        {PROVIDERS.map((p) => (
          <button
            key={p.id}
            onClick={() => setProviderId(p.id)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors border active:scale-95 shrink-0 ${
              providerId === p.id
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-white/5 text-muted-foreground border-white/10 hover:bg-white/10 hover:text-white"
            }`}
          >
            {p.label}
          </button>
        ))}
        <span className="text-xs text-muted-foreground ml-2 hidden sm:inline shrink-0">If one source doesn't load, try another</span>
      </div>

      {/* Player */}
      <div
        className="relative w-full aspect-video bg-black rounded-xl md:rounded-2xl overflow-hidden shadow-2xl shadow-black/50 border border-white/10 mb-4"
        data-testid="player-container"
      >
        <iframe
          key={embedUrl}
          src={embedUrl}
          className="w-full h-full"
          allowFullScreen
          allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
          referrerPolicy="no-referrer-when-downgrade"
          data-testid="iframe-player"
        />
        {clickGuardActive && (
          <div
            className="absolute inset-0 z-10 cursor-pointer"
            title="Click to activate player"
            onClick={() => setClickGuardActive(false)}
          />
        )}
      </div>

      {/* Episode nav bar for series */}
      {isSeries && (
        <div className="flex items-center justify-between gap-2 mb-6 bg-white/5 border border-white/10 rounded-xl px-3 py-2">
          <button
            onClick={prevEpisode}
            disabled={episode === "1" && season === "1"}
            className="p-1.5 rounded-lg hover:bg-white/10 text-muted-foreground hover:text-white transition-colors disabled:opacity-30 disabled:cursor-not-allowed shrink-0"
            title="Previous episode (←)"
          >
            <ChevronLeft size={18} />
          </button>
          <span className="text-sm font-medium text-white/80 truncate">
            S{season.padStart(2,"0")} E{episode.padStart(2,"0")}
          </span>
          <button
            onClick={nextEpisode}
            className="p-1.5 rounded-lg hover:bg-white/10 text-muted-foreground hover:text-white transition-colors shrink-0"
            title="Next episode (→)"
          >
            <ChevronRight size={18} />
          </button>
          <button
            onClick={() => setShowShortcuts(!showShortcuts)}
            className="p-1.5 rounded-lg hover:bg-white/10 text-muted-foreground hover:text-white transition-colors shrink-0 hidden md:flex"
            title="Keyboard shortcuts"
          >
            <Keyboard size={16} />
          </button>
        </div>
      )}

      {/* Keyboard shortcuts tooltip */}
      {showShortcuts && (
        <div className="mb-4 bg-white/5 border border-white/10 rounded-xl p-4 text-xs text-muted-foreground grid grid-cols-2 gap-2">
          <div className="flex items-center gap-2"><kbd className="px-2 py-0.5 rounded bg-white/10 font-mono text-white">←</kbd> Previous episode</div>
          <div className="flex items-center gap-2"><kbd className="px-2 py-0.5 rounded bg-white/10 font-mono text-white">→</kbd> Next episode</div>
        </div>
      )}

      {/* Meta + Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
        <div className="lg:col-span-2 space-y-8">
          <div>
            <h1 className="text-2xl sm:text-3xl md:text-5xl font-serif font-semibold text-white mb-3 md:mb-4 leading-tight">
              {media.title}
            </h1>
            <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground font-medium mb-6">
              {media.year && (
                <div className="flex items-center gap-1.5">
                  <Calendar size={14} className="text-primary" />
                  <span>{media.year}</span>
                </div>
              )}
              {media.runtime && (
                <div className="flex items-center gap-1.5">
                  <Clock size={14} className="text-primary" />
                  <span>{media.runtime}</span>
                </div>
              )}
              {media.imdbRating && (
                <div className="flex items-center gap-1.5">
                  <Star size={14} className="text-primary fill-primary/20" />
                  <span className="text-white">{media.imdbRating}</span>
                </div>
              )}
              {media.rated && (
                <div className="px-2 py-0.5 rounded text-xs border border-white/20 text-white/70">{media.rated}</div>
              )}
            </div>
            <p className="text-lg text-white/80 leading-relaxed">{media.plot}</p>
          </div>

          <div className="space-y-6 pt-6 border-t border-white/5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {media.director && (
                <div>
                  <h3 className="text-sm text-muted-foreground uppercase tracking-widest mb-2 font-semibold">Director</h3>
                  <p className="text-white">{media.director}</p>
                </div>
              )}
              {media.actors && (
                <div>
                  <h3 className="text-sm text-muted-foreground uppercase tracking-widest mb-2 font-semibold">Cast</h3>
                  <p className="text-white leading-relaxed">{media.actors}</p>
                </div>
              )}
              {media.genre && (
                <div className="md:col-span-2">
                  <h3 className="text-sm text-muted-foreground uppercase tracking-widest mb-2 font-semibold">Genre</h3>
                  <div className="flex flex-wrap gap-2">
                    {media.genre.split(",").map((g) => {
                      const genre = g.trim();
                      return (
                        <Link
                          key={genre}
                          href={`/search?q=${encodeURIComponent(genre)}`}
                          className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-sm text-white/80 hover:bg-primary/20 hover:border-primary/40 hover:text-primary transition-colors cursor-pointer"
                        >
                          {genre}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}
              {media.language && (
                <div>
                  <h3 className="text-sm text-muted-foreground uppercase tracking-widest mb-2 font-semibold">Language</h3>
                  <p className="text-white">{media.language}</p>
                </div>
              )}
              {media.awards && media.awards !== "N/A" && (
                <div className="md:col-span-2">
                  <h3 className="text-sm text-muted-foreground uppercase tracking-widest mb-2 font-semibold">Awards</h3>
                  <p className="text-white/80 text-sm">{media.awards}</p>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-6">
          {/* Series Episode Selector */}
          {isSeries && (
            <div className="bg-white/5 border border-white/10 rounded-2xl p-5 backdrop-blur-sm">
              <h3 className="text-lg font-serif font-semibold text-white mb-4">Episodes</h3>

              {/* Season tabs */}
              <div className="flex gap-1.5 overflow-x-auto scrollbar-hide mb-4 pb-1">
                {Array.from({ length: isNaN(totalSeasons) ? 1 : totalSeasons }).map((_, i) => {
                  const s = String(i + 1);
                  return (
                    <button
                      key={s}
                      onClick={() => { setSeason(s); setEpisode("1"); }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors shrink-0 border ${
                        season === s
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-white/5 text-muted-foreground border-white/10 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      S{s.padStart(2, "0")}
                    </button>
                  );
                })}
              </div>

              {/* Episode grid */}
              <div
                ref={episodeListRef}
                className="grid grid-cols-5 gap-1.5 max-h-52 overflow-y-auto scrollbar-hide"
              >
                {Array.from({ length: episodeCount }).map((_, i) => {
                  const ep = String(i + 1);
                  const isActive = episode === ep;
                  return (
                    <button
                      key={ep}
                      data-active={isActive}
                      onClick={() => setEpisode(ep)}
                      className={`aspect-square rounded-lg text-xs font-semibold transition-colors border ${
                        isActive
                          ? "bg-primary text-primary-foreground border-primary shadow-md shadow-primary/30"
                          : "bg-white/5 text-muted-foreground border-white/10 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      {ep}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Subtitles */}
          <div className="bg-white/5 border border-white/10 rounded-2xl p-6 backdrop-blur-sm">
            <h3 className="text-lg font-serif font-semibold text-white mb-1">
              Subtitles
            </h3>
            <p className="text-xs text-muted-foreground mb-4">
              Upload a .srt file — subtitles appear automatically on Source 1.
            </p>
            <input
              type="file"
              accept=".srt"
              ref={fileInputRef}
              onChange={handleSubtitleUpload}
              className="hidden"
            />

            {!subtitleFileName ? (
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={subtitleLoading}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-white font-medium transition-colors group disabled:opacity-50"
              >
                <Upload size={16} className="text-primary group-hover:-translate-y-0.5 transition-transform" />
                Upload .srt File
              </button>
            ) : subtitleLoading ? (
              <div className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-muted-foreground text-sm">
                <Loader2 size={16} className="animate-spin text-primary" />
                Uploading…
              </div>
            ) : subtitleUrl ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-green-500/10 border border-green-500/20">
                  <CheckCircle size={14} className="text-green-400 shrink-0" />
                  <span className="text-xs text-green-300 font-medium truncate flex-1">{subtitleFileName}</span>
                  <button onClick={clearSubtitle} className="text-muted-foreground hover:text-white transition-colors shrink-0">
                    <X size={14} />
                  </button>
                </div>
                <p className="text-xs text-muted-foreground text-center">
                  Active on <span className="text-primary font-semibold">Source 1</span>.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-xs text-red-400 text-center">{subtitleError}</p>
                <button
                  onClick={() => { setSubtitleFileName(""); fileInputRef.current?.click(); }}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-white font-medium transition-colors"
                >
                  <Upload size={16} className="text-primary" />
                  Try Again
                </button>
              </div>
            )}
          </div>

          {/* Direct Download */}
          <div className="bg-white/5 border border-white/10 rounded-2xl p-6 backdrop-blur-sm">
            <h3 className="text-lg font-serif font-semibold text-white mb-1 flex items-center gap-2">
              <Smartphone size={18} className="text-primary" />
              Direct Download
            </h3>
            <p className="text-xs text-muted-foreground mb-4">
              Direct MP4 — works on iPhone, Samsung, all devices. No torrent client needed.
            </p>
            <a
              href={directDownloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-primary/10 hover:bg-primary/20 border border-primary/30 rounded-xl text-primary font-medium text-sm transition-colors group"
            >
              <ArrowDownToLine size={16} className="group-hover:-translate-y-0.5 transition-transform" />
              {isSeries ? `Download S${season}E${episode} (MP4)` : "Download Movie (MP4)"}
            </a>
          </div>

          {/* Torrent Downloads */}
          <div className="bg-white/5 border border-white/10 rounded-2xl p-6 backdrop-blur-sm">
            <h3 className="text-lg font-serif font-semibold text-white mb-4 flex items-center gap-2">
              <Download size={18} className="text-primary" />
              Torrent Downloads
            </h3>
            {downloadsLoading ? (
              <div className="space-y-2 animate-pulse">
                {[1, 2, 3].map((i) => <div key={i} className="h-12 rounded-xl bg-white/5" />)}
              </div>
            ) : downloads?.available && downloads.links.length > 0 ? (
              <div className="space-y-2">
                {downloads.links.map((link, i) => (
                  <div key={i} className="flex items-center justify-between gap-2 p-3 rounded-xl bg-black/30 border border-white/10 hover:border-primary/30 transition-colors">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="px-2 py-0.5 rounded bg-primary/20 text-primary text-xs font-bold uppercase tracking-wider shrink-0">
                        {link.quality}
                      </span>
                      <span className="text-xs text-muted-foreground truncate">
                        {link.size ?? ""}
                        {link.seeds !== undefined && link.seeds > 0 && (
                          <span className="ml-2 text-green-400/70">{link.seeds} seeds</span>
                        )}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {link.torrentUrl && (
                        <a href={link.torrentUrl} target="_blank" rel="noopener noreferrer"
                          title="Download .torrent"
                          className="p-1.5 rounded-lg bg-white/5 hover:bg-primary/20 hover:text-primary text-muted-foreground transition-colors">
                          <ArrowDownToLine size={14} />
                        </a>
                      )}
                      {link.magnet && (
                        <a href={link.magnet} title="Open magnet"
                          className="p-1.5 rounded-lg bg-white/5 hover:bg-primary/20 hover:text-primary text-muted-foreground transition-colors">
                          <Download size={14} />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
                {downloads.browseUrl && (
                  <a href={downloads.browseUrl} target="_blank" rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 w-full mt-3 px-4 py-2 rounded-xl border border-white/10 text-xs text-muted-foreground hover:text-white hover:border-white/20 transition-colors">
                    <ExternalLink size={12} />
                    Browse more on {downloads.source === "yts" ? "YTS" : "EZTV"}
                  </a>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  {isSeries ? "Select season and episode to find torrent links." : "No torrent links found. Use Direct Download above."}
                </p>
                {downloads?.browseUrl && (
                  <a href={downloads.browseUrl} target="_blank" rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 w-full px-4 py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-sm text-white font-medium transition-colors">
                    <ExternalLink size={14} className="text-primary" />
                    Browse on {downloads?.source === "yts" ? "YTS" : "EZTV"}
                  </a>
                )}
              </div>
            )}
          </div>

          {/* Troubleshoot */}
          <div className="bg-white/5 border border-white/10 rounded-2xl p-6 backdrop-blur-sm">
            <h3 className="text-sm text-muted-foreground uppercase tracking-widest mb-3 font-semibold flex items-center gap-2">
              <RefreshCw size={14} />
              Video not loading?
            </h3>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>Try switching the source above</li>
              <li>Wait a few seconds for the player to initialise</li>
              <li>Some titles may not be available on all sources</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
