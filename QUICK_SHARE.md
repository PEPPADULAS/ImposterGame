# 🚀 Quick Share Guide - Play with Friends NOW!

## Option 1: Deploy Online (Best for Permanent Sharing)

### Render (Free & Recommended) - 5 Minutes Setup
1. **Create GitHub Account** (if you don't have one): [github.com](https://github.com)
2. **Upload Your Code to GitHub**:
   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   # Create new repo on GitHub, then:
   git remote add origin https://github.com/YOUR_USERNAME/imposter-game.git
   git push -u origin main
   ```
3. **Deploy on Render**:
   - Go to [render.com](https://render.com)
   - Sign up with GitHub
   - Click "New +" → "Web Service"
   - Connect your repository
   - Click "Create Web Service" (uses default settings)
   - Wait 2-3 minutes
   - **Copy your URL** (e.g., `https://imposter-game.onrender.com`)
4. **Share the URL** with your friends! 🎉

---

## Option 2: Quick Local Sharing (For Testing)

### Using ngrok (Free, but URL changes each time)

1. **Download ngrok**: [ngrok.com/download](https://ngrok.com/download)
2. **Extract and add to PATH** (or place in project folder)
3. **Start your server**:
   ```bash
   npm start
   ```
4. **In a new terminal, run ngrok**:
   ```bash
   ngrok http 3000
   ```
5. **Copy the HTTPS URL** (e.g., `https://abc123.ngrok.io`)
6. **Share with friends** - they can access your local server!

**Note**: 
- URL changes each time you restart ngrok
- Your computer must stay on
- Good for quick testing, not permanent

---

## Option 3: Railway (Alternative Free Hosting)

1. Go to [railway.app](https://railway.app)
2. Sign up with GitHub
3. Click "New Project" → "Deploy from GitHub repo"
4. Select your repository
5. Railway auto-deploys - share the URL!

---

## Which Should I Choose?

- **Render**: Best for permanent sharing, free tier available
- **Railway**: Simple, auto-detects everything
- **ngrok**: Quick testing, but temporary URLs

**Recommendation**: Use **Render** for a permanent shareable link! 🎯

---

## After Deployment

Once you have your URL (e.g., `https://imposter-game.onrender.com`):

1. ✅ Test it yourself first
2. ✅ Share with friends via:
   - WhatsApp/Telegram
   - Email
   - Social media
   - QR code (generate at [qr-code-generator.com](https://www.qr-code-generator.com))
3. ✅ Play together! 🎮

---

## Troubleshooting

**"Site can't be reached"**
- Wait a few minutes for deployment to complete
- Check if your server is running (for ngrok)

**"Connection failed"**
- Make sure WebSockets are enabled (Render/Railway support this)
- Check browser console for errors

**Need help?** Check [DEPLOYMENT.md](DEPLOYMENT.md) for detailed instructions!

