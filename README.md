# Minecraft Skin Generator

Welcome to the **Minecraft Skin Generator**, a desktop application built with [Tauri](https://tauri.app/), React, TypeScript, and Rust. This application allows you to map real images onto a 3D Minecraft skin using advanced K-Means color clustering to achieve that authentic pixel-art style!

## Prerequisites

If you are a beginner, don't worry! Here is everything you need to get started.

### 1. Install Node.js
You need Node.js installed to run the frontend (React/Vite). 
- Download and install it from [nodejs.org](https://nodejs.org/).

### 2. Install Rust
You need Rust to compile the backend of the application.
- Install Rust by following the instructions at [rustup.rs](https://rustup.rs/). (On Linux/macOS, run `curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh` in your terminal).

### 3. Install System Dependencies (Linux Only)
If you are on Linux, Tauri requires a few system libraries to create native windows. Open your terminal and run:
```bash
sudo apt-get update
sudo apt-get install -y libwebkit2gtk-4.1-dev build-essential curl wget file libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev libdbus-1-dev pkg-config
```
*(If you are on Windows or macOS, you can skip this step!)*

---

## How to Run the App

Once you have installed the prerequisites, follow these steps to run the application:

1. **Install JavaScript dependencies:**
   Open a terminal in the root folder of this project and run:
   ```bash
   npm install
   ```

2. **Run the application in Development Mode:**
   This command starts both the React frontend and compiles the Rust backend.
   ```bash
   npm run tauri dev
   ```
   *Note: The first time you run this, it will take a few minutes to download and compile the Rust crates. Subsequent runs will be much faster!*

---

## How it Works

- **Frontend (`src/App.tsx`)**: Built with React and pure CSS. It allows you to drag-and-drop an image and crop a specific section. It then sends the cropped image data to Rust. It also uses `skinview3d` to give you a live interactive preview of the 64x64 Minecraft skin.
- **Backend (`src-tauri/src/lib.rs`)**: Built with Rust. It receives the image data, uses K-Means clustering (`kmeans_colors` crate) to reduce the image to a Minecraft-friendly color palette, downscales it to the target pixel size (e.g., 8x8 for a head), and returns the pixelated version back to the frontend.

## Recommended IDE Setup

- [VS Code](https://code.visualstudio.com/) 
- [Tauri Extension](https://marketplace.visualstudio.com/items?itemName=tauri-apps.tauri-vscode)
- [rust-analyzer Extension](https://marketplace.visualstudio.com/items?itemName=rust-lang.rust-analyzer)
