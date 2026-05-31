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
    palette: Vec<String>,
) -> Result<String, String> {
    // Decode base64
    let header_end = image_base64.find(",").unwrap_or(0);
    let b64_data = if header_end > 0 { &image_base64[header_end + 1..] } else { &image_base64 };
    
    let img_bytes = BASE64.decode(b64_data).map_err(|e| e.to_string())?;
    let img = image::load_from_memory(&img_bytes).map_err(|e| e.to_string())?;
    
    let rgba_img = img.to_rgba8();
    
    let mut palette_labs: Vec<Lab> = Vec::new();
    for hex in palette {
        if hex.len() == 7 && hex.starts_with("#") {
            let r = u8::from_str_radix(&hex[1..3], 16).unwrap_or(0) as f32 / 255.0;
            let g = u8::from_str_radix(&hex[3..5], 16).unwrap_or(0) as f32 / 255.0;
            let b = u8::from_str_radix(&hex[5..7], 16).unwrap_or(0) as f32 / 255.0;
            let srgb = Srgb::new(r, g, b).into_linear();
            palette_labs.push(srgb.into_color());
        }
    }

    if palette_labs.is_empty() {
        return Err("No valid colors in palette".into());
    }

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
        let mut best_centroid = palette_labs[0];
        
        for centroid in &palette_labs {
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
        let mut img = image::load_from_memory(&img_bytes).map_err(|e| e.to_string())?;
        
        // Downsample for faster palette extraction
        if img.width() > 128 || img.height() > 128 {
            img = img.resize(128, 128, FilterType::Triangle);
        }
        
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

fn hex_to_hsl(hex: &str) -> Option<(f32, f32, f32)> {
    if hex.len() != 7 || !hex.starts_with("#") {
        return None;
    }
    let r = u8::from_str_radix(&hex[1..3], 16).ok()? as f32 / 255.0;
    let g = u8::from_str_radix(&hex[3..5], 16).ok()? as f32 / 255.0;
    let b = u8::from_str_radix(&hex[5..7], 16).ok()? as f32 / 255.0;

    let max = r.max(g).max(b);
    let min = r.min(g).min(b);
    let d = max - min;

    let l = (max + min) / 2.0;
    let mut s = 0.0;
    let mut h = 0.0;

    if d > 0.0 {
        s = if l > 0.5 { d / (2.0 - max - min) } else { d / (max + min) };
        if max == r {
            h = (g - b) / d + (if g < b { 6.0 } else { 0.0 });
        } else if max == g {
            h = (b - r) / d + 2.0;
        } else {
            h = (r - g) / d + 4.0;
        }
        h *= 60.0;
    }

    Some((h, s, l))
}

#[derive(serde::Serialize)]
struct DetectedFeatures {
    skin_colors: Vec<String>,
    hair_colors: Vec<String>,
    eye_colors: Vec<String>,
    clothing_colors: Vec<String>,
}

#[tauri::command]
fn detect_character_features(image_base64: String) -> Result<DetectedFeatures, String> {
    let header_end = image_base64.find(",").unwrap_or(0);
    let b64_data = if header_end > 0 { &image_base64[header_end + 1..] } else { &image_base64 };
    
    let img_bytes = BASE64.decode(b64_data).map_err(|e| e.to_string())?;
    let img = image::load_from_memory(&img_bytes).map_err(|e| e.to_string())?;
    
    let mut pixels: Vec<Lab> = Vec::new();
    let rgba_img = img.to_rgba8();

    for pixel in rgba_img.pixels() {
        if pixel[3] > 0 {
            let srgb = Srgb::new(
                pixel[0] as f32 / 255.0,
                pixel[1] as f32 / 255.0,
                pixel[2] as f32 / 255.0,
            ).into_linear();
            pixels.push(srgb.into_color());
        }
    }

    if pixels.is_empty() {
        return Ok(DetectedFeatures {
            skin_colors: Vec::new(),
            hair_colors: Vec::new(),
            eye_colors: Vec::new(),
            clothing_colors: Vec::new(),
        });
    }

    let run = get_kmeans_hamerly(12, 20, 0.0025, false, &pixels, 0);
    
    let mut hex_colors = Vec::new();
    for centroid in &run.centroids {
        let out_srgb: Srgb = (*centroid).into_color();
        let r = (out_srgb.red * 255.0).clamp(0.0, 255.0) as u8;
        let g = (out_srgb.green * 255.0).clamp(0.0, 255.0) as u8;
        let b = (out_srgb.blue * 255.0).clamp(0.0, 255.0) as u8;
        hex_colors.push(format!("#{:02x}{:02x}{:02x}", r, g, b));
    }

    let mut skin_colors = Vec::new();
    let mut hair_colors = Vec::new();
    let mut eye_colors = Vec::new();
    let mut clothing_colors = Vec::new();

    for hex in hex_colors {
        if let Some((hue_deg, sat, lig)) = hex_to_hsl(&hex) {
            let is_skin_hue = hue_deg >= 0.0 && hue_deg <= 35.0 || hue_deg >= 330.0 && hue_deg <= 360.0;
            let is_skin_sat = sat >= 0.12 && sat <= 0.7;
            let is_skin_lig = lig >= 0.35 && lig <= 0.92;

            if is_skin_hue && is_skin_sat && is_skin_lig {
                skin_colors.push(hex.clone());
            } else if sat >= 0.4 && lig >= 0.15 && lig <= 0.85 {
                eye_colors.push(hex.clone());
            } else if lig < 0.25 || (is_skin_hue && lig < 0.4) {
                hair_colors.push(hex.clone());
            } else {
                clothing_colors.push(hex.clone());
            }
        }
    }

    Ok(DetectedFeatures {
        skin_colors,
        hair_colors,
        eye_colors,
        clothing_colors,
    })
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            process_crop,
            save_skin_to_file,
            extract_palette,
            detect_character_features
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
