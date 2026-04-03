# Access-Ease

A Chrome extension designed to make web browsing more accessible and distraction-free, with built-in reading tools, content filtering, and gamified learning features.

## Getting Started

### Prerequisites

- **Node.js** (v18 or higher) - [Download here](https://nodejs.org/)
- **pnpm** package manager - Install with: `npm install -g pnpm`
- **Google Chrome** browser

### Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/KDesai224/Access-Ease.git
   cd Access-Ease
   ```

2. **Install dependencies:**
   ```bash
   pnpm install
   ```

3. **Run the development server (Next.js web app):**
   ```bash
   pnpm dev
   ```
   The web app will be available at `http://localhost:3000`

### Loading the Chrome Extension

1. Open `chrome://extensions` in Google Chrome
2. Turn on **Developer mode** (toggle in top-right corner)
3. Click **Load unpacked**
4. Navigate to the `Access-Ease/extension` folder and select it
5. The **Access-Ease** extension should now appear in your extensions list

### Testing the Extension

1. Navigate to any website (articles, news sites, YouTube, etc.)
2. Click the **Access-Ease** extension icon in your toolbar
3. Click **Enable on this page** to activate features
4. Test the available features:
   - **Reading tools** (ruler, focus mode)
   - **Content filtering** (ads, distractions)
   - **Gamified learning** (inline quizzes, rewards)

### Reloading After Code Changes

1. Navigate to `chrome://extensions`
2. Find **Access-Ease** and click the **Reload** button
3. Refresh the webpage to see your changes

## Project Structure

- `/app` - Next.js web application (UI and main dashboard)
- `/components` - React components for the web interface
- `/extension` - Chrome extension files (content scripts, background service worker)
- `/api` - Backend API server
- `/hooks` - Custom React hooks
- `/lib` - Utility functions

## Support

For issues or questions, please refer to the GitHub repository or contact the development team.