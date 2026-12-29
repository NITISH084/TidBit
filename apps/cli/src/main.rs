use anyhow::{Result, bail};
use std::{env, println};
use tidbit_filesystem_core::{directory_depth, format_size, scan_directory};

fn print_directory_tree(report: &tidbit_filesystem_core::ScanReport) {
    use std::path::PathBuf;

    println!("\n========== DIRECTORY TREE ==========");

    // Combine directories and files into one collection.
    let mut entries: Vec<(PathBuf, u64, bool)> = Vec::new();

    for directory in &report.all_directories {
        entries.push((directory.path.clone(), directory.size_bytes, true));
    }

    for file in &report.all_files {
        entries.push((file.path.clone(), file.size_bytes, false));
    }

    // Sort entries by path.
    entries.sort_by(|a, b| a.0.cmp(&b.0));

    for (index, (path, size, is_directory)) in entries.iter().enumerate() {
        // Skip the root directory because we'll print it separately.
        if path == &report.scan_root {
            continue;
        }

        let depth = directory_depth(&report.scan_root, path);

        let name = path
            .file_name()
            .and_then(|name| name.to_str())
            .unwrap_or(".");

        // Check whether another entry exists under the same parent.
        let is_last = !entries[index + 1..]
            .iter()
            .any(|entry| entry.0.parent() == path.parent());

        let connector = if is_last { "└── " } else { "├── " };

        let suffix = if *is_directory { "/" } else { "" };

        println!(
            "{}{}{}{} - {}",
            "    ".repeat(depth.saturating_sub(1)),
            connector,
            name,
            suffix,
            format_size(*size)
        );
    }

}

fn main() -> Result<()> {
    let mut args = env::args().skip(1);
    let command = args.next().unwrap_or_default();

    if command != "scan" {
        bail!("Usage: tidbit scan <directory>");
    }

    let path = args.next().unwrap_or_else(|| ".".to_string());
    println!("Scanning directory: {}", path);

    let report = scan_directory(path, 10)?;

    print_directory_tree(&report);

    println!("\n========== STORAGE OVERVIEW ==========");
    println!(
        "Total size:                {}",
        format_size(report.total_size_bytes)
    );

    println!(
        "Total allocated size:                {}",
        format_size(report.total_allocated_size_bytes)
    );

    println!("Files scanned:          {}", report.files_scanned);
    println!("Directories scanned:    {}", report.directories_scanned);

    println!("\n========== LARGEST FILES ==========");
    for file in &report.largest_files {
        println!("{} - {}", file.path.display(), format_size(file.size_bytes))
    }

    println!("\n========== LARGEST DIRECTORIES ==========");
    for directory in &report.largest_directories {
        println!(
            "{} - {}",
            directory.path.display(),
            format_size(directory.size_bytes)
        )
    }

    println!("\n========== FILE TYPE BREAKDOWN ==========");

    for file_type in &report.file_type_breakdown {
        println!(
            "{:<18} {:>6} files  {:>12}  (allocated: {})",
            file_type.extension,
            file_type.files_count,
            format_size(file_type.size_bytes),
            format_size(file_type.allocated_size_bytes)
        );
    }

    println!("\nScan errors: {}", report.errors.len());
    println!("======================================\n");
    let json = serde_json::to_string_pretty(&report)?;

    println!("{}", json);

    Ok(())
}
