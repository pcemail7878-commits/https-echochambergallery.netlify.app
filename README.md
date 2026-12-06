# Echo Chamber

Echo Chamber is a shared gallery for pictures, sections, comments, and creator profiles.

## Site

https://pcemail7878-commits.github.io/https-echochambergallery.netlify.app/

## Supabase database

The website uses Supabase for Google sign-in, picture and section uploads, likes, comments, and profile details.

- For a new Supabase project, run `supabase-setup.sql`.
- For the existing project, run `supabase-section-upload-migration.sql` if section uploads are not set up, then run `supabase-picture-interactions-migration.sql` once.
- Configure Google sign-in and the allowed redirect URL for the published site.

Only signed-in creators can upload, like, or comment. Pictures, comments, like counts, section names, and creator display names, profile pictures, bios, and interests are public. Email addresses and exact ages are not shown on public profiles. Do not add private or identifying details to bios, comments, or pictures.

The Invite a creator button copies a share link for the selected board or section. Send the copied link yourself; Echo Chamber does not email invitations or create private section memberships. Anyone with the link can view public content, and signed-in users can post to shared sections.

The Saved tab remembers picture hearts in this browser, including after refresh. Saved pictures do not sync to other devices.

See `privacy.html` and `terms.html` for the site's privacy information and community rules.
