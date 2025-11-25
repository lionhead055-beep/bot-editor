# Bot Editor Website

A Discord OAuth-based web interface for editing the Tung Bot code and configurations, with a beautiful dark theme and tabbed settings interface.

## Local Development

1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env` and fill in your values
3. Start the server: `npm start`
4. Open http://localhost:3001 in your browser
5. Login with Discord and invite the bot to access the dashboard

## Deployment to Railway

### 1. Create Railway Account
- Go to [Railway.app](https://railway.app) and sign up/login

### 2. Deploy from GitHub
- Push this code to a GitHub repository
- Connect your GitHub account to Railway
- Create a new project and select your repository

### 3. Set Environment Variables
In Railway dashboard, go to your project → Variables and add:

```
BOT_TOKEN=your_bot_token_here
CLIENT_ID=your_client_id_here
CLIENT_SECRET=your_client_secret_here
GUILD_ID=your_guild_id_here
SESSION_SECRET=your_random_session_secret_here
REDIRECT_URI=https://your-app-name.railway.app/auth/discord/callback
```

### 4. Update Discord App
In Discord Developer Portal:
- Add your Railway URL to OAuth2 Redirects: `https://your-app-name.railway.app/auth/discord/callback`

### 5. Deploy
Railway will automatically deploy when you push to main branch.

## Features

- 🔐 Discord OAuth authentication
- 🤖 Bot invite verification
- 🌙 Dark theme with grey/white/dark grey colors
- 📑 Tabbed settings interface (General, Logs, Tickets, Roles)
- 📋 Real-time channel selection dropdowns
- ⚡ Rate limiting protection with caching
- 💫 Smooth animations and glow effects
- 📝 Edit bot code (index.js)
- ⚙️ Edit configuration files (JSON)
- 💾 Save changes directly to files

## Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `BOT_TOKEN` | Your Discord bot token | Yes |
| `CLIENT_ID` | Discord application client ID | Yes |
| `CLIENT_SECRET` | Discord application client secret | Yes |
| `GUILD_ID` | Your Discord server ID | Yes |
| `SESSION_SECRET` | Random string for session security | Yes |
| `REDIRECT_URI` | OAuth redirect URL (Railway URL + /auth/discord/callback) | Yes |
| `PORT` | Server port (auto-set by Railway) | No |

## Security Notes

- Never commit `.env` file to version control
- Use strong, random SESSION_SECRET
- Ensure Discord app has correct redirect URIs
- Bot must be invited to server with proper permissions