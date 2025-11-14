# 🚀 Deployment Guide - Imposter Game

This guide will help you deploy the Imposter Game so your friends can play online!

## Quick Options

### Option 1: Render (Recommended - Free & Easy) ⭐
1. Go to [render.com](https://render.com) and sign up (free)
2. Click "New +" → "Web Service"
3. Connect your GitHub repository (or use their Git integration)
4. Configure:
   - **Name**: `imposter-game` (or any name)
   - **Environment**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Plan**: Free
5. Click "Create Web Service"
6. Your game will be live at: `https://your-app-name.onrender.com`

**Note**: Free tier may spin down after inactivity, but it's perfect for sharing with friends!

---

### Option 2: Railway (Free Tier Available)
1. Go to [railway.app](https://railway.app) and sign up
2. Click "New Project" → "Deploy from GitHub repo"
3. Select your repository
4. Railway auto-detects Node.js and deploys
5. Your game will be live at: `https://your-app-name.up.railway.app`

---

### Option 3: Heroku (Free Tier Discontinued, but still works)
1. Install Heroku CLI: [heroku.com](https://devcenter.heroku.com/articles/heroku-cli)
2. Run:
   ```bash
   heroku create your-app-name
   git push heroku main
   ```
3. Your game will be live at: `https://your-app-name.herokuapp.com`

---

### Option 4: Quick Local Sharing (ngrok) - For Testing
1. Install ngrok: [ngrok.com/download](https://ngrok.com/download)
2. Start your server: `npm start`
3. In a new terminal, run: `ngrok http 3000`
4. Share the ngrok URL (e.g., `https://abc123.ngrok.io`) with friends
5. **Note**: Free ngrok URLs change each time you restart

---

## Step-by-Step: Render Deployment (Easiest)

### 1. Prepare Your Code
Make sure your code is in a Git repository:
```bash
git init
git add .
git commit -m "Initial commit"
```

### 2. Push to GitHub
1. Create a new repository on GitHub
2. Push your code:
   ```bash
   git remote add origin https://github.com/yourusername/imposter-game.git
   git branch -M main
   git push -u origin main
   ```

### 3. Deploy on Render
1. Go to [render.com](https://render.com)
2. Sign up with GitHub
3. Click "New +" → "Web Service"
4. Connect your repository
5. Settings:
   - **Name**: `imposter-game`
   - **Region**: Choose closest to you
   - **Branch**: `main`
   - **Root Directory**: (leave empty)
   - **Environment**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Plan**: Free
6. Click "Create Web Service"
7. Wait 2-3 minutes for deployment
8. Copy your live URL and share with friends!

---

## Sharing Your Game

Once deployed, share the URL with your friends:
- **Example**: `https://imposter-game.onrender.com`
- They can open it in any browser
- No installation needed!

---

## Troubleshooting

### Port Issues
The app already uses `process.env.PORT` which works with all hosting services.

### Socket.IO Issues
Make sure your hosting service supports WebSockets (Render, Railway, and Heroku all do).

### Build Fails
- Check that all dependencies are in `package.json`
- Make sure `node_modules` is in `.gitignore`
- Verify `npm start` works locally first

---

## Environment Variables (Optional)

If you need to configure anything, you can add environment variables in your hosting service's dashboard.

---

## Need Help?

- Check the hosting service's documentation
- Make sure your server starts locally with `npm start`
- Verify all files are committed to Git

Happy gaming! 🎮

