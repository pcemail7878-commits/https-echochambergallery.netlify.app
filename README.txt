Echo Chamber — Supabase setup

This folder contains the website and its backend setup files:
- index.html: the page and layout.
- supabase-app.js: Google sign-in, persistent sections, picture uploads, picture likes/comments, and creator profiles.
- echo-ui.js: section browsing, picture details, comments, downloads, upload selection, and profile editing.
- supabase-config.js: your public Supabase Project URL and publishable key.
- supabase-setup.sql: database, storage bucket, and access rules for a new project.
- supabase-section-upload-migration.sql: adds section membership to pictures in an existing project.
- supabase-picture-interactions-migration.sql: adds persistent likes/comments, public display-name/bio/interests profiles, and profile-picture storage.
- privacy.html: privacy policy for Google sign-in and public community posts.
- terms.html: terms of service and community rules.

Set it up
1. Create a Supabase project on the free plan.
2. In the Supabase SQL Editor, run all the SQL in supabase-setup.sql. If the project already has Echo Chamber tables, run supabase-section-upload-migration.sql once to add section-specific uploads, then run supabase-picture-interactions-migration.sql once for picture likes/comments and creator profiles.
3. In Authentication > Providers, enable Google. Follow Supabase's Google sign-in guide to create the Google OAuth client. Put the Google Client ID and Client Secret into Supabase; do not put the Client Secret in website files or share it in chat.
4. In Supabase Authentication URL Configuration, set the Site URL to:
   https://pcemail7878-commits.github.io/https-echochambergallery.netlify.app/
   Add that same URL (and its wildcard form) to the allowed redirect URLs.
5. In supabase-config.js, fill in url and publishableKey from your Supabase project's API settings. The publishable key is made for browser use; never use a secret/service_role key here.
6. Upload index.html, supabase-app.js, and supabase-config.js to the top level of the GitHub repository and commit them. Keep supabase-setup.sql in your project folder for reference; it does not need to be published.
7. Open the GitHub Pages URL, sign in with Google, open a section, and choose that section when adding a picture. Select the avatar to see your private account details and uploaded pictures; select Edit profile to add a public display name, picture, bio, and interests. Click a post to like, comment, or download it.

Before making Google sign-in public, publish privacy.html and terms.html beside index.html. Community images, captions, categories, and section names are publicly viewable. The current version does not include self-service deletion or a working invite flow.

Google OAuth setup guide: https://supabase.com/docs/guides/auth/social-sign-in/auth-google

Only signed-in creators can upload or comment/like. Community images, comments, creator display names, profile pictures, bios, interests, and section names are public. Uploads are limited to 5 MB; profile pictures are limited to 2 MB. Exact age and email are not displayed on public profiles. Supabase's free plan has storage limits and may pause inactive projects; check its current plan details before relying on it.

The Invite a creator control copies a share link for the selected board or section. Send the copied link yourself; Echo Chamber does not email invitations or create private memberships. Anyone with the link can view public content, and signed-in users can post to shared sections. The sample cards and featured collection are examples. Saved-list hearts still stay in the browser; picture likes and comments are stored in Supabase and sync across devices.
