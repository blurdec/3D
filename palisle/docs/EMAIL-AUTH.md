# Email sign-in setup

Email login is hidden while the Worker has no Firebase Auth key. Focus Island uses the Firebase Authentication password provider for account creation, verification, password login and reset email. Firebase stores credentials and sends its verification/reset links. The D1 identity namespace is separate from Google and stores the Firebase UID. Focus Island does not persist the submitted password, Firebase tokens or email address. Existing Google users should continue to use Google for their existing island. Matching email addresses are not used to link identities.

## Prepare a test project

1. Use an approved, user-owned Firebase project on Spark with no billing upgrade. Enable **Email/Password** and review password policy and email templates.
2. Verify the provider's current limits, permitted domains, and email acceptance on the networks and devices intended for release. Use palisle.blurdec.homes for the site and verify the existing island.blurdec.homes entry. Restrict the project API key to Identity Toolkit as supported by the provider. Rotate a compromised key.
3. Apply D1 migration 0019 before deploying the new Worker. Set the project key as the Worker binding `FIREBASE_AUTH_KEY` in a test environment first. Use the dashboard or an approved secret entry flow.
4. Test registration, resend, login only after verification, reset delivery, old-password rejection, and Guest Migration. Test a Google login for the same email separately. Confirm no account or mail details appear in client-visible errors and check privacy copy and provider account deletion before public enablement.
5. Managed email sessions expire after one hour and are not extended. A verified email login removes older email sessions when the provider reports a newer credential validity timestamp. Existing email sessions can last until their local expiry if no fresh login follows a password reset. Review this behavior before enabling public email auth.
6. Rollback is to remove the binding and sign out managed sessions if needed. Leave additive tracking and existing accounts intact.

Cloudflare Workers Free email only supports sending to verified destination addresses. Firebase Spark is a candidate because Firebase handles its own authentication emails within its published quotas. No Firebase account or project was created or connected by this change.
