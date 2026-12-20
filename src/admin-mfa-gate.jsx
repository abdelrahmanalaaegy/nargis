import React from 'react';

// Google OAuth is the sole sign-in step. Do not block admin routes with an MFA screen.
// Authorization remains enforced by admin membership checks and database policies.
export default function AdminMfaGate({children}){
  return children;
}
