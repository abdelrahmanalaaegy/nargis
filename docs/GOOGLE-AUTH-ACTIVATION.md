# Nargis Google sign-in — hosted activation gate

Target backend only: tvjghotcgsdzafnkeudn. Do not modify the old project.
Hosted provider readiness check 48209593049 reported GOOGLE_ENABLED=False and EMAIL_ENABLED=True.

1. In Google Auth Platform, create/use a Nargis Web application OAuth client. Use External audience and publish for public users; request only openid, email and profile.
2. Authorized JavaScript origins:
   - https://elnargis.pages.dev
   - https://nargis-business.pages.dev
   - https://nargis-admin.pages.dev
3. Authorized redirect URI: https://tvjghotcgsdzafnkeudn.supabase.co/auth/v1/callback
4. In https://supabase.com/dashboard/project/tvjghotcgsdzafnkeudn/auth/providers enable Google and enter the Google Client ID and Client Secret directly in the Dashboard. Never put the secret in code, GitHub, or chat.
5. In https://supabase.com/dashboard/project/tvjghotcgsdzafnkeudn/auth/url-configuration add the three exact HTTPS roots with trailing slashes, preserving existing entries.
6. Verify the hosted settings endpoint reports Google enabled. Deploy the accepted candidate only to the three named projects using staging backend.
7. The candidate branch now removes email/password, signup, email-confirmation, and password-recovery flows from the browser apps. Do not deploy this candidate to any user-facing app while Google is disabled; the browser runtime intentionally has no fallback login.
8. After enabling Google, verify actual Google consent and return on each app using a real user account: profile save, reload, logout, and repeat login. Verify non-admins cannot access administrator functions and the existing invited owner can claim their invitation using the matching verified Google email. Do not create arbitrary administrator memberships.
9. Verify existing-account identity linking and data retention before disabling the Email provider. Then disable email/password authentication on this staging project only, if the hosted Auth configuration supports the required provider-level control. Do not delete existing users or change the old/production project. Recovery is via Google.

The isolated browser fixture does not verify real Google consent or hosted configuration. No paid service, new backend, or SMTP required for Google sign-in.

Official documentation: https://supabase.com/docs/guides/auth/social-sign-in/auth-google
