# IronPulse — AI Gym Coach & Workout Tracker

A mobile-first dark-mode workout tracker and AI gym coach powered by the `free-exercise-db` catalog and Gemini Flash, with optional per-user Google Sheets database sync via Google Apps Script.

## Self-Hosting & Bring-Your-Own-Key Deployment

Each user can deploy and run their own independent instance so they use their own Gemini API key and their own Google Sheet:

### Option 1: Remix / Import in Google AI Studio
1. Export or push this project to your own GitHub repository.
2. Import the repository into your own Google AI Studio workspace.
3. Add your own `GEMINI_API_KEY` in **Settings > Secrets**.
4. Connect your own Google Sheet inside the app via **Sheets & Backup**.

### Option 2: Deploy to Cloud Run, Render, Railway, or Any Node.js Host
1. Clone the repository and install dependencies:
   ```bash
   npm install
   ```
2. Build the frontend bundle:
   ```bash
   npm run build
   ```
3. Configure environment variables on your hosting provider:
   - `NODE_ENV=production`
   - `GEMINI_API_KEY=<your_gemini_api_key>`
4. Start the server:
   ```bash
   npm start
   ```
5. Open the deployed URL on your phone, tap **Sheets & Backup**, copy the included Google Apps Script into your own Google Sheet (`Extensions → Apps Script`), deploy it as a Web App (`Execute as: Me`, `Access: Anyone`), and paste the `/exec` URL to sync your workouts.
