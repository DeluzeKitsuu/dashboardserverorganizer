<div align="center">
    <img src="./icon.jpg" alt="Off-Site Backup Sync Icon" width="110" height="110" style="border-radius: 18px;" />
  <h1>Dashboard Server Organizer</h1>
  <p>
    A Pterodactyl Blueprint extension that lets users organize servers into <strong>custom color-coded folders</strong> and reorder group priority positions (<strong>Move Up / Move Down</strong>) directly on the main dashboard.
  </p>

  <p>
    <img src="https://img.shields.io/badge/Version-1.0.0-06b6d4?style=for-the-badge" alt="Version 1.0.0" />
    <img src="https://img.shields.io/badge/Blueprint-beta--2026--08-6366f1?style=for-the-badge" alt="Blueprint Target" />
    <img src="https://img.shields.io/badge/License-MIT-10b981?style=for-the-badge" alt="MIT License" />
  </p>
</div>

---

## ✨ Features

- **📁 Custom Color-Coded Server Folders**
  - Group multiple server containers into named folders (e.g., *Production Servers*, *Minecraft Network*, *Discord Bots*) with **8 identity color themes** (`Cyan`, `Emerald`, `Amber`, `Rose`, `Violet`, `Blue`, `Orange`, `Slate`).
- **⬆️ Priority Reordering (Move Up / Move Down)**
  - Shift folder positions up or down with one click so critical and high-priority server groups always stay at the very top of the dashboard.
- **👁️ Collapsible Folders & Folder Focus Mode**
  - Collapse or expand individual folders to save screen space, and toggle **Folder Focus** to automatically hide grouped servers from the default list below to prevent duplicates.
- **🔄 Quick Server Reassignment & Admin Overview**
  - Move servers between folders or unassign them directly from each server row, plus view panel-wide folder usage statistics in the Admin Extension page.

---

## 📋 Requirements

- **Pterodactyl Panel** (`v1.11+`)
- **Blueprint Framework** (`beta-2026-08` or compatible)

---

## 🚀 Installation

1. Download the latest `dashboardserverorganizer.blueprint` file from the [Releases](https://github.com/DeluzeKitsuu/dashboardserverorganizer/releases) page.
2. Upload `dashboardserverorganizer.blueprint` to your Pterodactyl root directory (`/var/www/pterodactyl`).
3. Navigate to your Pterodactyl directory and install the extension using Blueprint:
   ```bash
   cd /var/www/pterodactyl
   blueprint -install dashboardserverorganizer