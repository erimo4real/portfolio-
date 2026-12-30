# 🎨 Personal Portfolio & Content Management System

A modern, full-stack portfolio application with blog, projects showcase, and admin dashboard.

## 🚀 Quick Start

```bash
# Backend
cd backend
npm install
npm start

# Frontend (new terminal)
cd frontend
npm install
npm run dev
```

**Open:** http://localhost:5173  
**Admin:** http://localhost:5173/admin/login  

**Create the first admin** (there is no default login):

```bash
cd backend
cp .env.example .env   # then fill in a strong JWT_SECRET
npm run seed:admin -- you@example.com "a-strong-password"
```

---

## 📚 Documentation

**All documentation is in the `docs/` folder:**

→ **[docs/README.md](docs/README.md)** - Complete documentation index

### Quick Links:
- **Getting Started:** [docs/QUICK_START.md](docs/QUICK_START.md)
- **Setup Guide:** [docs/START_APP.md](docs/START_APP.md)
- **Troubleshooting:** [docs/QUICK_FIX.md](docs/QUICK_FIX.md)
- **Video Guides:** [docs/guides/](docs/guides/)
- **Features:** [docs/FEATURES_ADDED.md](docs/FEATURES_ADDED.md)
- **Deployment:** [docs/DEPLOYMENT_CHECKLIST.md](docs/DEPLOYMENT_CHECKLIST.md)

---

## ✨ Features

- 🎨 Modern, responsive design
- 📝 Blog with video support (YouTube, TikTok, Instagram, etc.)
- 💼 Projects showcase with status badges
- 🛠️ Skills organized by category
- 📧 Contact form with validation
- 🔐 Secure admin dashboard
- 🎭 Animated briefcase login page
- 💬 Testimonials slider
- 📱 Mobile-responsive navigation
- 🌙 Dark mode toggle

**Full list:** [docs/FEATURES_ADDED.md](docs/FEATURES_ADDED.md)

---

## 🛠️ Tech Stack

**Frontend:** React 18, Redux Toolkit, React Router, Vite  
**Backend:** Node.js, Express, MongoDB, JWT  
**Styling:** CSS-in-JS with responsive design

---

## 📹 Adding Videos to Blog

Your blog supports videos from all major platforms:
- ✅ YouTube
- ✅ TikTok
- ✅ Instagram Reels
- ✅ Twitter/X
- ✅ Vimeo
- ✅ Facebook
- ✅ And more!

**Quick Guide:** [docs/guides/QUICK_VIDEO_SETUP.md](docs/guides/QUICK_VIDEO_SETUP.md)

---

## 📁 Project Structure

```
portfolio/
├── backend/          # Express API + MongoDB
├── frontend/         # React application
├── docs/            # All documentation
│   ├── guides/      # Video embedding guides
│   └── *.md         # Setup, features, deployment docs
└── README.md        # This file
```

---

## 🔐 Default Admin Credentials

**Email:** admin@example.com  
**Password:** admin123

⚠️ **Change these after first login!**

---

## 🚀 Deployment

See [docs/DEPLOYMENT_CHECKLIST.md](docs/DEPLOYMENT_CHECKLIST.md) for deployment guide.

---

## 📖 Full Documentation

Browse all documentation: **[docs/](docs/)**

---

## 💡 Need Help?

- **Setup Issues:** [docs/QUICK_FIX.md](docs/QUICK_FIX.md)
- **Video Embedding:** [docs/guides/](docs/guides/)
- **Authentication:** [docs/AUTHENTICATION.md](docs/AUTHENTICATION.md)
- **All Docs:** [docs/README.md](docs/README.md)

---

## 📄 License

This project is for portfolio use.

---

**Built with ❤️ for showcasing your work**
