# 🚀 Git Push Instructions

Your code is already committed locally! Now follow these steps to push to GitHub:

## Step 1: Create GitHub Repository

1. Go to [github.com](https://github.com) and sign in (or create account)
2. Click the **"+"** icon in top right → **"New repository"**
3. Fill in:
   - **Repository name**: `imposter-game` (or any name you like)
   - **Description**: "Social deduction game - find the imposter!"
   - **Visibility**: Choose Public or Private
   - **DO NOT** check "Initialize with README" (we already have files)
4. Click **"Create repository"**

## Step 2: Copy Your Repository URL

After creating, GitHub will show you a page with commands. Copy the repository URL:
- It will look like: `https://github.com/YOUR_USERNAME/imposter-game.git`
- Or SSH: `git@github.com:YOUR_USERNAME/imposter-game.git`

## Step 3: Add Remote and Push

Run these commands (replace YOUR_USERNAME with your GitHub username):

```bash
git remote add origin https://github.com/YOUR_USERNAME/imposter-game.git
git branch -M main
git push -u origin main
```

**That's it!** Your code is now on GitHub! 🎉

---

## Quick Commands Reference

```bash
# Check status
git status

# See your commits
git log

# Push updates later
git add .
git commit -m "Your commit message"
git push
```

---

## Troubleshooting

**"remote origin already exists"**
- Run: `git remote remove origin`
- Then add it again with the correct URL

**"Authentication failed"**
- Use GitHub Personal Access Token instead of password
- Or use SSH keys
- Or use GitHub Desktop app

**Need help?** Check GitHub's documentation or use GitHub Desktop for easier GUI-based pushing.

