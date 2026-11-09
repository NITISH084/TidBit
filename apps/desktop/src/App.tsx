import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import "./App.css";

// These interfaces describe the data returned by our Rust structs.

interface FileUsage {
  path: string;
  size_bytes: number;
  allocated_size_bytes: number;
}

interface DirectoryUsage {
  path: string;
  size_bytes: number;
  allocated_size_bytes: number;
}

interface FileTypeUsage {
  extension: string;
  files_count: number;
  size_bytes: number;
  allocated_size_bytes: number;
}

interface ScanReport {
  scan_root: string;
  total_size_bytes: number;
  total_allocated_size_bytes: number;
  files_scanned: number;
  directories_scanned: number;
  largest_files: FileUsage[];
  largest_directories: DirectoryUsage[];
  file_type_breakdown: FileTypeUsage[];
  errors: { path: string; message: string }[];
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;

  const units = ["KB", "MB", "GB", "TB"];
  let size = bytes / 1024;
  let unitIndex = 0;

  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex++;
  }

  return `${size.toFixed(2)} ${units[unitIndex]}`;
}

function App() {
  const [path, setPath] = useState("");
  const [report, setReport] = useState<ScanReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleScan(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!path.trim()) {
      setError("Please enter a directory path.");
      return;
    }

    setLoading(true);
    setError("");
    setReport(null);

    try {
      const result = await invoke<ScanReport>(
        "scan_directory_command",
        { path: path.trim() }
      );

      setReport(result);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="container">
      <header>
        <h1>TidBit</h1>
        <p>Understand what's consuming your storage.</p>
      </header>

      <form onSubmit={handleScan} className="scan-form">
        <input
          type="text"
          value={path}
          onChange={(event) => setPath(event.currentTarget.value)}
          placeholder="Enter a directory path..."
        />

        <button type="submit" disabled={loading}>
          {loading ? "Scanning..." : "Scan"}
        </button>
      </form>

      {error && <p className="error">{error}</p>}

      {report && (
        <section className="results">
          <h2>Storage Overview</h2>
          <p>Scanned: {report.scan_root}</p>

          <div className="stats">
            <div className="stat-card">
              <span>Total logical size</span>
              <strong>{formatSize(report.total_size_bytes)}</strong>
            </div>

            <div className="stat-card">
              <span>Allocated size</span>
              <strong>{formatSize(report.total_allocated_size_bytes)}</strong>
            </div>

            <div className="stat-card">
              <span>Files scanned</span>
              <strong>{report.files_scanned}</strong>
            </div>

            <div className="stat-card">
              <span>Directories scanned</span>
              <strong>{report.directories_scanned}</strong>
            </div>
          </div>

          <h2>Largest Files</h2>
          {report.largest_files.length === 0 ? (
            <p>No files found.</p>
          ) : (
            <ul>
              {report.largest_files.map((file) => (
                <li key={file.path}>
                  <span>{file.path}</span>
                  <strong>{formatSize(file.size_bytes)}</strong>
                </li>
              ))}
            </ul>
          )}

          <h2>Largest Directories</h2>
          {report.largest_directories.length === 0 ? (
            <p>No directories found.</p>
          ) : (
            <ul>
              {report.largest_directories.map((directory) => (
                <li key={directory.path}>
                  <span>{directory.path}</span>
                  <strong>{formatSize(directory.size_bytes)}</strong>
                </li>
              ))}
            </ul>
          )}

          <h2>File Type Breakdown</h2>
          <ul>
            {report.file_type_breakdown.map((type) => (
              <li key={type.extension}>
                <span>
                  {type.extension} ({type.files_count} files)
                </span>
                <strong>{formatSize(type.size_bytes)}</strong>
              </li>
            ))}
          </ul>

          {report.errors.length > 0 && (
            <>
              <h2>Scan Warnings</h2>
              <p>{report.errors.length} items could not be scanned.</p>
            </>
          )}
        </section>
      )}
    </main>
  );
}

export default App;
