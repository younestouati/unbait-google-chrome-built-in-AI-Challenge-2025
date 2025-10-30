# Unbait Browser Extension

**Stop the clickbait. Read the news.**

Unbait is a Chrome extension that automatically replaces sensational, clickbait headlines on news websites with calm, clear, factual alternatives — powered entirely by AI running locally in your browser.

<br>

![Unbait in action](images/unbait-applied-to-dailybait.com.png)

## What It Does

Tired of headlines like "You Won't Believe What Happened Next!" or "This One Weird Trick..."? Unbait fixes that.

When you enable Unbait on a news website, it:
1. **Detects article links** on the page as you browse
2. **Fetches the full article content** in the background
3. **Generates a clear, factual headline** using Google Chrome's built-in AI
4. **Replaces the original headline** seamlessly in the page
5. **Lets you toggle** between the AI and original headline anytime

The result? You can browse news sites and actually understand what articles are about before clicking — no more mystery, no more manipulation, just clear information.

## Key Features

### 🤖 **100% Local AI Processing**
- Uses Chrome's built-in AI (Gemini Nano model)
- No data sent to external servers
- Completely private — your browsing stays on your device

### 🎯 **Smart & Selective**
- Enable/disable per website (not all sites need it!)
- Only processes article links, ignores navigation, ads, etc.
- Automatically detects article content vs. video pages, galleries, etc.

### ⚡ **Seamless Experience**
- Headlines are ready when you need them — articles are processed in the background before you even visit the page
- Updates happen automatically as you browse
- Works continuously in the background
- Preserves original page styling and layout (even for complex tabloid-style headlines with multiple font sizes and colors)
- Toggle button lets you see the original headline anytime

### 🎨 **Customizable**
- Adjustable headline length (short, medium, long, extra-long)
- Custom AI prompts for different tones/styles
- Per-domain settings
- Preview changes before applying

## How It Works

Unbait is built on four core components that work together to transform clickbait into clarity:

### 1. **Smart Article Detection**
The content and background scripts scan web pages for article links using heuristics:
- Analyzes URL patterns and page structure to identify article links
- Background script periodically scans enabled sites, processing articles before you visit them
- Content script detects client-side rendered headlines for instant processing
- Intelligent priority system ensures links on currently active tabs get processed first

### 2. **Intelligent Content Extraction**
The background service worker fetches and processes articles:
- Uses Mozilla's Readability library
- Cross references article pages to eliminate common, non-article content, for improved article extraction
- Extracts clean article text, stripping ads and clutter
- Detects article type (text vs. video/gallery/live updates)
- Filters out paywalled or inaccessible content

### 3. **On-Device AI Generation**
Chrome's built-in AI generates better headlines:
- Runs the Gemini Nano model locally in your browser
- Summarizes articles into clear, factual headlines
- Follows customizable prompts (default: "Make headlines factual and non-sensational")
- Processes multiple headline lengths for different contexts

### 4. **Seamless DOM Injection**
The content script replaces headlines intelligently:
- Preserves original fonts, colors, and styling
- Adapts to complex headline structures (multiple text nodes, mixed formatting)
- Uses binary search font-fitting to match available space
- Adds a subtle toggle icon for accessing the original headline

### Architecture Overview

```
┌─────────────────────────────────────────────────────────┐
│  News Website (DOM)                                     │
│  ┌──────────────────────────────────────────────────┐  │
│  │  Content Script                                   │  │
│  │  • Detects article links                          │  │
│  │  • Injects AI headlines                           │  │
│  │  • Handles user interactions                      │  │
│  └────────────┬─────────────────────────────────────┘  │
└───────────────┼─────────────────────────────────────────┘
                │ chrome.runtime.sendMessage()
                │
┌───────────────▼─────────────────────────────────────────┐
│  Service Worker (Background Script)                     │
│  ┌──────────────────────────────────────────────────┐  │
│  │  Domain Manager                                   │  │
│  │  • Manages enabled domains                        │  │
│  │  • Coordinates processing pipeline                │  │
│  └────────────┬─────────────────────────────────────┘  │
│               │                                          │
│  ┌────────────▼─────────────────────────────────────┐  │
│  │  Article Extraction Pipeline                      │  │
│  │  • Fetches article HTML                           │  │
│  │  • Extracts content with Readability              │  │
│  │  • Filters and validates articles                 │  │
│  └────────────┬─────────────────────────────────────┘  │
│               │                                          │
│  ┌────────────▼─────────────────────────────────────┐  │
│  │  AI Headline Generator (Chrome AI)                │  │
│  │  • Summarizes articles with Gemini Nano           │  │
│  │  • Applies custom prompts                         │  │
│  │  • Manages multiple length variants               │  │
│  └────────────┬─────────────────────────────────────┘  │
│               │                                          │
│  ┌────────────▼─────────────────────────────────────┐  │
│  │  Chrome Storage                                   │  │
│  │  • Caches processed headlines                     │  │
│  │  • Stores domain settings                         │  │
│  │  • Enables cross-tab synchronization              │  │
│  └──────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────┘
                │
┌───────────────▼─────────────────────────────────────────┐
│  Side Panel (React UI)                                  │
│  • Enable/disable domains                               │
│  • Configure headline settings                          │
│  • Preview changes                                      │
│  • View FAQ and warnings                                │
└─────────────────────────────────────────────────────────┘
```

## Why Unbait?

### The Problem
Modern news websites increasingly rely on clickbait headlines to drive engagement. These headlines obscure what articles are actually about, creating anxiety and FOMO with phrases like "You won't believe..." They waste your time with misleading promises and manipulate emotions rather than inform.

### The Solution
Unbait gives you back control over your news consumption. You can **see what articles are actually about** before clicking, **make informed decisions** about what to read, **reduce anxiety** from sensationalized headlines, and **browse more efficiently** by understanding content at a glance.

### Privacy First
Unlike AI services that require sending your data to the cloud, Unbait runs **everything locally** using Chrome's built-in AI. There are **no external API calls** for headline generation, **no tracking** of your browsing data, and **no accounts** to create — just install and use.

## Requirements

### System Requirements

#### Node.js & npm
- **Node.js**: Version 18.x or 20.x (tested with v20.8.1)
- **npm**: Version 8.x or higher (tested with v10.8.2)

You can check your versions:
```bash
node --version
npm --version
```

#### Operating System
- **macOS**: 10.15 (Catalina) or later
- **Windows**: Windows 10 or later with WSL2 recommended for bash script support
- **Linux**: Any modern distribution with bash support

#### Shell
- **bash**: Required for running the build script (`build.sh`)
- On Windows, use WSL2, Git Bash, or modify `build.sh` commands to PowerShell

### Browser Requirements

#### Chrome Browser
- **Version**: Chrome 138 or later
- **Required Features**:
  - Chrome Built-in AI (Summarizer API)
  - Manifest V3 support
  - Side Panel API support


## Installation

### 1. Clone the Repository
```bash
git clone https://github.com/younestouati/unbait-google-chrome-built-in-AI-Challenge-2025.git
cd unbait-google-chrome-built-in-AI-Challenge-2025
```

### 2. Install Dependencies
```bash
npm install
```

This will install all required dependencies from `package.json`.

### 3. Build the Extension
```bash
npm run build
```

This command:
1. Runs `build.sh` which compiles all TypeScript with Vite (3 separate configs)
2. Copies manifest and locale files to `dist/`
3. Creates `extension.zip` for distribution

**Build outputs**:
- `dist/` - Unpacked extension directory
- `extension.zip` - Packaged extension ready for Chrome Web Store

### Loading Unpacked Extension

1. Build the extension: `npm run build`
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable "Developer mode" (toggle in top-right)
4. Click "Load unpacked"
5. Select the `dist/` folder from this project

The extension will now be loaded and ready to use.

## Key Dependencies

### Runtime Dependencies
- **@mozilla/readability** - Article content extraction
- **async-mutex** - Thread-safe storage operations
- **bottleneck** - Rate limiting for HTTP requests
- **htmlparser2** - HTML parsing
- **linkedom** - Lightweight DOM implementation
- **react** & **react-dom** - UI framework for side panel

### Development Dependencies
- **vite** - Build tool
- **typescript** - Type checking
- **eslint** - Code linting
- **copyfiles** - File copying utility
- **zip-a-folder** - Extension packaging

## Build Process Details

The build uses three separate Vite configurations:

1. **vite.config.index.ts** - Side panel UI (React app)
   - Entry: `index.html`
   - Output: `dist/index/`

2. **vite.config.background.ts** - Background service worker
   - Entry: `src/background-script/index.ts`
   - Output: `dist/background/`

3. **vite.config.content.ts** - Content scripts
   - Entry: `src/content-script/content.ts`
   - Output: `dist/content/`

The `build.sh` script then:
- Moves all built files to the root of `dist/`
- Removes subdirectories for clean structure
- Copies manifest.json and _locales/ to `dist/`
- Creates `extension.zip` for distribution

## Troubleshooting

### Build fails with "command not found: vite"
Make sure you've run `npm install` to install all dependencies.

### Build script fails on Windows
- Use WSL2, Git Bash, or modify `build.sh` to use PowerShell commands
- Alternatively, run the commands manually:
  ```bash
  rm -r dist
  vite build --config vite.config.index.ts
  vite build --config vite.config.background.ts
  vite build --config vite.config.content.ts
  # Then move files and run copy commands
  ```

### Extension doesn't load in Chrome
- Ensure you're using Chrome 138+
- Look for errors in `chrome://extensions/` with Developer mode enabled


## Contributing
This is a hackathon project. Feel free to fork and experiment!

## License

MIT License - see [LICENSE](LICENSE) file for details

## Credits

Built using:
- Chrome's Built-in AI APIs (Summarizer API)
- Mozilla's Readability library for article extraction
- React for the UI
- Vite for building
