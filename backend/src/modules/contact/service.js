import { createMessage, listMessages, listUnreadMessages, updateMessage, deleteMessage } from "./repository.js";
import { or404 } from "../../lib/http.js";

export function submitContact(data) {
  return createMessage(data);
}

export async function adminListContacts(opts) {
  const result = await listMessages(opts);
  return {
    ...result,
    docs: result.docs.map(c => ({
      ...c.toObject(),
      id: c._id.toString()
    }))
  };
}

export async function adminUpdateContact(id, data) {
  const updated = or404(await updateMessage(id, data), "Message not found");
  return { ...updated.toObject(), id: updated._id.toString() };
}

export async function adminDeleteContact(id) {
  const removed = await deleteMessage(id);
  or404(removed, "Message not found");
}

export async function adminGetUnread() {
  const docs = await listUnreadMessages();
  return docs.map(c => ({ ...c.toObject(), id: c._id.toString() }));
}
