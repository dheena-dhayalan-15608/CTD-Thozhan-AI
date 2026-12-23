"use strict";
/* A learner's own name in Catalyst's list of users. Catalyst's update takes the whole record, so the address, the role and
   the organisation are sent back exactly as Catalyst has them, and never as the browser says. */
async function rename(userManagement, user, { first, last }) {
  if (!user || !user.user_id || !user.email_id) throw new Error("There is no signed-in learner to rename.");
  const record = { email_id: user.email_id, first_name: first, last_name: last, org_id: user.org_id || user.zaaid, role_id: user.role_details && user.role_details.role_id };
  for (const k of Object.keys(record)) if (record[k] === undefined || record[k] === null) delete record[k];
  await userManagement.updateUserDetails(String(user.user_id), record);
}
module.exports = { rename };
