use tidbit_filesystem_core::{scan_directory, ScanReport};

#[tauri::command]
fn scan_directory_command(path: String) -> Result<ScanReport, String> {
    scan_directory(path, 10).map_err(|error| error.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![scan_directory_command])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
