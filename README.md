# Post Queue

![Post Queue on a phone: Today, Calendar and Queue screens with sample data](docs/screenshot.png)

A small app for people who post short videos to more than one place. It keeps track of what to post today, what is already up on YouTube, Instagram and TikTok, and which days are still empty.

**It does not post for you.** You upload in each app as usual, then tick it in Post Queue.

Made by Sandbox_Dev PH: repetitive manual work, turned into simple apps.

## What it does
- Keeps several channels (brands) apart
- Stores each video's title, date, time, status, caption and hashtags, with a different caption per platform if you want
- **Today** shows what is due, including anything late
- **Queue** and **Calendar** show what is coming
- One tap to copy a caption or hashtags, one tick per platform
- Saved hashtag sets
- **Add reminder to calendar** downloads a calendar file, so your phone does the reminding
- The same data on your PC and phone, behind one password

It stores text only. Your video files stay on your device. Dates and reminders use Philippine time.

## Try it on your PC
You need [Node.js](https://nodejs.org) 22 and [Git](https://git-scm.com).

```
git clone https://github.com/villanuevjerome015/Post-Queue.git
cd Post-Queue
npm install
npm start
```

Open http://localhost:3000 and choose a password of 10 or more characters. Leave **Setup code** empty. Your data is saved in a `.data` folder on your PC.

Only want to look around? Run `node dev/onefile.js`, then open the `trial.html` it makes. It has made-up data.

## Put your own copy online
This uses Vercel's free Hobby plan, which is for [personal, non-commercial use](https://vercel.com/docs/plans/hobby). Each copy has its own data and one login.

1. **Fork** this repo on GitHub.
2. In [Vercel](https://vercel.com/new), import your fork. Keep the default settings and deploy.
3. In the project, open **Storage**, create a **Blob** store with **private** access, and connect it to the project.
4. In **Settings → Environment Variables**, add `SETUP_CODE` for Production: a long random text that only you know.
5. In **Deployments**, redeploy so the new settings apply.
6. Open your site, enter the setup code and choose your password. Do this right away.

On your phone, open the same address and log in. Use your browser's **Add to Home Screen** to open it like an app.

## Daily use
1. **Once:** add your channel under **Setup** and tick its platforms. Save the hashtag sets you reuse.
2. **When you plan:** tap **+ Video**, set a title and date, and leave the status on *idea*.
3. **As you work:** move it through *script*, *edited* and *ready*, and write the caption.
4. **Posting day:** open **Today**, copy the caption, upload in the platform's app, then tick that platform.
5. **Once a week:** check **Calendar** for empty days.

## Good to know
- Deleting a channel hides its videos.
- There is no password reset. Keep your password somewhere safe.
- Changes made while offline sync the next time the app is open with a connection.
- Run the tests with `npm test`.

## License
[MIT](LICENSE). Use it and change it freely, with no warranty.
