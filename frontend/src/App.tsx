import { useMemo, useState } from "react";
import type { ChangeEvent } from "react";
import "./App.css";

type PathSegment = {
  id: number;
  d: string;
  length?: number | null;
  bbox?: [number, number, number, number] | null;
};

type SequenceMeta = {
  paths: number;
  totalLength?: number;
  source?: string;
  viewBox?: string;
  bounds?: { minX: number; maxX: number; minY: number; maxY: number };
};

type SequencePayload = {
  meta: SequenceMeta;
  paths: PathSegment[];
};

// Recreate the component cleanly with upload + animation controls.

function App() {
  const [sequence, setSequence] = useState<SequencePayload | null>(null);
  const [status, setStatus] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [playToken, setPlayToken] = useState(0);
  const [totalDuration, setTotalDuration] = useState<number>(5);

  const API_BASE = import.meta.env.VITE_API_BASE ?? "";

  const viewBox = useMemo(() => {
    if (!sequence?.meta) return "0 0 800 600";
    if (sequence.meta.viewBox) return sequence.meta.viewBox;
    const bounds = sequence.meta.bounds;
    if (!bounds) return "0 0 800 600";
    const padding = 10;
    const width = bounds.maxX - bounds.minX || 100;
    const height = bounds.maxY - bounds.minY || 100;
    return `${bounds.minX - padding} ${bounds.minY - padding} ${
      width + padding * 2
    } ${height + padding * 2}`;
  }, [sequence]);

  const readJsonPayload = async <T,>(response: Response): Promise<T> => {
    const text = await response.text();
    if (!text) throw new Error("API responded with an empty body.");
    try {
      return JSON.parse(text) as T;
    } catch (err) {
      console.error("Failed to parse JSON payload:", text, err);
      throw new Error("API returned a non-JSON response.");
    }
  };

  const handleFileInput = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    await uploadFile(file);
  };

  const uploadFile = async (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    setIsLoading(true);
    setStatus("Optimizing with vpype…");
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/api/optimize`, {
        method: "POST",
        body: formData,
      });
      const parsed = await readJsonPayload<SequencePayload>(res);
      if (!res.ok) {
        const parsedAny = parsed as unknown as Record<string, unknown>;
        const detail =
          (parsedAny.detail as string) ?? (parsedAny.error as string);
        throw new Error(detail || "Optimization failed.");
      }
      setSequence(parsed);
      setPlayToken((t) => t + 1);
      setStatus(`Optimized ${parsed.meta.paths} paths.`);
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : String(err));
      setStatus("Upload failed.");
    } finally {
      setIsLoading(false);
    }
  };

  const replayPaths = () => {
    if (!sequence?.paths?.length) return;
    setPlayToken((t) => t + 1);
  };

  const handleTotalDurationChange = (value: number) => {
    setTotalDuration(value);
    setPlayToken((t) => t + 1);
  };

  return (
    <div className="app-shell">
      <header>
        <div>
          <p className="eyebrow">Plotter Pre-flight Visualizer</p>
          <h1>See vpype&apos;s route optimization in action</h1>
          <p className="lede">
            Upload an SVG to preview optimized stroke order.
          </p>
        </div>
        <div className="header-actions">
          <label className="primary upload">
            <input
              type="file"
              accept=".svg,image/svg+xml"
              onChange={handleFileInput}
              disabled={isLoading}
            />
            {isLoading ? "Processing…" : "Upload SVG"}
          </label>
        </div>
      </header>

      <section className="grid">
        <div className="panel">
          <h2>Optimization status</h2>
          <p className="status">{status || "Awaiting SVG input."}</p>
          {error && <p className="error-text">⚠️ {error}</p>}

          {sequence?.meta && (
            <dl className="meta-grid">
              <div>
                <dt>Total paths</dt>
                <dd>{sequence.meta.paths}</dd>
              </div>
              <div>
                <dt>Total length</dt>
                <dd>{sequence.meta.totalLength?.toFixed(2) ?? "—"}</dd>
              </div>
              <div>
                <dt>Source</dt>
                <dd>{sequence.meta.source ?? "vpype"}</dd>
              </div>
            </dl>
          )}

          <div className="upload-box">
            <p>Select an SVG to visualize the optimized pen travel.</p>
            <label className="primary upload inline">
              <input
                type="file"
                accept=".svg,image/svg+xml"
                onChange={handleFileInput}
                disabled={isLoading}
              />
              Choose file
            </label>
          </div>

          {sequence?.paths && (
            <div className="path-list">
              <h3>Stroke order</h3>
              <ol>
                {sequence.paths.map((path) => (
                  <li key={path.id}>
                    <span>#{path.id}</span>
                    <span>
                      {path.length ? `${path.length.toFixed(2)} units` : "—"}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>

        <div className="panel">
          <div className="panel-header">
            <h2>Optimized preview</h2>
            <div className="preview-controls">
              <label className="control-label">Duration</label>
              <input
                type="range"
                min={1}
                max={10}
                step={0.1}
                value={totalDuration}
                onChange={(e) =>
                  handleTotalDurationChange(Number(e.target.value))
                }
                disabled={!sequence?.paths || isLoading}
              />
              <output className="control-value">
                {totalDuration.toFixed(1)}s
              </output>
              <button
                className="ghost"
                onClick={replayPaths}
                disabled={!sequence?.paths || isLoading}
              >
                Replay
              </button>
            </div>
          </div>
          <div className="canvas">
            {sequence?.paths ? (
              (() => {
                const lengths = sequence.paths.map((p) =>
                  Math.max(p.length ?? 0, 1)
                );
                const totalLen = lengths.reduce((a, b) => a + b, 0) || 1;
                const durations = lengths.map(
                  (len) => (len / totalLen) * totalDuration
                );
                const delays: number[] = [];
                durations.reduce((acc, cur) => {
                  delays.push(acc);
                  return acc + cur;
                }, 0);

                const rules = sequence.paths
                  .map((path, idx) => {
                    const dash = Math.max(path.length ?? 0, 1);
                    const dur = durations[idx];
                    const del = delays[idx] ?? 0;
                    return `
                      .run-${playToken} .path-${idx} {
                        --dash: ${dash};
                        stroke-dasharray: ${dash};
                        stroke-dashoffset: var(--dash);
                        animation-delay: ${del}s;
                        animation-duration: ${dur}s;
                      }
                    `;
                  })
                  .join("\n");

                return (
                  <div className={`run-${playToken} preview-svg`}>
                    <style>{rules}</style>
                    <svg viewBox={viewBox} preserveAspectRatio="xMidYMid meet">
                      {sequence.paths.map((path, idx) => (
                        <path
                          key={`${path.id}-${playToken}`}
                          d={path.d}
                          className={`plot-path path-${idx}`}
                        />
                      ))}
                    </svg>
                  </div>
                );
              })()
            ) : (
              <p className="placeholder">
                Upload an SVG to see the optimized pen travel.
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

export default App;
