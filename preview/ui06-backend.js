'use strict';
// Design preview only: no credentials, sessions, networking, or database writes.
const previewDenied=async()=>{throw Error('هذه معاينة تصميم فقط، لا يمكن تنفيذ إجراءات حقيقية.');};
// Existing demo.js wraps api.user to check owner invitations; no live adapter is present.
const api=Object.seal({rest:async(_table,_params,options={})=>{if((options.method||'GET')!=='GET')return previewDenied();return [];},rpc:previewDenied,user:async()=>null,signIn:previewDenied,signUp:previewDenied,signOut:previewDenied,resendConfirmation:previewDenied,recover:previewDenied,recoveryUser:previewDenied,completeRecovery:previewDenied,cancelRecovery:()=>{},hasSession:()=>false});
