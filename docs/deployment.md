# Deployment Guide (GitHub + Supabase + Render + Vercel)

Follow these steps to push to GitHub and deploy the full stack for free on Supabase, Render, and Vercel.

## Step 1: Push Project to GitHub
Run these commands inside `Quick-Commerce-Platform` (not your home directory):

```powershell
cd C:\Users\ayush\OneDrive\Desktop\Quick-Commerce-Platform
git init
git add .
git commit -m "feat: complete QuickBasket price comparison and multi-vendor marketplace"
git branch -M main
git remote add origin https://github.com/<YOUR_USERNAME>/<YOUR_REPO_NAME>.git
git push -u origin main
```

> Ensure `.env` is NOT committed (it is already listed in `.gitignore`).

## Step 2: Create PostgreSQL Database on Supabase
1. Sign in at [supabase.com](https://supabase.com) and create a new project.
2. Click **Connect** → choose **Session Pooler** (port `5432`, IPv4 compatible) or **Direct Connection**.
3. Copy the URI and ensure it includes `?sslmode=require`, for example:
   `postgresql+psycopg://postgres.<project-ref>:<DB_PASSWORD>@aws-0-<region>.pooler.supabase.com:5432/postgres?sslmode=require`

## Step 3: Deploy FastAPI Backend on Render
1. Go to [render.com](https://render.com) → **New +** → **Web Service** (or **Blueprint** using `render.yaml`).
2. Connect your GitHub repository.
3. Configure:
   - **Root Directory:** `backend`
   - **Runtime:** `Python 3`
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:** `alembic upgrade head && python -m app.seed && uvicorn app.main:app --host 0.0.0.0 --port $PORT`
   - **Health Check Path:** `/api/v1/health`
4. Add Environment Variables:
   - `DATABASE_URL`: your Supabase URI from Step 2
   - `JWT_SECRET`: a strong 32+ character random string
   - `CORS_ORIGINS`: `https://<your-vercel-domain>.vercel.app` (update after Step 4!)
   - `ENVIRONMENT`: `production`
5. Deploy and copy your Render URL (e.g., `https://quickbasket-api.onrender.com`).
   - Verify `https://quickbasket-api.onrender.com/api/v1/health` returns `{"status":"ok","database":"connected"}`.

## Step 4: Deploy React Frontend on Vercel
1. Go to [vercel.com](https://vercel.com) → **Add New Project** → import your GitHub repository.
2. Configure:
   - **Root Directory:** `frontend`
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Add Environment Variable:
   - `VITE_API_BASE_URL`: `https://quickbasket-api.onrender.com/api/v1`
4. Deploy! (`frontend/vercel.json` automatically handles React Router refreshes.)
5. Copy your live Vercel URL (e.g., `https://quickbasket.vercel.app`) and paste it into `CORS_ORIGINS` on Render (then redeploy/save Render env).
