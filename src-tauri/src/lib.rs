use image::{imageops::FilterType, ImageBuffer, Rgba};
use kmeans_colors::{get_kmeans_hamerly, Calculate};
use palette::{IntoColor, Lab, Srgb};
use std::io::Cursor;
use base64::{Engine as _, engine::general_purpose::STANDARD as BASE64};

#[tauri::command]
fn process_crop(
    image_base64: String,
    target_w: u32,
    target_h: u32,
    k: usize,
) -> Result<String, String> {
    // Decode base64
    let header_end = image_base64.find(",").unwrap_or(0);
    let b64_data = if header_end > 0 { &image_base64[header_end + 1..] } else { &image_base64 };
    
    let img_bytes = BASE64.decode(b64_data).map_err(|e| e.to_string())?;
    let img = image::load_from_memory(&img_bytes).map_err(|e| e.to_string())?;
    
    let rgba_img = img.to_rgba8();
    
    // Convert to lab for k-means
    let mut pixels: Vec<Lab> = Vec::new();
    for pixel in rgba_img.pixels() {
        if pixel[3] > 0 { // Ignore transparent pixels for palette generation
            let srgb = Srgb::new(
                pixel[0] as f32 / 255.0,
                pixel[1] as f32 / 255.0,
                pixel[2] as f32 / 255.0,
            ).into_linear();
            pixels.push(srgb.into_color());
        }
    }
    
    if pixels.is_empty() {
        return Ok(image_base64); // return empty
    }

    let max_iter = 20;
    let converge = 0.0025; // standard convergence factor
    let run = get_kmeans_hamerly(
        k, // num_colors (k)
        max_iter,
        converge, // converge factor
        false, // verbose
        &pixels,
        0, // seed
    );

    let kmeans = run.centroids;

    // Downscale
    let scaled = image::imageops::resize(&rgba_img, target_w, target_h, FilterType::Triangle);
    let mut output = ImageBuffer::new(target_w, target_h);

    for (x, y, pixel) in scaled.enumerate_pixels() {
        if pixel[3] == 0 {
            output.put_pixel(x, y, *pixel);
            continue;
        }

        let srgb = Srgb::new(
            pixel[0] as f32 / 255.0,
            pixel[1] as f32 / 255.0,
            pixel[2] as f32 / 255.0,
        ).into_linear();
        let lab: Lab = srgb.into_color();

        // Find nearest centroid
        let mut min_dist = f32::MAX;
        let mut best_centroid = kmeans[0];
        
        for centroid in &kmeans {
            let dist = Lab::difference(&lab, centroid);
            if dist < min_dist {
                min_dist = dist;
                best_centroid = *centroid;
            }
        }

        let out_srgb: Srgb = best_centroid.into_color();
        let r = (out_srgb.red * 255.0).clamp(0.0, 255.0) as u8;
        let g = (out_srgb.green * 255.0).clamp(0.0, 255.0) as u8;
        let b = (out_srgb.blue * 255.0).clamp(0.0, 255.0) as u8;

        output.put_pixel(x, y, Rgba([r, g, b, pixel[3]]));
    }

    let mut buf = Cursor::new(Vec::new());
    output.write_to(&mut buf, image::ImageFormat::Png).map_err(|e| e.to_string())?;
    
    let out_b64 = BASE64.encode(buf.into_inner());
    Ok(format!("data:image/png;base64,{}", out_b64))
}

#[tauri::command]
fn save_skin_to_file(file_path: String, image_base64: String) -> Result<(), String> {
    use std::fs::File;
    use std::io::Write;
    let header_end = image_base64.find(",").unwrap_or(0);
    let b64_data = if header_end > 0 { &image_base64[header_end + 1..] } else { &image_base64 };
    let img_bytes = BASE64.decode(b64_data).map_err(|e| e.to_string())?;

    let mut file = File::create(file_path).map_err(|e| e.to_string())?;
    file.write_all(&img_bytes).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn extract_palette(images_base64: Vec<String>, k: usize) -> Result<Vec<String>, String> {
    let mut pixels: Vec<Lab> = Vec::new();

    for img_b64 in images_base64 {
        let header_end = img_b64.find(",").unwrap_or(0);
        let b64_data = if header_end > 0 { &img_b64[header_end + 1..] } else { &img_b64 };
        
        let img_bytes = BASE64.decode(b64_data).map_err(|e| e.to_string())?;
        let img = image::load_from_memory(&img_bytes).map_err(|e| e.to_string())?;
        let rgba_img = img.to_rgba8();

        for pixel in rgba_img.pixels() {
            if pixel[3] > 0 { // Ignore transparent pixels
                let srgb = Srgb::new(
                    pixel[0] as f32 / 255.0,
                    pixel[1] as f32 / 255.0,
                    pixel[2] as f32 / 255.0,
                ).into_linear();
                pixels.push(srgb.into_color());
            }
        }
    }

    if pixels.is_empty() {
        return Ok(Vec::new());
    }

    let run = get_kmeans_hamerly(k, 20, 0.0025, false, &pixels, 0);
    
    let hex_colors = run.centroids.iter().map(|centroid| {
        let out_srgb: Srgb = (*centroid).into_color();
        let r = (out_srgb.red * 255.0).clamp(0.0, 255.0) as u8;
        let g = (out_srgb.green * 255.0).clamp(0.0, 255.0) as u8;
        let b = (out_srgb.blue * 255.0).clamp(0.0, 255.0) as u8;
        format!("#{:02x}{:02x}{:02x}", r, g, b)
    }).collect();

    Ok(hex_colors)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![process_crop, save_skin_to_file, extract_palette])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
