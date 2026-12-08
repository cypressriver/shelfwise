# ShelfWise

Keep track of what's in every fridge and freezer, at every place you have one. Add food by photo, by typing, or a whole shopping trip at once. Mark things as used, see what to use soon, and get meal ideas from what you already have.

It's a web app you install on your phone's home screen. It works on iPhone and Android, with no app store needed.

## What it costs

| Piece | Service | Cost |
|---|---|---|
| Database, sign-in, photo storage | Supabase free plan | $0 |
| Hosting the app | GitHub Pages | $0 |
| AI photo scanning and meal ideas (optional) | Anthropic API, Claude Haiku | About a fraction of a cent per photo or meal request. $5 of credit lasts a typical household months. |

To keep costs predictable, each person can make 40 AI requests a day. You can change this (step 3).

The free Supabase plan pauses a project after a week with no activity. Normal use keeps it awake. If it ever pauses, open your Supabase dashboard and click Restore.

## Setup (about 15 minutes)

### 1. Set up the database

1. Open your project at [supabase.com/dashboard](https://supabase.com/dashboard). If you need one, click **New project**. Any name and region near you is fine.
2. Go to **SQL Editor**, click **New query**, paste everything in `supabase/schema.sql`, and click **Run**. You should see "Success".
3. Click **New query** again, paste everything in `supabase/update-2-sharing-and-photo-map.sql`, and click **Run**. This adds sharing, pantries and buttons on photos.
4. Go to **Authentication** > **Sign In / Providers** > **Email**, turn **off** "Confirm email", and save.
   The app uses usernames, not real email addresses, so no confirmation emails can be delivered.

### 2. Connect the app to your project

1. In Supabase, go to **Project Settings** > **API Keys** (on some projects, **Data API**).
2. Copy your **Project URL** and your **anon** (or **publishable**) key.
3. Open `config.js` and paste them in place of the placeholders.

That key is meant to be public. Row level security in the database makes sure each person can only see their own data.

### 3. Turn on the AI features (optional)

Skip this to run without AI. Typing items, lists, shopping trips and everything else still work.

1. Create an API key at [console.anthropic.com](https://console.anthropic.com) and add a little credit under Billing (for example $5).
2. In Supabase, go to **Edge Functions**, click **Deploy a new function** > **Via Editor**.
3. Name it exactly `ai`, replace the sample code with everything in `supabase/functions/ai/index.ts`, and click **Deploy**.
4. Go to **Edge Functions** > **Secrets** and add:
   - `ANTHROPIC_API_KEY` = your key from step 1
   - Optional: `AI_DAILY_LIMIT` = requests per person per day (default 40)

### 4. Put it online with GitHub Pages

1. On GitHub, click **New repository**, name it `shelfwise`, make it **Public** (free Pages hosting needs a public repo on free plans), and create it.
2. Click **uploading an existing file**, drag in every file and folder from this project (including `config.js`), and commit.
3. Go to the repo's **Settings** > **Pages**. Under "Build and deployment", choose **Deploy from a branch**, pick **main** and **/ (root)**, and save.
4. After a minute or two your app is live at `https://YOUR-GITHUB-NAME.github.io/shelfwise/`.

Making the code public is safe: there are no secrets in these files. The AI key lives only in Supabase.

### 5. Install it on your phone

- **iPhone:** open the link in Safari, tap **Share**, then **Add to Home Screen**.
- **Android:** open the link in Chrome, tap the **⋮** menu, then **Install app** (or **Add to Home screen**).

Then create your account in the app. Everyone in your home can create their own account, and each person's data stays private.

## Using it

- **Places:** your account starts with "Home", a kitchen fridge and a freezer. Tap the place name at the top to switch places, add one (like a cabin), or add a photo of it.
- **Fridges, freezers and pantries:** tap **Add** to add one. Open it and tap **⋯** to rename it, move it to another place, or add a photo, so you can tell several apart at a glance.
- **Your kitchen as the home screen:** add a photo of a place (tap the place name, then the edit button). Tap **Pin your storage on this photo**, choose a fridge, freezer or pantry, and tap where it is in the picture. From then on, tap its button on the photo to open it. Tap **Move buttons** to change them.
- **Sharing a place:** the owner taps the place name, then the edit button next to it, and adds someone by their ShelfWise username (they need an account first). Everyone in a shared place sees and updates the same food. People can be removed by the owner, or leave on their own. Shopping lists stay personal.
- **Adding food:** take a photo of a shelf, or type items like `2 lb chicken` or `milk x2`. Check the list, then save it all at once.
- **Shopping trip:** check items off your shopping list in the store. At home, open **Log a shopping trip**, tap **From my list**, scan the receipt, choose where each item goes, and save everything in one tap.
- **Using food:** tap any item to mark some or all of it as used, record that you threw it out, move it, or edit it (including a use-by date).
- **Use soon:** items are flagged by their use-by date if you set one. Otherwise they're flagged by how long they've been stored: about 2 days for raw meat or fish in a fridge, 4 days for produce, dairy and leftovers, 2 weeks for other fridge food, and 3 months in a freezer.
- **Meals:** get three ideas from what you have, with steps. Missing ingredients can go straight to your shopping list.

## Good to know

- **Forgotten passwords:** there's no email, so a password can't be reset from the app. In Supabase, go to **Authentication** > **Users** to delete that account, then sign up again. Deleting an account also deletes its data.
- **Photos** are shrunk on the phone before upload (about 100 KB each) to keep storage and AI costs low. They're stored privately, and only the person who added them can see them.
- **Updating the app:** upload the changed files to your GitHub repo. Phones pick up the new version the next time the app opens.
- **Updating the AI function:** if `supabase/functions/ai/index.ts` changes, open the `ai` function in Supabase > Edge Functions, replace its code, and deploy again.

## Files

| File | What it does |
|---|---|
| `index.html`, `styles.css`, `app.js` | The app |
| `config.js` | Your Supabase address and key |
| `manifest.webmanifest`, `sw.js`, `icons/` | Lets it install on your home screen and open quickly |
| `supabase/schema.sql` | Database tables, privacy rules and photo storage |
| `supabase/update-2-sharing-and-photo-map.sql` | Sharing places, pantries and buttons on photos |
| `supabase/functions/ai/index.ts` | The AI function for photos, receipts and meal ideas |
