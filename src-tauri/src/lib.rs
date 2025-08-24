use tauri_plugin_shell::ShellExt;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let app_handle = app.handle().clone();

            let is_dev: bool = tauri::is_dev();

            let resource_path = if is_dev {
                "../dist/node/index.cjs"
            } else {
                "_up_/dist/node/index.cjs"
            };

            println!("Resolved resource path: {:?}", resource_path);

            tauri::async_runtime::spawn(async move {
                let result = app_handle
                    .shell()
                    .command("node")
                    .args(["--watch", resource_path])
                    .spawn();

                match result {
                    Ok((_rx, _child)) => {
                        // Nothing else to do: Node will keep running
                        // until Tauri quits, then it will be cleaned up.
                    }
                    Err(e) => {
                        eprintln!("Failed to spawn node process: {e}");
                    }
                };
            });

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
