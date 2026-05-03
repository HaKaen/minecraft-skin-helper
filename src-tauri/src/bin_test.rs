use minecraft_skin_lib;
use std::fs;
use base64::{Engine as _, engine::general_purpose::STANDARD as BASE64};

fn main() {
    let paths = fs::read_dir("../test-pictures").unwrap();
    for path in paths {
        let path = path.unwrap().path();
        println!("Testing image: {:?}", path);
        let img_bytes = fs::read(&path).unwrap();
        let b64 = BASE64.encode(&img_bytes);
        let b64_with_prefix = format!("data:image/png;base64,{}", b64);
        
        let result = minecraft_skin_lib::process_crop(b64_with_prefix, 64, 64, 16);
        match result {
            Ok(_) => println!("Success!"),
            Err(e) => println!("Error: {}", e),
        }
    }
}
